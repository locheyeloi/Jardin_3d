import type { Garden, Plant, Structure } from '../types';
import { getSpec } from '../config/catalog';
import { getRule } from '../config/rules';
import { findParent, toWorld, uid, round } from '../lib/geometry';
import { evalLayout, type LayoutReport } from './layout';
import { zoneHistory } from './history';
import { restYears } from '../config/rules';

export interface OptOptions { moveStructures: boolean; includeOrchard: boolean; year: number }
export interface Assignment { type: string; count: number; zoneId: string; zoneName: string; why: string[] }
export interface OptResult {
  structures: Structure[]; plants: Plant[]; assignments: Assignment[]; unplaced: Record<string, number>; notes: string[];
  before: LayoutReport; after: LayoutReport; moved: boolean; placed: number;
}

const BORDER = 0.5, GAP = 0.8, EDGE = 0.15;
const sp = (t: string) => Math.max(0.05, getSpec(t).spacingCm / 100);
const rowSp = (t: string) => Math.max(sp(t), (getRule(t).rowCm ?? 0) / 100);
const hgt = (t: string) => getSpec(t).heightM;

/** Range les structures en rangées : les plus hautes au nord (z faible), grand axe nord-sud, allées de 0,8 m. Tout ou rien. */
function packStructures(W: number, L: number, list: Structure[]): Structure[] | null {
  const order = [...list].sort((a, b) => b.height - a.height || b.width * b.length - a.width * a.length);
  const out = new Map<string, Structure>();
  let x = BORDER, z = BORDER, rowDepth = 0;
  for (const s of order) {
    let placed = false;
    for (let attempt = 0; attempt < 2 && !placed; attempt++) {
      for (const rot of [0, 90]) {
        const fw = rot === 0 ? s.width : s.length, fl = rot === 0 ? s.length : s.width;
        if (x + fw <= W - BORDER + 1e-6 && z + fl <= L - BORDER + 1e-6) {
          out.set(s.id, { ...s, rotation: rot, x: round(x + fw / 2, 2), z: round(z + fl / 2, 2) });
          x += fw + GAP; rowDepth = Math.max(rowDepth, fl); placed = true; break;
        }
      }
      if (!placed && attempt === 0) { x = BORDER; z += rowDepth + GAP; rowDepth = 0; }
    }
    if (!placed) return null;
  }
  return list.map((s) => out.get(s.id)!);
}

interface Zone { id: string; name: string; s?: Structure; covered: boolean; areaLeft: number; uw: number; ul: number; items: Array<{ type: string; count: number; why: string[] }> }

export function optimize(g: Garden, wish: Record<string, number>, opt: OptOptions): OptResult {
  const notes: string[] = [];
  const before = evalLayout(g, opt.year);
  const W = g.terrain.width, L = g.terrain.length;
  let structures = g.structures.map((s) => ({ ...s }));
  let moved = false;
  if (opt.moveStructures && structures.length) {
    const packed = packStructures(W, L, structures);
    if (packed) { structures = packed; moved = true; notes.push('Structures rangées : les plus hautes au nord pour ne pas faire d\'ombre, grand axe nord-sud, allées de 0,8 m.'); }
    else notes.push('Le terrain est trop petit pour réorganiser toutes les structures avec des allées : positions conservées.');
  }
  const gg: Garden = { ...g, structures };
  const hist = zoneHistory(g, opt.year);

  // ---- zones et capacités
  const zones: Zone[] = structures.map((s) => ({ id: s.id, name: s.name, s, covered: s.type !== 'bed', uw: Math.max(0, s.width - 2 * EDGE), ul: Math.max(0, s.length - 2 * EDGE), areaLeft: Math.max(0, s.width - 2 * EDGE) * Math.max(0, s.length - 2 * EDGE) * 0.92, items: [] }));
  const footprint = structures.reduce((a, s) => a + (s.width + 1) * (s.length + 1), 0);
  const groundFree = Math.max(0, (W - 2 * 0.4) * (L - 2 * 0.4) - footprint) * 0.85;
  zones.push({ id: 'ground', name: 'Pleine terre', covered: false, uw: W, ul: L, areaLeft: groundFree, items: [] });
  const hasShelter = zones.some((z) => z.s && z.s.type !== 'bed' && z.s.type !== 'coldframe');

  const crops = Object.entries(wish).filter(([t, n]) => n > 0 && getSpec(t).category !== 'arbre').map(([type, count]) => ({ type, count }));
  // les cultures qui exigent un abri d'abord, puis les plus grosses surfaces
  crops.sort((a, b) => (getRule(b.type).shelter === 'souhaite' ? 1 : 0) - (getRule(a.type).shelter === 'souhaite' ? 1 : 0) || b.count * sp(b.type) * rowSp(b.type) - a.count * sp(a.type) * rowSp(a.type));

  const unplaced: Record<string, number> = {};
  const fits = (type: string, z: Zone) => !z.s || z.s.type === 'bed' || hgt(type) <= z.s.height - 0.15;
  const clash = (type: string, z: Zone) => z.id !== 'ground' && z.items.some((it) => getRule(type).antagonists.includes(it.type) || getRule(it.type).antagonists.includes(type));
  const cell = (t: string) => sp(t) * rowSp(t);

  for (const c of crops) {
    const r = getRule(c.type), spec = getSpec(c.type);
    let remaining = c.count;
    while (remaining > 0) {
      let best: { z: Zone; score: number; why: string[] } | null = null;
      for (const z of zones) {
        if (!fits(c.type, z) || clash(c.type, z)) continue;
        const cap = Math.floor(z.areaLeft / cell(c.type));
        if (cap < 1) continue;
        let score = 0; const why: string[] = [];
        const tender = r.shelter === 'souhaite';
        if (tender && z.s && (z.s.type === 'tunnel' || z.s.type === 'glasshouse')) { score += 40; why.push('abri chaud pour une culture frileuse'); }
        else if (tender && z.s?.type === 'coldframe') { score += 8; }
        else if (tender && hasShelter) score -= 15;
        else if (!tender && z.s && (z.s.type === 'tunnel' || z.s.type === 'glasshouse')) score -= 25;
        if (!tender && !z.covered) score += 8;
        if (!tender && z.s?.type === 'coldframe' && hgt(c.type) <= 0.3) { score += 14; why.push('châssis : idéal pour les cultures basses et rustiques'); }
        if (z.id === 'ground' && z.items.some((it) => r.antagonists.includes(it.type) || getRule(it.type).antagonists.includes(c.type))) { score -= 20; why.push('à distance des mauvais voisins'); }
        const comp = z.items.filter((it) => r.companions.includes(it.type) || getRule(it.type).companions.includes(c.type));
        if (comp.length) { score += 8 * comp.length; why.push('bon voisinage avec ' + comp.map((it) => getSpec(it.type).name).join(', ')); }
        if (z.items.length) { const mk = z.items.reduce((a, it) => a + (getSpec(it.type).kcMid ?? 1), 0) / z.items.length; score += Math.max(-3, 3 - 10 * Math.abs((spec.kcMid ?? 1) - mk)); }
        const fam = spec.family ?? spec.id, zm = hist.get(z.id);
        if (zm) for (const [y, fs] of zm) if (y < opt.year && fs.has(fam) && opt.year - y < restYears(fam)) { score -= 25; why.push(`⚠ ${fam} déjà cultivées ici en ${y}`); break; }
        if (cap >= remaining) score += 10;
        if (z.items.some((it) => it.type === c.type)) score += 12;
        score += (z.covered ? 0 : 1) + Math.min(5, cap / 50);
        if (!best || score > best.score) best = { z, score, why };
      }
      if (!best) { unplaced[c.type] = (unplaced[c.type] ?? 0) + remaining; break; }
      const take = Math.min(remaining, Math.floor(best.z.areaLeft / cell(c.type)));
      const ex = best.z.items.find((it) => it.type === c.type);
      if (ex) { ex.count += take; } else best.z.items.push({ type: c.type, count: take, why: best.why });
      best.z.areaLeft -= take * cell(c.type);
      remaining -= take;
    }
  }

  // ---- placement fin
  const pos = new Map<string, Array<[number, number]>>(), zoneOfPos = new Map<string, string>();
  const push = (type: string, x: number, z: number, zone: string) => { (pos.get(type) ?? pos.set(type, []).get(type)!).push([x, z]); zoneOfPos.set(`${type}|${round(x)}|${round(z)}`, zone); };
  const orderBands = (items: Zone['items']) => {
    const left = [...items].sort((a, b) => hgt(b.type) - hgt(a.type)), out: typeof left = [];
    while (left.length) {
      const last = out[out.length - 1];
      let i = 0;
      if (last) {
        const ok = left.findIndex((it) => !(getRule(last.type).antagonists.includes(it.type) || getRule(it.type).antagonists.includes(last.type)));
        if (ok > 0 && (getRule(last.type).antagonists.includes(left[0].type) || getRule(left[0].type).antagonists.includes(last.type))) i = ok; const j = left.findIndex((it) => getRule(last.type).companions.includes(it.type) || getRule(it.type).companions.includes(last.type)); if (j >= 0 && hgt(left[j].type) <= hgt(last.type) + 0.3) i = j; }
      out.push(left.splice(i, 1)[0]);
    }
    return out;
  };
  for (const z of zones.filter((q) => q.s)) {
    const s = z.s!; let zLoc = -s.length / 2 + EDGE, prevRow = 0;
    for (const it of orderBands(z.items)) {
      const ds = sp(it.type), dr = rowSp(it.type);
      if (prevRow) zLoc += Math.max(prevRow, dr) - 0; else zLoc += 0;
      const perRow = Math.max(1, Math.floor(z.uw / ds) + 1);
      let left = it.count;
      while (left > 0) {
        if (zLoc > s.length / 2 - EDGE + 1e-6) { unplaced[it.type] = (unplaced[it.type] ?? 0) + left; left = 0; break; }
        const n = Math.min(perRow, left), x0 = -((n - 1) * ds) / 2;
        for (let i = 0; i < n; i++) { const [wx, wz] = toWorld(s, x0 + i * ds, zLoc); push(it.type, wx, wz, s.id); }
        left -= n; if (left > 0) zLoc += dr;
      }
      prevRow = dr;
    }
  }
  const gz = zones.find((q) => q.id === 'ground')!;
  if (gz.items.length) {
    const blocked = (x: number, z: number) => structures.some((s) => { const dx = x - s.x, dz = z - s.z, c = Math.cos((s.rotation * Math.PI) / 180), n = Math.sin((s.rotation * Math.PI) / 180); const lx = c * dx - n * dz, lz = n * dx + c * dz; return Math.abs(lx) <= s.width / 2 + 0.5 && Math.abs(lz) <= s.length / 2 + 0.5; });
    let zRow = 0.4;
    let prev: string | null = null;
    for (const it of orderBands(gz.items)) {
      const ds = sp(it.type), dr = rowSp(it.type);
      if (prev) { const bad = getRule(prev).antagonists.includes(it.type) || getRule(it.type).antagonists.includes(prev); zRow += bad ? 1.7 : Math.max(0.3, dr); }
      let left = it.count;
      while (left > 0) {
        if (zRow > L - 0.4 + 1e-6) { unplaced[it.type] = (unplaced[it.type] ?? 0) + left; left = 0; break; }
        let placedRow = 0;
        for (let x = 0.4; x <= W - 0.4 + 1e-6 && left > 0; x += ds) if (!blocked(x, zRow)) { push(it.type, x, zRow, 'ground'); left--; placedRow++; }
        if (left > 0) zRow += dr; else if (!placedRow) zRow += dr;
      }
      prev = it.type;
    }
  }

  // ---- reconstruction des plants (on réutilise les plants existants : date, nom, stade)
  const pool = new Map<string, Plant[]>();
  for (const p of g.plants) if (p.area !== 'verger') (pool.get(p.type) ?? pool.set(p.type, []).get(p.type)!).push(p);
  const newPlants: Plant[] = [];
  for (const [type, ps] of pos) {
    const old = pool.get(type) ?? [];
    ps.forEach(([x, z], i) => {
      const par = findParent(structures, x, z), base = old[i];
      newPlants.push({ id: base?.id ?? uid(), type, x: round(x), z: round(z), growth: base?.growth ?? 0.4, parentId: par ? par.id : null, ...(base?.datePlantation ? { datePlantation: base.datePlantation } : {}), ...(base?.name ? { name: base.name } : {}) });
    });
  }
  const orchardOld = g.plants.filter((p) => p.area === 'verger');
  let orchard = orchardOld;
  if (opt.includeOrchard && g.verger && orchardOld.length) {
    const r = layoutOrchard(g.verger.width, g.verger.length, orchardOld);
    orchard = r.plants; if (r.dropped) { unplaced['__arbres'] = r.dropped; }
    notes.push('Verger : arbres en quinconce, les plus grands au nord, écartements respectés.');
  }

  const assignments: Assignment[] = [];
  for (const z of zones) for (const it of z.items) assignments.push({ type: it.type, count: it.count, zoneId: z.id, zoneName: z.name, why: it.why });
  const plants = [...newPlants, ...orchard];
  const after = evalLayout({ ...gg, plants }, opt.year);
  const placed = newPlants.length;
  if (after.bad.length === 0 && before.bad.length > 0) notes.push('Plus aucune association défavorable.');
  return { structures, plants, assignments, unplaced, notes, before, after, moved, placed };
}

function layoutOrchard(W: number, L: number, trees: Plant[]): { plants: Plant[]; dropped: number } {
  const order = [...trees].sort((a, b) => hgt(b.type) - hgt(a.type) || (a.type < b.type ? -1 : 1));
  const out: Plant[] = []; let dropped = 0;
  let z = 0, row = 0, x = 0, curType = '';
  for (const t of order) {
    const d = sp(t.type);
    if (t.type !== curType) { curType = t.type; if (out.length) { z += 0.87 * d; row++; } else z = d / 2; x = (row % 2 ? d : d / 2); }
    if (x + d / 2 > W + 1e-6) { z += 0.87 * d; row++; x = row % 2 ? d : d / 2; }
    if (z + d / 2 > L + 1e-6 || x > W + 1e-6) { dropped++; out.push({ ...t }); continue; }
    out.push({ ...t, x: round(x), z: round(z), area: 'verger', parentId: null }); x += d;
  }
  // arbres qui ne tiennent pas : conservés à leur place d'origine (non supprimés)
  return { plants: out, dropped };
}
