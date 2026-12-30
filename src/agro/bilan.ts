import type { Garden } from '../types';
import type { Weather } from './weather';
import type { Climate } from './climate';
import { getSpec } from '../config/catalog';
import { MONTHS_FR } from './dates';

export interface Bilan {
  label: string; harvests: Array<{ plantType: string; kg: number }>; totalKg: number; waterL: number; baselineL: number | null; savedL: number | null;
  counts: Record<string, number>; scoreAvg: number | null; scoreMin: number | null;
  records: Array<{ label: string; value: string; note?: string }>;
}
/** Bilan mensuel (month 1-12) ou annuel (month = 0), à partir du carnet, de la météo et de l'historique du score. */
export function computeBilan(g: Garden, wx: Weather | null, climate: Climate | null, scores: Record<string, number>, year: number, month: number): Bilan {
  const inP = (d: string) => +d.slice(0, 4) === year && (month === 0 || +d.slice(5, 7) === month);
  const j = (g.journal ?? []).filter((e) => inP(e.date));
  const counts: Record<string, number> = {}; j.forEach((e) => (counts[e.type] = (counts[e.type] ?? 0) + 1));
  const hv = new Map<string, number>(); j.filter((e) => e.type === 'recolte').forEach((e) => hv.set(e.plantType ?? '?', (hv.get(e.plantType ?? '?') ?? 0) + (e.quantity ?? 0)));
  const harvests = [...hv.entries()].map(([plantType, kg]) => ({ plantType, kg })).sort((a, b) => b.kg - a.kg);
  const area = (zone: string) => { const s = g.structures.find((x) => x.id === zone); return s ? s.width * s.length : Math.max(1, g.plants.filter((p) => !p.parentId && (zone === 'verger') === (p.area === 'verger')).reduce((a, p) => a + (getSpec(p.type).spacingCm / 100) ** 2, 0)); };
  const waterL = j.filter((e) => e.type === 'arrosage').reduce((a, e) => a + (e.unit === 'mm' ? (e.quantity ?? 0) * area(e.zoneId ?? 'ground') : e.quantity ?? 0), 0);
  // Référence « arrosage systématique » : 2 mm / jour sur les zones cultivées, les jours doux (≥ 10 °C) sans plus de 5 mm de pluie
  let baselineL: number | null = null, savedL: number | null = null;
  const days = (wx?.days ?? []).filter((d) => inP(d.date) && d.date <= (wx?.today ?? '') && d.tmean >= 10 && d.precip < 5);
  if (wx && counts.arrosage) {
    const zones = new Set(g.plants.map((p) => (p.area === 'verger' ? 'verger' : p.parentId ?? 'ground')));
    baselineL = Math.round(days.length * 2 * [...zones].reduce((a, z) => a + area(z), 0));
    savedL = Math.max(0, baselineL - Math.round(waterL));
  }
  const sc = Object.entries(scores).filter(([d]) => inP(d)).map(([, v]) => v);
  const records: Bilan['records'] = [];
  const wd = (wx?.days ?? []).filter((d) => inP(d.date) && d.date <= (wx?.today ?? ''));
  if (wd.length) {
    const hot = wd.reduce((a, b) => (b.tmax > a.tmax ? b : a)), cold = wd.reduce((a, b) => (b.tmin < a.tmin ? b : a)), wet = wd.reduce((a, b) => (b.precip > a.precip ? b : a));
    const rec10 = (key: 'tmax' | 'tmin' | 'precip', fn: 'max' | 'min') => climate?.years.length ? Math[fn](...climate.years.map((y) => Math[fn](...y[key]))) : null;
    const r1 = rec10('tmax', 'max'), r2 = rec10('tmin', 'min'), r3 = rec10('precip', 'max');
    records.push({ label: 'Jour le plus chaud', value: `${hot.tmax.toFixed(1)} °C · ${hot.date.slice(8)}/${hot.date.slice(5, 7)}`, note: r1 != null ? `record des 10 dernières années : ${r1.toFixed(1)} °C${hot.tmax > r1 ? ' — battu !' : ''}` : undefined });
    records.push({ label: 'Jour le plus froid', value: `${cold.tmin.toFixed(1)} °C · ${cold.date.slice(8)}/${cold.date.slice(5, 7)}`, note: r2 != null ? `record des 10 dernières années : ${r2.toFixed(1)} °C${cold.tmin < r2 ? ' — battu !' : ''}` : undefined });
    records.push({ label: 'Jour le plus pluvieux', value: `${wet.precip.toFixed(1)} mm · ${wet.date.slice(8)}/${wet.date.slice(5, 7)}`, note: r3 != null ? `record des 10 dernières années : ${r3.toFixed(1)} mm${wet.precip > r3 ? ' — battu !' : ''}` : undefined });
    records.push({ label: 'Jours de gel', value: String(wd.filter((d) => d.tmin <= 0).length) });
    records.push({ label: 'Pluie cumulée', value: `${Math.round(wd.reduce((a, d) => a + d.precip, 0))} mm` });
  }
  return { label: month === 0 ? String(year) : `${MONTHS_FR[month - 1]} ${year}`, harvests, totalKg: harvests.reduce((a, h) => a + h.kg, 0), waterL: Math.round(waterL), baselineL, savedL, counts, scoreAvg: sc.length ? Math.round(sc.reduce((a, b) => a + b, 0) / sc.length) : null, scoreMin: sc.length ? Math.min(...sc) : null, records };
}
