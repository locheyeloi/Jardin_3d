import { addDays, dateFromDoy, dayOfYear, MONTHS_FR } from './dates';
import type { PlantSpec } from '../types';

/** Archive climatique locale : 10 années de températures journalières (index 0 = 1er janvier). */
export interface Climate { lat: number; lon: number; fetchedAt: number; years: Array<{ year: number; tmin: number[]; tmax: number[]; precip: number[] }> }
const KEY = 'jardin3d:climate:v1';

export async function fetchClimate(lat: number, lon: number, thisYear: number): Promise<Climate> {
  const y0 = thisYear - 10, y1 = thisYear - 1;
  const url = `https://archive-api.open-meteo.com/v1/archive?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}&start_date=${y0}-01-01&end_date=${y1}-12-31&daily=temperature_2m_max,temperature_2m_min,precipitation_sum&timezone=auto`;
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 30000);
  let r: any; try { const res = await fetch(url, { signal: ctl.signal }); if (!res.ok) throw new Error('HTTP ' + res.status); r = await res.json(); } finally { clearTimeout(t); }
  return climateFromDaily(lat, lon, r.daily);
}
export function climateFromDaily(lat: number, lon: number, daily: any): Climate {
  const byYear = new Map<number, { tmin: number[]; tmax: number[]; precip: number[] }>();
  (daily.time as string[]).forEach((d, i) => {
    const y = +d.slice(0, 4), e = byYear.get(y) ?? byYear.set(y, { tmin: [], tmax: [], precip: [] }).get(y)!;
    const lo = daily.temperature_2m_min[i], hi = daily.temperature_2m_max[i];
    e.tmin.push(lo ?? e.tmin[e.tmin.length - 1] ?? 5); e.tmax.push(hi ?? e.tmax[e.tmax.length - 1] ?? 15); e.precip.push(daily.precipitation_sum?.[i] ?? 0);
  });
  const years = [...byYear.entries()].sort((a, b) => a[0] - b[0]).filter(([, v]) => v.tmin.length >= 365).map(([year, v]) => ({ year, tmin: v.tmin.map((x) => +x.toFixed(1)), tmax: v.tmax.map((x) => +x.toFixed(1)), precip: v.precip.map((x) => +x.toFixed(1)) }));
  return { lat, lon, fetchedAt: Date.now(), years };
}
export const readCachedClimate = (): Climate | null => {
  try {
    const c = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!c || !Array.isArray(c.years) || !isFinite(c.lat) || !isFinite(c.lon) || !isFinite(c.fetchedAt)) return null;
    const fin = (a: unknown) => Array.isArray(a) && a.length >= 365 && a.length <= 366 && a.every((x) => typeof x === 'number' && isFinite(x));
    const years = c.years.filter((y: any) => y && Number.isInteger(y.year) && fin(y.tmin) && fin(y.tmax) && fin(y.precip));
    return years.length ? { ...c, years } : null;   // cache altéré : on le jette, il sera retéléchargé
  } catch { return null; }
};
export const saveClimate = (c: Climate) => { try { localStorage.setItem(KEY, JSON.stringify(c)); } catch { /* quota */ } };

// ---------------------------------------------------------------- Calendrier de plantation dynamique
export interface CalendarResult {
  source: 'climat' | 'catalogue';
  weeks: boolean[];                 // 52 semaines : mise en culture possible (≥ 80 % des années)
  successRate: number[];            // 0..1 par semaine
  harvestDoy: number[];             // jour de l'année médian de récolte (par semaine OK)
  windows: Array<{ from: string; to: string }>;   // fenêtres de mise en culture (MM-JJ lisibles)
  harvestMonths: number[];          // mois (1-12) avec récolte possible
  plantMonths: number[];
}
const med = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };

/** Pour chaque semaine de départ, simule la croissance (degrés-jours) sur chacune des années d'archive.
 *  La semaine est retenue si la récolte est atteinte sans gel destructeur ni stress thermique ≥ 8 années sur 10. */
export function computeCalendar(spec: PlantSpec, climate: Climate | null): CalendarResult {
  const months = (arr: boolean[]) => { const m = new Set<number>(); arr.forEach((v, w) => v && m.add(Math.min(12, Math.floor((w * 7) / 30.5) + 1))); return [...m]; };
  if (spec.perennial || !spec.gddMat || !spec.tBase || !climate || climate.years.length < 3) {
    const pm = spec.plantMonths ?? [3, 4, 5], weeks = Array.from({ length: 52 }, (_, w) => pm.includes(Math.min(12, Math.floor((w * 7) / 30.5) + 1)));
    return { source: 'catalogue', weeks, successRate: weeks.map((v) => (v ? 1 : 0)), harvestDoy: weeks.map(() => 0), windows: windowsOf(weeks, 2026), harvestMonths: spec.harvestMonths ?? [], plantMonths: pm };
  }
  const yrs = climate.years, usable = yrs.slice(0, -1).filter((y, i) => yrs[i + 1].year === y.year + 1);
  const need = Math.ceil(0.8 * usable.length);
  const weeks: boolean[] = [], rate: number[] = [], hdoy: number[] = [];
  for (let w = 0; w < 52; w++) {
    let ok = 0; const hs: number[] = [];
    for (const y of usable) {
      const next = yrs.find((z) => z.year === y.year + 1)!;
      const tmin = y.tmin.concat(next.tmin), tmax = y.tmax.concat(next.tmax);
      const s = Math.min(w * 7, y.tmin.length - 1);
      let g = 0, bad = false, sum7 = 0;
      for (let k = 0; k < 7; k++) sum7 += (tmin[s + k] + tmax[s + k]) / 2;
      if (sum7 / 7 < spec.tBase + 1.5) continue;                 // sol trop froid pour lever / reprendre
      let hot = 0, i = s, h = -1;
      for (; i < s + 300 && i < tmin.length; i++) {
        if (tmin[i] < (spec.frostMin ?? -2)) { bad = true; break; }
        if (spec.heatMax && tmax[i] > spec.heatMax) hot++;
        g += Math.max(0, Math.min((tmin[i] + tmax[i]) / 2, spec.tUpper ?? 30) - spec.tBase);
        if (g >= spec.gddMat) { h = i; break; }
      }
      if (bad || h < 0 || hot > 6) continue;
      ok++; hs.push(h);
    }
    rate.push(usable.length ? ok / usable.length : 0); weeks.push(ok >= need && usable.length > 0); hdoy.push(hs.length ? med(hs) : 0);
  }
  const hm = new Set<number>();
  weeks.forEach((v, w) => { if (v) { const d = hdoy[w] % 365; hm.add(Math.min(12, Math.floor(d / 30.5) + 1)); } });
  return { source: 'climat', weeks, successRate: rate, harvestDoy: hdoy, windows: windowsOf(weeks, 2026), harvestMonths: [...hm].sort((a, b) => a - b), plantMonths: months(weeks).sort((a, b) => a - b) };
}
function windowsOf(weeks: boolean[], year: number) {
  const out: Array<{ from: string; to: string }> = []; let start = -1;
  const lbl = (doy: number) => { const d = dateFromDoy(year, Math.min(364, Math.round(doy))); return `${+d.slice(8, 10)} ${MONTHS_FR[+d.slice(5, 7) - 1]}`; };
  for (let w = 0; w <= 52; w++) {
    if (w < 52 && weeks[w]) { if (start < 0) start = w; } else if (start >= 0) { out.push({ from: lbl(start * 7), to: lbl((w - 1) * 7 + 6) }); start = -1; }
  }
  return out;
}
export const weekOfDate = (iso: string) => Math.min(51, Math.floor(dayOfYear(iso) / 7));
export { addDays };
