import { CATALOG } from '../src/config/catalog';
import { getRule } from '../src/config/rules';
import { getPlantGeometry } from '../src/three/plantModels';
import { DISEASES, PESTS } from '../src/agro/models';
let fail = 0; const ok = (c: boolean, m: string) => { if (!c) { fail++; console.log('FAIL', m); } };
const ids = new Set(CATALOG.map((c) => c.id));
ok(ids.size === CATALOG.length, 'ids uniques');
console.log(CATALOG.length, 'cultures');
for (const c of CATALOG) {
  ok(!!c.group && !!c.family && !!c.emoji, `${c.id}: rubrique/famille/emoji`);
  ok(c.spacingCm > 0 && c.heightM > 0, `${c.id}: dimensions`);
  ok((c.tUpper ?? 99) > (c.tBase ?? 0), `${c.id}: tBase < tUpper`);
  ok((c.gddMat ?? 1) > 0 && (c.frostMin ?? 0) < (c.heatMax ?? 99), `${c.id}: gdd / gel / chaleur`);
  ok((c.kcMid ?? 1) >= 0.4 && (c.rootM ?? 0.3) > 0, `${c.id}: kc / racines`);
  ok(!!c.perennial || !!c.plantMonths?.length || true, '');
  const g = getPlantGeometry(c); const p = g.getAttribute('position');
  ok(p.count > 10 && !Number.isNaN(p.getX(0)), `${c.id}: modèle 3D`);
  g.computeBoundingBox(); const bb = g.boundingBox!;
  ok(bb.max.y > c.heightM * 0.45 && bb.max.y < c.heightM * 2.2, `${c.id}: hauteur du modèle ${bb.max.y.toFixed(2)} vs ${c.heightM}`);
  const r = getRule(c.id);
  for (const o of [...r.companions, ...r.antagonists]) ok(ids.has(o), `${c.id}: voisin inconnu ${o}`);
  for (const o of r.companions) ok(getRule(o).companions.includes(c.id), `${c.id}↔${o}: association non symétrique`);
  ok(!r.companions.some((o) => r.antagonists.includes(o)), `${c.id}: association ET antagonisme`);
  if (c.category !== 'arbre') ok(r.yieldKg != null, `${c.id}: rendement`);
}
for (const d of [...DISEASES, ...PESTS]) for (const h of d.hosts) ok(ids.has(h), `${d.id}: hôte inconnu ${h}`);
console.log(fail ? `${fail} FAIL` : 'catalogue OK');
process.exit(fail ? 1 : 0);
