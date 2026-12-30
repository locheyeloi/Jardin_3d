// Fuzz : entrées absurdes ou hostiles → aucune exception non rattrapée, aucun NaN dans les résultats. Lancer : npx tsx scripts/fuzz.ts
import { sanitizeGarden } from '../src/lib/io';
import { exampleGarden } from '../src/data/exampleGarden';
import { computeAgro, DEFAULT_SETTINGS } from '../src/agro/engine';
import { evalLayout } from '../src/plan/layout';
import { optimize } from '../src/plan/optimize';
import { buildIcs } from '../src/lib/ics';
import { buildDays } from '../src/agro/weather';
import { addDays } from '../src/agro/dates';

let seed = 12345; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
const JUNK: any[] = [null, undefined, NaN, Infinity, -Infinity, 1e308, -1e308, 0, -1, 1e-300, '', 'x', '__proto__', 'constructor', 'toString', '<img src=x onerror=alert(1)>', '2026-13-45', '9999-99-99', [], {}, [null], [[1]], true, 'a'.repeat(100000)];
const mutate = (o: any, depth = 0): any => {
  if (Array.isArray(o)) return o.map((x) => (rnd() < 0.15 ? pick(JUNK) : mutate(x, depth + 1)));
  if (o && typeof o === 'object') { const r: any = {}; for (const k of Object.keys(o)) r[k] = rnd() < 0.12 ? pick(JUNK) : mutate(o[k], depth + 1); if (rnd() < 0.1) r['__proto__'] = { polluted: 1 }; return r; }
  return o;
};
let fails = 0; const bad = (m: string, e?: any) => { fails++; console.error('FAIL', m, e?.stack?.split('\n').slice(0, 3).join(' | ') ?? e ?? ''); };
const hasNaN = (o: any, path = '', seen = new Set()): string | null => {
  if (typeof o === 'number') return isFinite(o) ? null : path;
  if (o && typeof o === 'object') { if (seen.has(o)) return null; seen.add(o); for (const k of Object.keys(o)) { const r = hasNaN(o[k], path + '.' + k, seen); if (r) return r; } }
  return null;
};

// météo synthétique
const today = '2026-07-10', time: string[] = []; for (let d = '2026-01-01'; d <= addDays(today, 8); d = addDays(d, 1)) time.push(d);
const n = time.length, arr = (f: (i: number) => number) => time.map((_, i) => f(i));
const { days, wets } = buildDays({ time, temperature_2m_max: arr((i) => 8 + i * 0.1), temperature_2m_min: arr((i) => 2 + i * 0.1), precipitation_sum: arr((i) => (i % 4 ? 0 : 5)), et0_fao_evapotranspiration: arr(() => 3), wind_speed_10m_max: arr(() => 12), snowfall_sum: arr(() => 0), shortwave_radiation_sum: arr(() => 15) }, { time: [] });
const wx: any = { lat: 47, lon: 2, fetchedAt: Date.now(), today, days: [...days.values()], wets };

const base = JSON.parse(JSON.stringify(exampleGarden()));
let ok = 0, rejected = 0;
for (let i = 0; i < 400; i++) {
  const m = mutate(base);
  let g: any;
  try { g = sanitizeGarden(m); } catch (e) { bad(`sanitizeGarden lève une exception (itération ${i})`, e); continue; }
  if (!g) { rejected++; continue; }
  if (({} as any).polluted) { bad('pollution de prototype détectée'); delete (Object.prototype as any).polluted; }
  const nan = hasNaN(g); if (nan) bad(`NaN/Infinity dans le jardin nettoyé : ${nan}`);
  try {
    const r = computeAgro(g, wx, DEFAULT_SETTINGS, today, {}); const nn = hasNaN({ z: r.zones, soil: r.soilT, h: r.health }); if (nn) bad(`NaN dans computeAgro : ${nn}`);
    evalLayout(g); buildIcs({ garden: g, today, etas: [] });
    if (i % 10 === 0) optimize(g, [{ type: 'tomate', count: 6 }, { type: 'carotte', count: 20 }] as any, { moveStructures: true, includeOrchard: true, year: 2026 } as any);
    ok++;
  } catch (e) { bad(`moteur lève une exception sur un jardin nettoyé (itération ${i})`, e); }
}
// cas de bord
for (const [name, g] of [['vide', { terrain: { width: 1, length: 1 } }], ['1 m²', { terrain: { width: 1, length: 1 }, plants: [{ id: 'a', type: 'tomate', x: 0, z: 0 }] }], ['500 m', { terrain: { width: 500, length: 500 } }]] as const) {
  try { const s = sanitizeGarden(g); if (!s) { bad('cas de bord rejeté : ' + name); continue; } computeAgro(s, wx, DEFAULT_SETTINGS, today, {}); evalLayout(s); console.log('ok   cas de bord :', name); } catch (e) { bad('cas de bord ' + name, e); }
}
// jardin énorme
try { const big: any = { terrain: { width: 500, length: 500 }, plants: Array.from({ length: 200000 }, (_, i) => ({ id: 'p' + i, type: 'tomate', x: i % 500, z: (i / 500) % 500 })) };
  const t0 = performance.now(), s = sanitizeGarden(big); console.log(`info  200 000 plants importés → ${s?.plants.length} conservés en ${(performance.now() - t0).toFixed(0)} ms`); if (s && s.plants.length > 5000) bad(`plafond de plantes absent : ${s.plants.length} conservées`); } catch (e) { bad('jardin énorme', e); }
// ids dupliqués
{ const s = sanitizeGarden({ terrain: { width: 10, length: 6 }, structures: [{ id: 's', type: 'bed' }, { id: 's', type: 'bed' }], plants: [{ id: 'p', type: 'tomate' }, { id: 'p', type: 'tomate' }] });
  if (s && (new Set(s.plants.map((p) => p.id)).size !== s.plants.length || new Set(s.structures.map((p) => p.id)).size !== s.structures.length)) bad('identifiants dupliqués conservés (clés React en double)'); }
// chaînes très longues
{ const s = sanitizeGarden({ name: 'a'.repeat(1e6), terrain: { width: 10, length: 6 }, plants: [{ id: 'p', type: 'tomate', name: 'b'.repeat(1e6) }] }); if (s && (s.name.length > 200 || (s.plants[0].name?.length ?? 0) > 200)) bad(`chaînes non bornées : nom ${s.name.length}, plante ${s.plants[0].name?.length}`); }
console.log(`\n${ok} jardins mutés traités, ${rejected} rejetés proprement, ${fails} échec(s)`);
process.exitCode = fails ? 1 : 0;
