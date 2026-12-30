import type { Garden } from '../types';
import { getSpec } from '../config/catalog';
import { getRule, restYears } from '../config/rules';
import { inView, zoneOf } from '../lib/geometry';
import { zoneHistory } from './history';

export interface Pair { a: string; b: string; zone: string; zoneName: string }
export interface LayoutReport {
  good: Pair[]; bad: Pair[];
  shelterOk: number; shelterTotal: number;     // cultures frileuses abritées
  rotationBad: Array<{ zone: string; zoneName: string; family: string }>;
  crowded: number; total: number; score: number;
}
const key = (a: string, b: string) => (a < b ? a + '|' + b : b + '|' + a);

/** Évalue les voisinages (même zone, ou à moins de 1,5 m en pleine terre), les cultures frileuses abritées et la rotation. */
export function evalLayout(g: Garden, year = new Date().getFullYear()): LayoutReport {
  const plants = g.plants.filter((p) => inView(p, 'jardin'));
  const names: Record<string, string> = { ground: 'Pleine terre', ...Object.fromEntries(g.structures.map((s) => [s.id, s.name])) };
  const good = new Map<string, Pair>(), bad = new Map<string, Pair>();
  const byZone = new Map<string, typeof plants>();
  for (const p of plants) (byZone.get(zoneOf(p)) ?? byZone.set(zoneOf(p), []).get(zoneOf(p))!).push(p);
  for (const [zone, ps] of byZone) {
    const types = [...new Set(ps.map((p) => p.type))];
    for (let i = 0; i < types.length; i++) for (let j = i + 1; j < types.length; j++) {
      const a = types[i], b = types[j], ra = getRule(a), rb = getRule(b), k = key(a, b) + '@' + zone;
      const isBad = ra.antagonists.includes(b) || rb.antagonists.includes(a), isGood = ra.companions.includes(b) || rb.companions.includes(a);
      if (!isBad && !isGood) continue;
      if (zone === 'ground') { // en pleine terre : seulement si deux plants sont proches
        const A = ps.filter((p) => p.type === a), B = ps.filter((p) => p.type === b);
        const near = A.some((p) => B.some((q) => Math.hypot(p.x - q.x, p.z - q.z) < 1.5));
        if (!near) continue;
      }
      (isBad ? bad : good).set(k, { a, b, zone, zoneName: names[zone] ?? zone });
    }
  }
  const sheltered = new Set(g.structures.filter((s) => s.type !== 'bed').map((s) => s.id));
  const needy = plants.filter((p) => getRule(p.type).shelter === 'souhaite');
  const shelterOk = g.structures.some((s) => sheltered.has(s.id)) ? needy.filter((p) => p.parentId && sheltered.has(p.parentId)).length : needy.length;
  // rotation : une famille déjà cultivée dans la zone plus récemment que son délai de repos
  const hist = zoneHistory(g, year), rotationBad: LayoutReport['rotationBad'] = [];
  for (const [zone, ym] of hist) {
    const prev = [...ym.entries()].filter(([y]) => y < year);
    const cur = ym.get(year) ?? new Set<string>();
    for (const f of cur) if (prev.some(([y, fs]) => fs.has(f) && year - y < restYears(f))) rotationBad.push({ zone, zoneName: names[zone] ?? zone, family: f });
  }
  const crowded = plants.filter((p, i) => plants.some((q, j) => j !== i && zoneOf(q) === zoneOf(p) && Math.hypot(p.x - q.x, p.z - q.z) < 0.6 * Math.min(getSpec(p.type).spacingCm, getSpec(q.type).spacingCm) / 100)).length;
  let score = 100 - bad.size * 12 - rotationBad.length * 8 - (needy.length ? Math.round(((needy.length - shelterOk) / needy.length) * 20) : 0) - (plants.length ? Math.round((crowded / plants.length) * 30) : 0) + Math.min(10, good.size * 2);
  score = Math.max(0, Math.min(100, score));
  return { good: [...good.values()], bad: [...bad.values()], shelterOk, shelterTotal: needy.length, rotationBad, crowded, total: plants.length, score };
}
