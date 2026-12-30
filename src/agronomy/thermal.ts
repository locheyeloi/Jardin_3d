import { dayLength, doyOf, extraterrestrial, hargreavesRs, hourlyWeights } from './solar';
import type { Day } from '../agro/weather';

/** Couvertures : U (ASAE EP406, tableau 1 : plastique simple et verre simple 6,2 W m⁻² K⁻¹), transmission (Univ. Arkansas),
 *  infiltration en volumes/heure (ASAE EP406 / UGA B792 : 0,5 à 1,5), ventilation ouverte = 1 volume par minute (UGA B792, valeur de référence haute). */
export const SHELTER_COVER: Record<string, { U: number; tau: number; achClosed: number; achOpen: number; label: string }> = {
  tunnel: { U: 6.2, tau: 0.86, achClosed: 1.0, achOpen: 60, label: 'polyéthylène simple' },
  glasshouse: { U: 6.2, tau: 0.91, achClosed: 0.75, achOpen: 60, label: 'verre simple' },
  coldframe: { U: 6.2, tau: 0.88, achClosed: 1.0, achOpen: 60, label: 'châssis vitré / plastique' },
};
/** Capacité calorifique volumique du sol (MJ m⁻³ K⁻¹), à l'intérieur de la plage publiée de 1,1 à 3,5. */
export const SOIL_CV: Record<string, number> = { sableux: 1.6, limoneux: 2.1, argileux: 2.5, humifere: 2.0 };
const DAMP = 0.117;      // m : profondeur d'amortissement de l'onde journalière (OSU)
const RHO_CP = 1200;     // J m⁻³ K⁻¹ (air)
const LAMBDA = 2.45e6;   // J kg⁻¹ (chaleur latente, FAO-56)

export interface Geometry { aCover: number; aFloor: number; vol: number }
/** Surfaces et volume d'après les cotes 3D : tunnel = demi-ellipse, autres = boîte (volume × 0,8 pour le toit et le dos incliné). */
export function geometry(type: string, w: number, l: number, h: number): Geometry {
  const aFloor = w * l;
  if (type === 'tunnel') {
    const a = w / 2, b = h, per = (Math.PI * (3 * (a + b) - Math.sqrt((3 * a + b) * (a + 3 * b)))) / 2;
    return { aCover: per * l + Math.PI * a * b, aFloor, vol: (Math.PI / 4) * w * h * l };
  }
  return { aCover: 2 * h * (w + l) * 0.85 + aFloor * 1.1, aFloor, vol: aFloor * h * 0.8 };
}
export interface ShelterIn { days: Day[]; lat: number; type: string; w: number; l: number; h: number; soil: string; open: boolean; etcMm: (i: number) => number }
export interface ShelterDay { tmin: number; tmax: number; tmean: number }

/** Bilan thermique à un nœud (air + couche de sol superficielle) :
 *  C dT/dt = τ·G − λ·ETc − U·(Ac/Af)·(T − Te) − ρcp·N·(V/Af)·(T − Te), par m² de sol, pas de 10 minutes.
 *  G : rayonnement (mesuré par Open-Meteo si disponible, sinon estimé par Hargreaves) réparti sur la journée ; Te : sinusoïde lever → 14 h → lever. Retourne Tmin/Tmax intérieurs par jour. */
export function simulateShelter(c: ShelterIn): ShelterDay[] {
  const cov = SHELTER_COVER[c.type] ?? SHELTER_COVER.tunnel, g = geometry(c.type, c.w, c.l, c.h);
  const uPer = (cov.U * g.aCover) / g.aFloor, nPer = (RHO_CP * (c.open ? cov.achOpen : cov.achClosed) * (g.vol / g.aFloor)) / 3600;
  const C = (SOIL_CV[c.soil] ?? 2.1) * 1e6 * DAMP + RHO_CP * (g.vol / g.aFloor);
  const out: ShelterDay[] = []; let T = c.days[0] ? c.days[0].tmean : 10;
  const dt = 600;
  c.days.forEach((d, i) => {
    const doy = doyOf(d.date), ra = extraterrestrial(c.lat, doy), rs = (d.rs != null && d.rs > 0 ? d.rs : hargreavesRs(ra, d.tmin, d.tmax)) * 1e6;   // J m⁻² j⁻¹
    const w = hourlyWeights(c.lat, doy), dl = dayLength(c.lat, doy), nextMin = c.days[i + 1]?.tmin ?? d.tmin;
    const latentDay = Math.max(0, c.etcMm(i)) * LAMBDA;
    let tmin = Infinity, tmax = -Infinity, sum = 0, n = 0;
    for (let s = 0; s < 86400; s += dt) {
      const h = s / 3600, hi = Math.min(23, Math.floor(h));
      let Te: number;
      if (h >= dl.rise && h <= 14) Te = d.tmin + ((d.tmax - d.tmin) * (1 - Math.cos((Math.PI * (h - dl.rise)) / (14 - dl.rise)))) / 2;
      else if (h > 14) Te = d.tmax - ((d.tmax - nextMin) * (1 - Math.cos((Math.PI * (h - 14)) / (24 + dl.rise - 14)))) / 2;
      else { const prevMax = c.days[i - 1]?.tmax ?? d.tmax; Te = prevMax - ((prevMax - d.tmin) * (1 - Math.cos((Math.PI * (h + 24 - 14)) / (24 + dl.rise - 14)))) / 2; }
      const G = (rs * w[hi]) / 3600, solar = cov.tau * G, latent = Math.min(0.8 * solar, (latentDay * w[hi]) / 3600);
      T += ((solar - latent - (uPer + nPer) * (T - Te)) / C) * dt;
      tmin = Math.min(tmin, T); tmax = Math.max(tmax, T); sum += T; n++;
    }
    out.push({ tmin, tmax, tmean: sum / n });
  });
  return out;
}
