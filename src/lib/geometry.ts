import type { Structure } from '../types';

export const DEG = Math.PI / 180;
export const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
/** Borne v dans [a, b]. Une valeur non numérique (NaN) retombe sur la borne basse au lieu de se propager. */
export const clamp = (v: number, a: number, b: number) => (Number.isNaN(v) ? a : Math.min(b, Math.max(a, v)));
export const snapTo = (v: number, step: number) => Math.round(v / step) * step;
export const round = (v: number, d = 3) => Math.round(v * 10 ** d) / 10 ** d;

/** Local -> monde (rotation autour de Y, convention Three.js). */
export function toWorld(s: { x: number; z: number; rotation: number }, lx: number, lz: number): [number, number] {
  const c = Math.cos(s.rotation * DEG), n = Math.sin(s.rotation * DEG);
  return [s.x + lx * c + lz * n, s.z - lx * n + lz * c];
}
export function toLocal(s: { x: number; z: number; rotation: number }, wx: number, wz: number): [number, number] {
  const c = Math.cos(s.rotation * DEG), n = Math.sin(s.rotation * DEG);
  const dx = wx - s.x, dz = wz - s.z;
  return [c * dx - n * dz, n * dx + c * dz];
}
export function corners(s: Structure): Array<[number, number]> {
  const hw = s.width / 2, hl = s.length / 2;
  return ([[-hw, -hl], [hw, -hl], [hw, hl], [-hw, hl]] as Array<[number, number]>).map(([a, b]) => toWorld(s, a, b));
}
export function inside(s: Structure, x: number, z: number, margin = 0): boolean {
  const [lx, lz] = toLocal(s, x, z);
  return Math.abs(lx) <= s.width / 2 + margin && Math.abs(lz) <= s.length / 2 + margin;
}
/** Structure la plus petite contenant le point (sinon null = pleine terre). */
export function findParent(structures: Structure[], x: number, z: number): Structure | null {
  let best: Structure | null = null;
  for (const s of structures) if (inside(s, x, z) && (!best || s.width * s.length < best.width * best.length)) best = s;
  return best;
}
/** Hauteur Y de la surface de culture d'une structure. */
export function supportY(s: Structure | null | undefined): number {
  if (!s) return 0;
  if (s.type === 'bed') return Math.max(0.02, s.height - 0.03);
  if (s.type === 'coldframe') return 0.06;
  return 0.005;
}
/** Chevauchement de deux rectangles orientés (SAT). */
export function overlap(a: Structure, b: Structure): boolean {
  const ca = corners(a), cb = corners(b);
  const axes: Array<[number, number]> = [];
  for (const c of [ca, cb]) for (let i = 0; i < 2; i++) {
    const p = c[i], q = c[i + 1];
    axes.push([-(q[1] - p[1]), q[0] - p[0]]);
  }
  for (const [ax, az] of axes) {
    const len = Math.hypot(ax, az) || 1;
    const pr = (c: Array<[number, number]>) => { const v = c.map(([x, z]) => (x * ax + z * az) / len); return [Math.min(...v), Math.max(...v)]; };
    const [a0, a1] = pr(ca), [b0, b1] = pr(cb);
    if (a1 <= b0 + 0.005 || b1 <= a0 + 0.005) return false;
  }
  return true;
}
export function overlappingIds(structures: Structure[]): Set<string> {
  const out = new Set<string>();
  for (let i = 0; i < structures.length; i++) for (let j = i + 1; j < structures.length; j++)
    if (overlap(structures[i], structures[j])) { out.add(structures[i].id); out.add(structures[j].id); }
  return out;
}
export function hashYaw(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) { h ^= id.charCodeAt(i); h = Math.imul(h, 16777619); }
  return ((h >>> 0) % 6283) / 1000;
}

/** Zone d'un plant : 'verger', l'id d'une structure, ou 'ground' (pleine terre). */
export const zoneOf = (p: { parentId?: string | null; area?: 'verger' }): string => (p.area === 'verger' ? 'verger' : p.parentId ?? 'ground');
export type View = 'jardin' | 'verger';
export const inView = (p: { area?: 'verger' }, view: View) => (view === 'verger') === (p.area === 'verger');
