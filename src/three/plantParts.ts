import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BufferGeometry, Color, Float32BufferAttribute, IcosahedronGeometry, LatheGeometry, Matrix4, SphereGeometry, Vector2 } from 'three';
import { bake } from './util';

/** Primitives botaniques procédurales : feuilles courbées à nervure, tiges effilées, fruits lisses et brillants.
 *  Tout est « cuit » en une seule géométrie par espèce (couleurs de sommet), donc rendu en instances. */
export interface Part { geo: BufferGeometry; color: string; gloss?: number }
export type V3 = [number, number, number];

// ------------------------------------------------------------------ hasard reproductible (même plante = même forme)
let state = 1;
export function seedRng(key: string) {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  state = h >>> 0 || 1;
}
export function rnd(): number {
  state = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(state ^ (state >>> 15), 1 | state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const jit = (a: number) => (rnd() - 0.5) * 2 * a;
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

// ------------------------------------------------------------------ couleurs
const tmp = { h: 0, s: 0, l: 0 };
/** Harmonise avec la charte de l'app : verts sauge plus doux, accents chauds légèrement désaturés. */
export function theme(hex: string): string {
  const c = new Color(hex); c.getHSL(tmp);
  const green = tmp.h > 0.17 && tmp.h < 0.45;
  if (green) c.setHSL(0.27 + (tmp.h - 0.3) * 0.5, Math.min(0.55, tmp.s * 0.68), Math.min(0.62, tmp.l * 0.92 + 0.05));
  else c.setHSL(tmp.h, tmp.s * 0.9, Math.min(0.9, tmp.l + 0.02));
  return '#' + c.getHexString();
}
export const shade = (hex: string, k: number) => { const c = new Color(hex); c.offsetHSL(0, 0, k); return '#' + c.getHexString(); };
export const mix = (a: string, b: string, t: number) => '#' + new Color(a).lerp(new Color(b), t).getHexString();

function setColors(g: BufferGeometry, f: (i: number, x: number, y: number, z: number) => Color) {
  const pos = g.attributes.position, arr = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) { const c = f(i, pos.getX(i), pos.getY(i), pos.getZ(i)); arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  g.setAttribute('color', new Float32BufferAttribute(arr, 3));
}
/** Dégradé vertical base → sommet (dans le repère local de la géométrie) avec un léger bruit par sommet. */
export function paint(g: BufferGeometry, base: string, top?: string, noise = 0.02): BufferGeometry {
  g.computeBoundingBox();
  const bb = g.boundingBox!, a = new Color(theme(base)), b = new Color(theme(top ?? base)), c = new Color(), span = Math.max(1e-6, bb.max.y - bb.min.y);
  setColors(g, (_i, _x, y) => { c.copy(a).lerp(b, (y - bb.min.y) / span); if (noise) c.offsetHSL(0, 0, (rnd() - 0.5) * noise); return c; });
  return g;
}

// ------------------------------------------------------------------ feuille
export interface BladeOpt { curl?: number; fold?: number; ruffle?: number; shape?: 'lance' | 'ovate' | 'round'; tip?: string; seg?: number; wide?: boolean }
const SHAPE_K = { lance: 1.0, ovate: 0.7, round: 0.55 }, SHAPE_P = { lance: 0.9, ovate: 0.75, round: 0.5 };
/** Limbe courbé : part de l'origine, s'étend le long de +Y (courbe vers +X), largeur le long de Z.
 *  Pli central (nervure), bords ondulés, dégradé base → pointe. */
export function blade(len: number, wid: number, base: string, o: BladeOpt = {}): BufferGeometry {
  const S = o.seg ?? 4, curl = o.curl ?? 0.5, fold = o.fold ?? 0.28, ruf = o.ruffle ?? 0, k = SHAPE_K[o.shape ?? 'ovate'], pw = SHAPE_P[o.shape ?? 'ovate'];
  const cb = new Color(theme(base)), ct = new Color(theme(o.tip ?? shade(base, 0.07))), c = new Color();
  const pos: number[] = [], col: number[] = [], idx: number[] = [], phase = rnd() * 6.28, wide = !!o.wide, cross = wide ? [-1, -0.5, 0, 0.5, 1] : [-1, 0, 1];
  let cx = 0, cy = 0;
  for (let i = 0; i <= S; i++) {
    const t = i / S, phi = curl * t;
    if (i > 0) { cx += (Math.sin(phi) * len) / S; cy += (Math.cos(phi) * len) / S; }
    const w = (wid / 2) * Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(t, k))), pw), nx = -Math.cos(phi), ny = Math.sin(phi);
    for (const s of cross) {
      const edge = wide ? s * s : Math.abs(s), off = fold * w * edge + ruf * w * Math.abs(s) * Math.sin(t * 8 + s * 2.2 + phase);
      pos.push(cx + nx * off, cy + ny * off, s * w);
      c.copy(cb).lerp(ct, t);
      if (s === 0) c.offsetHSL(0, -0.04, 0.045); else c.offsetHSL(0, 0, -0.015 * Math.abs(s));
      col.push(c.r, c.g, c.b);
    }
  }
  const K = cross.length;
  for (let i = 0; i < S; i++) for (let j = 0; j < K - 1; j++) { const a = i * K + j, b = a + 1, d = a + K, e = d + 1; idx.push(a, d, b, b, d, e); }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('color', new Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// ------------------------------------------------------------------ tige effilée suivant une courbe
export function tube(pts: V3[], r0: number, r1: number, base: string, top?: string, sides = 5): BufferGeometry {
  const n = pts.length, pos: number[] = [], col: number[] = [], idx: number[] = [];
  const a = new Color(theme(base)), b = new Color(theme(top ?? base)), c = new Color();
  for (let i = 0; i < n; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[Math.min(n - 1, i + 1)];
    let tx = p1[0] - p0[0], ty = p1[1] - p0[1], tz = p1[2] - p0[2]; const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
    const ux = Math.abs(ty) > 0.9 ? 1 : 0, uy = ux ? 0 : 1;
    let nx = ty * 0 - tz * uy, ny = tz * ux - tx * 0, nz = tx * uy - ty * ux; const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
    const bx = ty * nz - tz * ny, by = tz * nx - tx * nz, bz = tx * ny - ty * nx, t = i / (n - 1), r = lerp(r0, r1, t);
    c.copy(a).lerp(b, t);
    for (let j = 0; j < sides; j++) {
      const th = (j / sides) * Math.PI * 2, cs = Math.cos(th) * r, sn = Math.sin(th) * r;
      pos.push(pts[i][0] + nx * cs + bx * sn, pts[i][1] + ny * cs + by * sn, pts[i][2] + nz * cs + bz * sn);
      col.push(c.r, c.g, c.b);
    }
  }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < sides; j++) {
    const a0 = i * sides + j, a1 = i * sides + ((j + 1) % sides), b0 = a0 + sides, b1 = a1 + sides; idx.push(a0, b0, a1, a1, b0, b1);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('color', new Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
/** Courbe de tige : monte de h avec une flexion (bx, bz) croissante. */
export function stemPts(h: number, bx = 0, bz = 0, n = 6, x0 = 0, y0 = 0, z0 = 0): V3[] {
  return Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [x0 + bx * t * t, y0 + h * t, z0 + bz * t * t] as V3; });
}
/** Point d'une tige à la hauteur relative t. */
export function along(pts: V3[], t: number): V3 {
  const f = Math.min(0.9999, Math.max(0, t)) * (pts.length - 1), i = Math.floor(f), u = f - i;
  return [lerp(pts[i][0], pts[i + 1][0], u), lerp(pts[i][1], pts[i + 1][1], u), lerp(pts[i][2], pts[i + 1][2], u)];
}

// ------------------------------------------------------------------ volumes lisses
/** Sphère lisse : le nombre de facettes s'adapte à la taille (une baie n'a pas besoin de 500 sommets). */
export function ball(r: number, base: string, top?: string, sy = 1, sx = 1, sz = 1): BufferGeometry {
  const [w, h] = r < 0.03 ? [7, 5] : r < 0.06 ? [9, 6] : [12, 8];
  const g = new SphereGeometry(r, w, h); g.scale(sx, sy, sz);
  return paint(g, base, top);
}
/** Fraise : cône arrondi, épaules larges, pointe vers le bas ; le bruit de couleur évoque les akènes. */
export function berry(r: number, base: string, top?: string): BufferGeometry {
  const pts = [[0, -1.25], [0.32, -1.0], [0.68, -0.45], [0.92, 0.15], [0.86, 0.55], [0.5, 0.72], [0, 0.72]].map(([x, y]) => new Vector2(x * r, y * r));
  return paint(new LatheGeometry(pts, 8), base, top, 0.12);
}
/** Sphère irrégulière (inflorescence de chou-fleur, brocoli) : bosselée par déplacement des sommets. */
export function bumpy(r: number, base: string, top: string, amp = 0.12, sy = 1, detail = 2): BufferGeometry {
  const src = new IcosahedronGeometry(r, detail); src.deleteAttribute('normal'); src.deleteAttribute('uv');
  const g = mergeVertices(src, 1e-4), p = g.attributes.position;           // sommets partagés → ombrage lisse
  for (let i = 0; i < p.count; i++) { const k = 1 + jit(amp); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * sy, p.getZ(i) * k); }
  g.computeVertexNormals();
  return paint(g, base, top, 0.05);
}

// ------------------------------------------------------------------ matrices
export const M = (a: number, r: number, y: number, tilt = 0, s = 1) =>
  new Matrix4().makeRotationY(a).multiply(new Matrix4().makeTranslation(r, y, 0)).multiply(new Matrix4().makeRotationZ(-tilt)).multiply(new Matrix4().makeScale(s, s, s));
export const T = (x: number, y: number, z: number) => new Matrix4().makeTranslation(x, y, z);
export const put = (geo: BufferGeometry, m: Matrix4, gloss = 0): Part => ({ geo: bake(geo, m), color: '', gloss });
export const xf = (parts: Part[], m: Matrix4): Part[] => parts.map((p) => ({ ...p, geo: bake(p.geo, m) }));
