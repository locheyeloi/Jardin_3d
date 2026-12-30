import type { useStore as UseStore } from '../store';
import { computeAgro } from './engine';
import { fetchWeather, readCachedWeather, saveWeather } from './weather';
import { computeCalendar, fetchClimate, readCachedClimate, saveClimate, type CalendarResult, type Climate } from './climate';
import { todayIso } from './dates';
import { CATALOG } from '../config/catalog';
import { setRefresh } from '../ui/agro/refresh';

const SCORES = 'jardin3d:scores:v1';
export const readScores = (): Record<string, number> => {
  try {
    const o = JSON.parse(localStorage.getItem(SCORES) || '{}'), r: Record<string, number> = {};
    if (o && typeof o === 'object') for (const k of Object.keys(o)) if (/^\d{4}-\d{2}-\d{2}$/.test(k) && typeof o[k] === 'number' && isFinite(o[k])) r[k] = Math.max(0, Math.min(100, o[k]));
    return r;
  } catch { return {}; }
};
const sameLoc = (a: { lat: number; lon: number } | null | undefined, b: { lat: number; lon: number }) => !!a && Math.abs(a.lat - b.lat) < 0.01 && Math.abs(a.lon - b.lon) < 0.01;

/** Branche le moteur agronomique sur le store : recalcul à chaque changement + rafraîchissement météo à l'ouverture (équivalent du « recalcul nocturne »). */
export function initAgro(store: typeof UseStore) {
  let tmr: number | undefined;
  const recompute = () => {
    const s = store.getState();
    let agro: ReturnType<typeof computeAgro>;
    try { agro = computeAgro(s.garden, s.wx, s.agroSettings, todayIso(), s.calendars); }
    catch (e) { console.error('Calcul agronomique impossible', e); return; }   // on garde le dernier résultat valide plutôt que de planter
    store.setState({ agro });
    if (agro.health.score != null && agro.hasWeather) { const h = readScores(); if (h[agro.today] !== agro.health.score) { h[agro.today] = agro.health.score; try { localStorage.setItem(SCORES, JSON.stringify(h)); } catch { /* quota */ } } }
  };
  const schedule = () => { clearTimeout(tmr); tmr = window.setTimeout(recompute, 120); };
  const calendarsOf = (c: Climate | null) => { const o: Record<string, CalendarResult> = {}; for (const p of CATALOG) o[p.id] = computeCalendar(p, c); return o; };

  async function refresh(force = false) {
    const loc = store.getState().garden.terrain.localisation;
    if (!loc) { store.setState({ wx: null, wxStatus: 'idle', wxError: '' }); return; }
    const today = todayIso(), cached = readCachedWeather(), same = sameLoc(cached, loc);
    if (same && cached && !force && cached.today === today && Date.now() - cached.fetchedAt < 3 * 3600e3) { store.setState({ wx: cached, wxStatus: 'ok', wxError: '' }); }
    else {
      if (same && cached) store.setState({ wx: { ...cached, stale: true }, wxStatus: 'loading' }); else store.setState({ wxStatus: 'loading' });
      try { const w = await fetchWeather(loc.lat, loc.lon, today); saveWeather(w); store.setState({ wx: w, wxStatus: 'ok', wxError: '' }); }
      catch (e: any) { store.setState({ wxStatus: same && cached ? 'offline' : 'error', wxError: String(e?.message ?? e), wx: same && cached ? { ...cached, stale: true } : null }); }
    }
    // Archive climatique 10 ans (mise en cache 60 jours) -> calendrier de plantation
    let c = readCachedClimate();
    if (!c || !sameLoc(c, loc) || Date.now() - c.fetchedAt > 60 * 864e5) { try { c = await fetchClimate(loc.lat, loc.lon, +today.slice(0, 4)); saveClimate(c); } catch { c = c && sameLoc(c, loc) ? c : null; } }
    store.setState({ climate: c, calendars: calendarsOf(c) });
  }

  store.setState({ calendars: calendarsOf(null) });
  store.subscribe((s, p) => {
    if (s.garden !== p.garden || s.wx !== p.wx || s.agroSettings !== p.agroSettings || s.calendars !== p.calendars) schedule();
    const a = s.garden.terrain.localisation, b = p.garden.terrain.localisation;
    if (a?.lat !== b?.lat || a?.lon !== b?.lon) refresh(true);
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { const w = store.getState().wx; if (!w || Date.now() - w.fetchedAt > 3 * 3600e3 || w.today !== todayIso()) refresh(); } });
  window.addEventListener('online', () => refresh(true));
  setRefresh(refresh);
  recompute(); refresh();
  return { refresh };
}
