import type { Day } from './weather';
import type { Irrigation, SoilType } from '../types';
import { addDays } from './dates';

/** Bilan hydrique FAO-56 (méthode du coefficient cultural, épuisement Dr de la zone racinaire), pas de temps journalier.
 *  Sols : capacité au champ / point de flétrissement (m³/m³), valeurs moyennes du tableau 19 de FAO-56. */
export const SOILS: Record<SoilType, { fc: number; wp: number; label: string }> = {
  sableux: { fc: 0.12, wp: 0.045, label: 'Sableux' }, limoneux: { fc: 0.29, wp: 0.13, label: 'Limoneux' },
  argileux: { fc: 0.36, wp: 0.22, label: 'Argileux' }, humifere: { fc: 0.35, wp: 0.14, label: 'Terreau / humifère' },
};
export const IRRIGATION: Record<Irrigation, { label: string; eff: number }> = {
  aucun: { label: 'Pluie seule', eff: 0.8 }, arrosoir: { label: 'Arrosoir', eff: 0.75 }, tuyau: { label: 'Tuyau / aspersion', eff: 0.7 }, goutte_a_goutte: { label: 'Goutte-à-goutte', eff: 0.9 },
};
/** Réduction de l'évaporation du sol par un paillage (FAO-56 ch. 10) : organique couvrant tout le sol ≈ 5 % par tranche de 10 % couverte = 50 % ; plastique : 50 à 80 % (valeur médiane 65 %). Kcb inchangé. */
export const MULCH_KE: Record<string, number> = { aucun: 1, organique: 0.5, plastique: 0.35 };
/** Surface mouillée par l'irrigation fw (FAO-56 tableau 20) : pluie et aspersion 1,0 ; goutte-à-goutte 0,3-0,4. */
const FW: Record<Irrigation, number> = { aucun: 1, arrosoir: 1, tuyau: 1, goutte_a_goutte: 0.35 };
/** REW (mm) par sol, milieu des plages du tableau 19 de FAO-56 ; TEW = 1000 (θcc − 0,5 θpf) Ze avec Ze = 0,10 m (éq. 73). */
const REW: Record<SoilType, number> = { sableux: 5, limoneux: 9, argileux: 10, humifere: 9 };
export interface WaterInput {
  days: Day[]; ti: number; soil: SoilType; area: number; sheltered: boolean; et0Factor: number; mode: Irrigation;
  kcb: number; height: number; mulch?: 'aucun' | 'organique' | 'plastique'; zrMax: number; p: number; growth: number;
  startDate: string; irrigations: Array<{ date: string; mm: number }>; probes: Array<{ date: string; theta: number }>;
}
export interface WaterResult {
  taw: number; raw: number; dr: number; pct: number;            // pct = remplissage de la réserve (0 sec → 1 plein)
  status: 'ok' | 'surveiller' | 'arroser' | 'critique';
  series: Array<{ date: string; dr: number; rain: number; etc: number }>;   // projection J0..J+7
  waterInDays: number | null; needMm: number; litres: number; text: string;
  ke: number; kcb: number; satDays: number; hypoxia: 0 | 1 | 2;   // Ke du jour, Kcb, jours consécutifs d'excès d'eau, niveau d'alerte d'asphyxie racinaire
}
export function waterBalance(w: WaterInput): WaterResult {
  const s = SOILS[w.soil], zr = Math.max(0.15, w.zrMax * (0.35 + 0.65 * w.growth));
  const taw = (s.fc - s.wp) * 1000 * zr, raw = w.p * taw, eff = IRRIGATION[w.mode].eff;
  let dr = 0, de = 0, fwPrev = 1, satDays = 0, satNow = 0, keToday = 0;
  const TEW = 1000 * (s.fc - 0.5 * s.wp) * 0.1, rew = Math.min(REW[w.soil], TEW * 0.8), mk = MULCH_KE[w.mulch ?? 'aucun'];
  // Kc max (FAO-56 éq. 72) : conditions standard à l'air libre ; vent et HR plus faibles sous abri
  const u2 = w.sheltered ? 0.5 : 2, rhmin = w.sheltered ? 60 : 45, h = Math.max(0.05, w.height);
  const kcmax = Math.max(1.2 + (0.04 * (u2 - 2) - 0.004 * (rhmin - 45)) * Math.pow(h / 3, 0.3), w.kcb + 0.05);
  const fc = Math.min(0.99, Math.pow(Math.max(0.01, (w.kcb - 0.15) / (kcmax - 0.15)), 1 + 0.5 * h));   // éq. 76
  const startIdx = Math.max(0, w.days.findIndex((d) => d.date >= w.startDate));
  const series: WaterResult['series'] = [];
  for (let i = startIdx; i < w.days.length && i <= w.ti + 7; i++) {
    const d = w.days[i], rain = w.sheltered ? 0 : d.precip * 0.85;
    const irr = w.irrigations.filter((x) => x.date === d.date).reduce((a, x) => a + x.mm, 0);
    const probe = w.probes.filter((x) => x.date === d.date).pop();
    if (probe) dr = Math.min(taw, Math.max(0, (s.fc - probe.theta / 100) * 1000 * zr));
    const ks = dr > raw ? Math.max(0, (taw - dr) / (taw - raw || 1)) : 1;
    const et0 = d.et0 * w.et0Factor;
    // évaporation du sol Ke (FAO-56 éq. 69, 72-77), réduite par le paillage ; le bilan Dr utilise Ks·Kcb + Ke
    const fw = rain > 0.1 ? 1 : irr > 0 ? FW[w.mode] : fwPrev; fwPrev = fw;
    const few = Math.max(0.01, Math.min(1 - fc, fw));
    const kr = de <= rew ? 1 : Math.max(0, (TEW - de) / (TEW - rew || 1));
    const ke = mk * Math.min(kr * (kcmax - w.kcb), few * kcmax);
    de = Math.min(TEW, Math.max(0, de - rain - irr / fw + (ke * et0) / few));
    const etc = (ks * w.kcb + ke) * et0, drPrev = dr;
    dr = Math.min(taw, Math.max(0, dr - rain - irr + etc));
    // excès d'eau : l'apport dépasse la réserve disponible + l'ETc (drainage), jour après jour
    const surplus = rain + irr - etc - drPrev; satDays = surplus > 0 ? satDays + 1 : 0; if (i === w.ti) { keToday = ke; satNow = satDays; }
    if (i >= w.ti) series.push({ date: d.date, dr, rain, etc });
  }
  const dr0 = series[0]?.dr ?? dr;
  let waterIn: number | null = null;
  for (let k = 0; k < series.length; k++) if (series[k].dr >= raw) { waterIn = k; break; }
  const ratio = raw > 0 ? dr0 / raw : 0;
  const status = dr0 >= 0.8 * taw ? 'critique' : dr0 >= raw ? 'arroser' : ratio >= 0.6 ? 'surveiller' : 'ok';
  const needMm = waterIn != null ? series[waterIn].dr : dr0, litres = (needMm / eff) * w.area;
  const rainSoon = series.slice(0, 3).reduce((a, x) => a + x.rain, 0);
  const text = status === 'ok' ? 'Réserve en eau suffisante.' : status === 'surveiller' ? 'Réserve qui baisse : à surveiller.'
    : rainSoon > 8 && status === 'arroser' ? 'Réserve basse mais de la pluie arrive : attendre.' : 'Arrosage recommandé.';
  // alerte d'asphyxie racinaire : moins de 3 à 6 jours de saturation = pertes mineures, au-delà le risque croît (Frontiers 2026 ; UF/IFAS)
  const hypoxia: 0 | 1 | 2 = satNow >= 6 ? 2 : satNow >= 3 ? 1 : 0;
  return { taw, raw, dr: dr0, pct: 1 - Math.min(1, dr0 / taw), status, series, waterInDays: waterIn, needMm, litres, text, ke: keToday, kcb: w.kcb, satDays: satNow, hypoxia };
}
export const nextDate = addDays;
