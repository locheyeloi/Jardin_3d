import { exampleGarden } from '../src/data/exampleGarden';
import { optimize } from '../src/plan/optimize';
import { evalLayout } from '../src/plan/layout';
import { getSpec } from '../src/config/catalog';
import { zoneOf, inside } from '../src/lib/geometry';

let fails = 0;
const ok = (c: boolean, m: string) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const g = exampleGarden();
const wish: Record<string, number> = {};
for (const p of g.plants) wish[p.type] = (wish[p.type] ?? 0) + 1;
console.log('souhait', JSON.stringify(wish));
for (const move of [false, true]) {
  const base = move ? { ...g, terrain: { width: 15, length: 10 } } : g;
  const r = optimize(base, wish, { moveStructures: move, includeOrchard: false, year: 2026 });
  const un = Object.values(r.unplaced).reduce((a, b) => a + b, 0), want = Object.values(wish).reduce((a, b) => a + b, 0);
  console.log(`-- move=${move} placés ${r.placed}/${want}, non placés ${un}, score ${r.before.score} -> ${r.after.score}`);
  ok(r.placed + un === want, 'tous les plants sont placés ou signalés');
  const gg = { ...base, structures: r.structures, plants: r.plants };
  ok(r.plants.every((p) => p.x >= -0.01 && p.x <= base.terrain.width + 0.01 && p.z >= -0.01 && p.z <= base.terrain.length + 0.01), 'tous dans le terrain');
  ok(r.plants.every((p) => p.parentId || !r.structures.some((s) => inside(s, p.x, p.z, 0.2))), 'aucun plant de pleine terre dans une structure');
  let minRatio = 9, over = 0;
  r.plants.forEach((p, i) => r.plants.slice(i + 1).forEach((q) => { if (zoneOf(p) !== zoneOf(q) && !(!p.parentId && !q.parentId)) return; const d = Math.hypot(p.x - q.x, p.z - q.z), m = Math.min(getSpec(p.type).spacingCm, getSpec(q.type).spacingCm) / 100; if (d < 0.95 * m) over++; minRatio = Math.min(minRatio, d / m); }));
  ok(over === 0, `espacements respectés (min ${minRatio.toFixed(2)})`);
  ok(evalLayout(gg, 2026).bad.length === 0, 'aucun voisinage défavorable : ' + JSON.stringify(evalLayout(gg, 2026).bad.map((b) => b.a + '/' + b.b)));
  const tom = r.plants.filter((p) => p.type === 'tomate');
  ok(tom.length === 0 || tom.every((p) => r.structures.find((s) => s.id === p.parentId)?.type === 'tunnel'), 'tomates sous le tunnel');
  for (const a of r.assignments) console.log('   ', a.count, '×', a.type, '→', a.zoneName, a.why.join(' ; '));
  if (move) { r.structures.forEach((s) => console.log('    struct', s.name, s.x, s.z, s.rotation)); ok(r.moved, 'structures rangées'); ok(r.structures.every((s, i) => r.structures.slice(i + 1).every((t) => Math.abs(s.x - t.x) * 2 >= (s.width + t.width) * 0.999 - 1e-6 || Math.abs(s.z - t.z) * 2 >= (s.length + t.length) * 0.999 - 1e-6 || s.rotation !== 0 || t.rotation !== 0)), 'pas de chevauchement (rotation 0)'); }
}
// terrain trop petit
const small = { ...g, structures: [], plants: [], terrain: { width: 4, length: 3 } };
const rs = optimize(small, wish, { moveStructures: true, includeOrchard: false, year: 2026 });
ok(Object.keys(rs.unplaced).length > 0, 'terrain trop petit : non placés signalés');
// antagonistes forcés
const gw = { ...g, structures: [], plants: [] };
const rr = optimize(gw, { tomate: 4, 'pomme-de-terre': 4 }, { moveStructures: false, includeOrchard: false, year: 2026 });
ok(rr.placed === 8, 'antagonistes en pleine terre : tous placés'); ok(evalLayout({ ...gw, plants: rr.plants }, 2026).bad.length === 0, 'antagonistes en pleine terre : tenus à distance');
console.log('antagonistes pleine terre: placés', rr.placed, 'zones', JSON.stringify(rr.plants.map((p) => p.type + ':' + p.z.toFixed(1)).slice(0, 8)));
process.exit(fails ? 1 : 0);
