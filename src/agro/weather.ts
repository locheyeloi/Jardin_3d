import { addDays, diffDays } from './dates';

/** Une journée météo (agrégée à partir des données horaires Open-Meteo). */
export interface Day {
  date: string; tmin: number; tmax: number; tmean: number; precip: number; et0: number; wind: number; snow: number;
  rh90h: number;      // heures avec HR ≥ 90 %
  wetH: number;       // heures d'humectation (HR ≥ 90 % ou pluie ≥ 0,1 mm/h)
  wetT: number | null;// température moyenne pendant l'humectation
  rhMean: number;
  rs?: number;        // rayonnement solaire de courte longueur d'onde mesuré/modélisé (MJ m⁻² j⁻¹), si fourni
}
export interface WetPeriod { date: string; hours: number; meanT: number }   // période d'humectation continue (date de fin)
export interface Weather { lat: number; lon: number; fetchedAt: number; today: string; days: Day[]; wets: WetPeriod[]; stale?: boolean; source?: 'meteofrance' | 'defaut'; rejected?: number }

const KEY = 'jardin3d:wx:v1';
const num = (v: unknown, d = 0) => (typeof v === 'number' && isFinite(v) ? v : d);
/** Valeur numérique valide dans [min, max], sinon null (filtre les null, NaN et valeurs aberrantes de l'API). */
export const okNum = (v: unknown, min: number, max: number): number | null => (typeof v === 'number' && isFinite(v) && v >= min && v <= max ? v : null);
const DAILY = 'temperature_2m_max,temperature_2m_min,precipitation_sum,et0_fao_evapotranspiration,wind_speed_10m_max,snowfall_sum,shortwave_radiation_sum';
const HOURLY = 'temperature_2m,relative_humidity_2m,precipitation';

async function getJson1(url: string): Promise<any> {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 20000);
  try { const r = await fetch(url, { signal: ctl.signal }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); } finally { clearTimeout(t); }
}
/** Une seule nouvelle tentative (réseau mobile instable) ; pas de nouvel essai sur une erreur 4xx. */
async function getJson(url: string): Promise<any> {
  try { return await getJson1(url); } catch (e: any) { if (/HTTP 4/.test(String(e?.message))) throw e; await new Promise((r) => setTimeout(r, 800)); return getJson1(url); }
}

/** Transforme les réponses Open-Meteo (daily + hourly) en jours agrégés + périodes d'humectation. */
export function buildDays(daily: any, hourly: any): { days: Map<string, Day>; wets: WetPeriod[] } {
  const days = new Map<string, Day>();
  const d = daily?.time ?? [];
  for (let i = 0; i < d.length; i++) {
    const tmax = okNum(daily.temperature_2m_max?.[i], -60, 60), tmin = okNum(daily.temperature_2m_min?.[i], -60, 60);
    if (tmax == null || tmin == null || tmax < tmin) continue;   // jour inutilisable : on l'ignore plutôt que d'inventer
    const rs = okNum(daily.shortwave_radiation_sum?.[i], 0, 45);
    days.set(d[i], { date: d[i], tmin, tmax, tmean: (tmin + tmax) / 2, precip: okNum(daily.precipitation_sum?.[i], 0, 600) ?? 0, et0: okNum(daily.et0_fao_evapotranspiration?.[i], 0, 15) ?? 2,
      wind: okNum(daily.wind_speed_10m_max?.[i], 0, 300) ?? 0, snow: okNum(daily.snowfall_sum?.[i], 0, 300) ?? 0, rh90h: 0, wetH: 0, wetT: null, rhMean: 70, ...(rs != null ? { rs } : {}) });
  }
  const wets: WetPeriod[] = [];
  const t = hourly?.time ?? [];
  const acc = new Map<string, { rh: number; n: number; wetTsum: number; wetN: number; rh90: number }>();
  let run = 0, runT = 0, lastWetDate = '';
  const flush = () => { if (run > 0) wets.push({ date: lastWetDate, hours: run, meanT: runT / run }); run = 0; runT = 0; };
  for (let i = 0; i < t.length; i++) {
    const date = String(t[i]).slice(0, 10), rh = okNum(hourly.relative_humidity_2m?.[i], 0, 100), T = okNum(hourly.temperature_2m?.[i], -60, 60), P = okNum(hourly.precipitation?.[i], 0, 200) ?? 0;
    if (rh == null || T == null) { flush(); continue; }
    const a = acc.get(date) ?? acc.set(date, { rh: 0, n: 0, wetTsum: 0, wetN: 0, rh90: 0 }).get(date)!;
    a.rh += rh; a.n++;
    if (rh >= 90) a.rh90++;
    if (rh >= 90 || P >= 0.1) { a.wetTsum += T; a.wetN++; run++; runT += T; lastWetDate = date; } else flush();
  }
  flush();
  for (const [date, a] of acc) {
    const day = days.get(date); if (!day) continue;
    day.rh90h = a.rh90; day.wetH = a.wetN; day.wetT = a.wetN ? a.wetTsum / a.wetN : null; day.rhMean = a.n ? a.rh / a.n : 70;
  }
  return { days, wets };
}

const DAILY_MF = 'temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max,shortwave_radiation_sum';
/** France métropolitaine (Corse comprise), boîte englobante approximative. */
export const inFrance = (lat: number, lon: number) => lat >= 41.2 && lat <= 51.2 && lon >= -5.5 && lon <= 9.8;

export async function fetchWeather(lat: number, lon: number, today: string): Promise<Weather> {
  const loc = `latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}&timezone=auto`;
  const fc = await getJson(`https://api.open-meteo.com/v1/forecast?${loc}&daily=${DAILY}&hourly=${HOURLY}&past_days=14&forecast_days=8`);
  const all = new Map<string, Day>(); let wets: WetPeriod[] = [];
  // Archive du 1er janvier jusqu'à J-15 (les 14 derniers jours viennent de l'API de prévision) : degrés-jours cumulés, bilans.
  const start = today.slice(0, 4) + '-01-01', end = addDays(today, -15);
  if (diffDays(end, start) >= 0) {
    try {
      const ar = await getJson(`https://archive-api.open-meteo.com/v1/archive?${loc}&start_date=${start}&end_date=${end}&daily=${DAILY}&hourly=${HOURLY}`);
      const b = buildDays(ar.daily, ar.hourly); b.days.forEach((v, k) => all.set(k, v)); wets = b.wets;
    } catch { /* l'archive est facultative : on continue avec la prévision seule */ }
  }
  const f = buildDays(fc.daily, fc.hourly);
  f.days.forEach((v, k) => all.set(k, v));
  wets = wets.concat(f.wets.filter((w) => !wets.some((x) => x.date === w.date && x.hours === w.hours)));
  let source: Weather['source'] = 'defaut';
  // France métropolitaine : prévisions du modèle Météo-France (AROME puis ARPEGE), plus fines que la grille globale sur les 2 à 4 premiers jours.
  // Elles ne remplacent que les jours à venir et seulement si les valeurs sont valides ; sinon on garde le modèle par défaut (repli silencieux).
  if (inFrance(lat, lon)) {
    try {
      const mf = await getJson(`https://api.open-meteo.com/v1/forecast?${loc}&models=meteofrance_seamless&daily=${DAILY_MF}&forecast_days=4`);
      const d = mf?.daily?.time ?? []; let n = 0;
      for (let i = 0; i < d.length; i++) {
        if (d[i] < today) continue;
        const cur = all.get(d[i]); if (!cur) continue;
        const tmax = okNum(mf.daily.temperature_2m_max?.[i], -60, 60), tmin = okNum(mf.daily.temperature_2m_min?.[i], -60, 60);
        if (tmax == null || tmin == null || tmax < tmin) continue;
        const pr = okNum(mf.daily.precipitation_sum?.[i], 0, 600), wd = okNum(mf.daily.wind_speed_10m_max?.[i], 0, 300), rs = okNum(mf.daily.shortwave_radiation_sum?.[i], 0, 45);
        all.set(d[i], { ...cur, tmin, tmax, tmean: (tmin + tmax) / 2, precip: pr ?? cur.precip, wind: wd ?? cur.wind, ...(rs != null ? { rs } : {}) }); n++;
      }
      if (n >= 2) source = 'meteofrance';
    } catch { /* repli : modèle par défaut */ }
  }
  const days = [...all.values()].sort((a, b) => (a.date < b.date ? -1 : 1));
  if (!days.length) throw new Error('Réponse météo vide');
  if (!days.some((x) => x.date >= today)) throw new Error('Prévision absente de la réponse météo');
  return { lat, lon, fetchedAt: Date.now(), today, days, wets, source };
}

/** Relit le cache météo en revalidant chaque jour : un cache altéré ou d'une ancienne version ne doit pas faire planter le moteur. */
export function readCachedWeather(): Weather | null {
  try {
    const w = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!w || !Array.isArray(w.days) || !Array.isArray(w.wets) || typeof w.today !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(w.today)) return null;
    const days = w.days.filter((d: any) => d && /^\d{4}-\d{2}-\d{2}$/.test(d.date ?? '') && ['tmin', 'tmax', 'tmean', 'precip', 'et0', 'wind', 'snow', 'rh90h', 'wetH', 'rhMean'].every((k) => typeof d[k] === 'number' && isFinite(d[k])));
    if (!days.length || okNum(w.lat, -90, 90) == null || okNum(w.lon, -180, 180) == null || okNum(w.fetchedAt, 0, 1e14) == null) return null;
    return { ...w, days, wets: w.wets.filter((x: any) => x && typeof x === 'object') };
  } catch { return null; }
}
export function saveWeather(w: Weather) { try { localStorage.setItem(KEY, JSON.stringify(w)); } catch { /* quota */ } }

export async function geocode(name: string): Promise<Array<{ nom: string; lat: number; lon: number }>> {
  const r = await getJson(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=6&language=fr&format=json`);
  return (r.results ?? []).map((x: any) => ({ nom: [x.name, x.admin1, x.country].filter(Boolean).join(', '), lat: x.latitude, lon: x.longitude }));
}
