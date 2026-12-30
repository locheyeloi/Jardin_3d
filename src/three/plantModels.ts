import { BufferGeometry, Color, CylinderGeometry, Matrix4 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { PlantSpec } from '../types';
import { bake, withColor } from './util';
import { along, ball, berry, blade, bumpy, jit, lerp, M, mix, paint, put, rnd, seedRng, shade, stemPts, T, theme, tube, xf, type BladeOpt, type Part, type V3 } from './plantParts';

/** Modèles 100 % procéduraux : feuilles courbées à nervure, tiges effilées, fruits lisses et brillants.
 *  Origine = pied du plant, taille = plant adulte (mètres). Pour un modèle réel : "glb" dans catalog.json (voir Plants.tsx). */
export type { Part };

const PI = Math.PI;
const leafOf = (s: PlantSpec) => s.leaf ?? '#4f9a45';
const rad = (s: PlantSpec, max = 0.5) => Math.max(0.04, Math.min(max, s.spacingCm / 200));
const leafAt = (col: string, a: number, r: number, y: number, tilt: number, len: number, wid: number, o: BladeOpt = {}) => put(blade(len, wid, col, o), M(a, r, y, tilt));
const cyl = (rt: number, rb: number, h: number, col: string, top: string | undefined, x: number, y: number, z: number, sides = 6, rot?: Matrix4) =>
  put(paint(new CylinderGeometry(rt, rb, h, sides), col, top), rot ? T(x, y, z).multiply(rot) : T(x, y, z));
const stake = (h: number, x = 0.15, z = 0.02) => cyl(0.009, 0.011, h, '#b79562', '#c9aa78', x, h / 2, z, 5);
const fruit = (r: number, col: string, x: number, y: number, z: number, sy = 1, sx = 1, sz = 1): Part => put(ball(r, shade(col, -0.04), shade(col, 0.06), sy, sx, sz), T(x, y, z), 0.85);
const calyx = (r: number, col: string, x: number, y: number, z: number): Part[] =>
  Array.from({ length: 5 }, (_, i) => put(blade(r * 0.95, r * 0.5, col, { curl: 0.5, fold: 0.1, shape: 'lance', seg: 1 }), T(x, y, z).multiply(M((i / 5) * PI * 2, 0, 0, 1.15))));
const flower = (col: string, r: number, n: number, x: number, y: number, z: number, tilt = 0, centre = '#e8c13a'): Part[] => {
  const base = T(x, y, z).multiply(new Matrix4().makeRotationX(tilt));
  return [
    ...Array.from({ length: n }, (_, i) => put(blade(r, r * 0.62, col, { curl: 0.35, fold: 0.05, shape: 'round', seg: 2, tip: shade(col, 0.06) }), base.clone().multiply(M((i / n) * PI * 2, 0, 0, 1.35)))),
    put(ball(r * 0.22, centre, undefined, 0.7), base),
  ];
};

/** Feuille composée : rachis courbé, paires de folioles et foliole terminale. Repère local : rachis le long de +Y. */
function pinnate(col: string, len: number, pairs: number, ll: number, o: { curl?: number; lw?: number; shape?: BladeOpt['shape']; tip?: string; ruffle?: number } = {}): Part[] {
  const curl = o.curl ?? 0.7, N = 6, pts: V3[] = [[0, 0, 0]], ang: number[] = [0]; let cx = 0, cy = 0;
  for (let i = 1; i <= N; i++) { const phi = (curl * i) / N; cx += (Math.sin(phi) * len) / N; cy += (Math.cos(phi) * len) / N; pts.push([cx, cy, 0]); ang.push(phi); }
  const out: Part[] = [put(tube(pts, 0.006, 0.0025, shade(col, -0.08), undefined, 4), new Matrix4())];
  const lw = o.lw ?? 0.55;
  for (let k = 1; k <= pairs; k++) {
    const t = 0.18 + (0.72 * k) / pairs, p = along(pts, t), sz = 1 - 0.45 * Math.abs(t - 0.55);
    for (const sg of [-1, 1]) out.push(put(blade(ll * sz, ll * sz * lw, col, { curl: 0.55, fold: 0.3, shape: o.shape, tip: o.tip, ruffle: o.ruffle, seg: 3 }),
      T(p[0], p[1], p[2]).multiply(new Matrix4().makeRotationX(sg * (PI / 2 - 0.35 + jit(0.15)))).multiply(new Matrix4().makeRotationY(PI / 2))));
  }
  out.push(put(blade(ll * 1.05, ll * lw, col, { curl: 0.5, fold: 0.3, shape: o.shape, tip: o.tip, ruffle: o.ruffle, seg: 3 }), T(cx, cy, 0).multiply(new Matrix4().makeRotationZ(-ang[N]))));
  return out;
}

/** Rosette de feuilles en spirale (angle d'or) : les feuilles centrales sont dressées et plus courtes. */
function rosette(n: number, col: string, len: number, wid: number, o: { tip?: string; r0?: number; y0?: number; ta?: number; tb?: number; se?: number; ruffle?: number; fold?: number; curl?: number; shape?: BladeOpt['shape']; seg?: number } = {}): Part[] {
  const out: Part[] = [];
  for (let i = 0; i < n; i++) {
    const f = n > 1 ? i / (n - 1) : 0, a = i * 2.39996 + jit(0.15), tilt = lerp(o.ta ?? 1.2, o.tb ?? 0.3, f) + jit(0.08), sc = lerp(1, o.se ?? 0.55, f) * (0.92 + rnd() * 0.16);
    const sh = (i % 3) * 0.012 - 0.012;
    out.push(leafAt(shade(col, sh), a, o.r0 ?? 0.012, (o.y0 ?? 0.015) + f * 0.03, tilt, len * sc, wid * sc, { curl: o.curl ?? 0.9, fold: o.fold ?? 0.3, ruffle: o.ruffle, shape: o.shape ?? 'ovate', tip: o.tip, seg: o.seg, wide: (o.seg ?? 4) >= 5 }));
  }
  return out;
}

/** Couronne feuillue sur une ellipsoïde : feuilles orientées vers l'extérieur (haut sur le dessus, côté sur les flancs). */
function crown(col: string, cy: number, rx: number, ry: number, n: number, len: number, wid: number, shape: BladeOpt['shape'] = 'ovate', tip?: string, rmin = 0.5): Part[] {
  const out: Part[] = [];
  for (let i = 0; i < n; i++) {
    const ph = Math.acos(1 - 1.7 * rnd()), th = rnd() * PI * 2, rr = rmin + (1 - rmin) * rnd();
    const x = rx * rr * Math.sin(ph) * Math.cos(th), z = rx * rr * Math.sin(ph) * Math.sin(th), y = cy + ry * rr * Math.cos(ph);
    out.push(leafAt(shade(col, (i % 4) * 0.012 - 0.018 + jit(0.01)), Math.atan2(-z, x), Math.hypot(x, z), y, Math.min(2.2, ph * 0.95 + jit(0.25)), len * (0.85 + rnd() * 0.3), wid, { curl: 0.5, fold: 0.25, shape, tip, seg: 3 }));
  }
  return out;
}

function fruitTree(s: PlantSpec, o: { lobed?: boolean; fruitSize?: number; shape?: 'round' | 'oval' | 'drop' } = {}): Part[] {
  const h = s.heightM, L = leafOf(s), bark = '#6b4a30', R = Math.min(1.4, Math.max(h * 0.2, s.spacingCm / 400)), out: Part[] = [];
  const trunk = stemPts(h * 0.46, 0.05, 0.02, 6);
  out.push(put(tube(trunk, h * 0.03, h * 0.016, '#5a3e29', bark, 7), new Matrix4()));
  const top = trunk[trunk.length - 1], cy = h * 0.72;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * PI * 2 + 0.4, dx = Math.cos(a), dz = Math.sin(a), len = R * 0.95;
    out.push(put(tube([top, [top[0] + dx * len * 0.3, top[1] + len * 0.3, top[2] + dz * len * 0.3], [top[0] + dx * len * 0.65, top[1] + len * 0.55, top[2] + dz * len * 0.65], [top[0] + dx * len, top[1] + len * 0.7, top[2] + dz * len]], h * 0.012, h * 0.005, bark, undefined, 5), new Matrix4()));
  }
  // masses de feuillage irrégulières (volume et ombre propre du houppier) puis feuilles en surface
  for (let i = 0; i < 9; i++) {
    const ph = Math.acos(1 - 1.5 * rnd()), th = rnd() * PI * 2, d = R * 0.62;
    out.push(put(bumpy(R * (0.5 + rnd() * 0.12), shade(L, -0.12), shade(L, -0.04), 0.22, 0.85, 1), T(top[0] + Math.sin(ph) * Math.cos(th) * d * 1.1, cy + Math.cos(ph) * d * 0.75, top[2] + Math.sin(ph) * Math.sin(th) * d * 1.1)));
  }
  out.push(...xf(crown(L, 0, R * 1.12, R * 0.85, o.lobed ? 90 : 230, o.lobed ? 0.2 : 0.15, o.lobed ? 0.18 : 0.095, o.lobed ? 'round' : 'ovate', shade(L, 0.08), 0.8), T(top[0], cy, top[2])));
  const fr = (o.fruitSize ?? 0.04) * Math.max(0.8, h / 2.5);
  for (let i = 0; i < 8; i++) {
    const a = rnd() * PI * 2, d = R * (0.55 + 0.5 * rnd()), x = top[0] + Math.cos(a) * d, z = top[2] + Math.sin(a) * d, y = cy - R * (0.1 + 0.5 * rnd());
    out.push(put(tube([[x, y + fr * 1.7, z], [x, y + fr * 0.9, z]], 0.004, 0.003, '#6f8a3e', undefined, 3), new Matrix4()));
    out.push(fruit(fr, s.color, x, y, z, o.shape === 'oval' ? 1.15 : o.shape === 'drop' ? 1.3 : 0.92));
    out.push(...calyx(fr * 0.6, '#6a8a3a', x, y + fr * 0.82, z));
  }
  return out;
}

// ------------------------------------------------------------------ modèles dédiés
type SpecFn = (spec: PlantSpec) => Part[];
const BUILDERS: Record<string, SpecFn> = {
  tomate: (s) => {
    const h = s.heightM, L = leafOf(s), st = stemPts(h * 0.96, 0.07, 0.03, 7), out: Part[] = [put(tube(st, 0.016, 0.006, '#6f9a45', '#9bc062', 5), new Matrix4()), stake(h * 1.05)];
    const n = 11;
    for (let i = 0; i < n; i++) {
      const t = 0.1 + (0.86 * i) / (n - 1), p = along(st, t);
      out.push(...xf(pinnate(L, lerp(0.42, 0.26, i / (n - 1)), 3, 0.15, { curl: 0.9, lw: 0.62, ruffle: 0.15 }), T(p[0], p[1], p[2]).multiply(M(i * 2.4 + jit(0.3), 0.01, 0, 1.05 + jit(0.12)))));
    }
    for (const [t, ripe, k] of [[0.26, 1, 4], [0.45, 0.75, 4], [0.64, 0.35, 3], [0.82, 0, 3]] as Array<[number, number, number]>) {
      const p = along(st, t), a = t * 9, dx = Math.cos(a), dz = Math.sin(a);
      out.push(put(tube([p, [p[0] + dx * 0.06, p[1] + 0.03, p[2] + dz * 0.06], [p[0] + dx * 0.13, p[1] + 0.0, p[2] + dz * 0.13]], 0.005, 0.004, '#7aa347', undefined, 3), new Matrix4()));
      for (let i = 0; i < k; i++) {
        const x = p[0] + dx * (0.12 + i * 0.015) + jit(0.02), z = p[2] + dz * (0.12 + i * 0.015) + (i - k / 2) * 0.03, y = p[1] - 0.04 - (i % 2) * 0.03, c = i / k < ripe ? s.color : '#8db84a';
        out.push(fruit(0.045 - i * 0.003, c, x, y, z, 0.86), ...calyx(0.03, '#5a9a3a', x, y + 0.036, z));
      }
    }
    return out;
  },
  salade: (s) => [...rosette(15, leafOf(s) === '#4f9a45' ? '#6aae45' : leafOf(s), 0.19, 0.17, { tip: '#98cf5a', ruffle: 0.45, fold: 0.3, ta: 1.25, tb: 0.1, se: 0.4, curl: 1.0, shape: 'round', seg: 6, y0: 0.012 })],
  carotte: (s) => {
    const out: Part[] = [put(ball(0.022, '#f08a24', '#e06f10', 0.5), T(0, 0.005, 0))];
    for (let i = 0; i < 6; i++) out.push(...xf(pinnate('#4aa83f', 0.24, 4, 0.06, { curl: 0.55, lw: 0.3, shape: 'lance' }), M(i * 1.05 + jit(0.2), 0.01, 0.01, 0.3 + (i % 3) * 0.18)));
    return out;
  },
  courgette: (s) => {
    const L = leafOf(s), out: Part[] = [];
    for (let i = 0; i < 7; i++) {
      const a = i * 2.39996, r = 0.12 + (i % 3) * 0.07, y = 0.2 + (i % 3) * 0.05 + i * 0.01, len = 0.3 - i * 0.012;
      out.push(put(tube([[Math.cos(a) * 0.02, 0.04, -Math.sin(a) * 0.02], [Math.cos(a) * r * 0.55, y * 0.95, -Math.sin(a) * r * 0.55], [Math.cos(a) * r, y, -Math.sin(a) * r]], 0.013, 0.008, '#6c9a47', undefined, 4), new Matrix4()));
      out.push(leafAt(shade(L, (i % 2) * 0.02), a, r, y, 1.45, len, len * 1.2, { curl: 0.3, fold: 0.14, ruffle: 0.12, shape: 'round', tip: shade(L, 0.08), seg: 6, wide: true }));
    }
    out.push(put(ball(0.04, '#2d6b34', '#3d8240', 0.6), new Matrix4()));
    out.push(put(ball(0.036, '#3f7a3b', '#7aa653', 4.4, 1, 1), T(0.24, 0.045, 0.12).multiply(new Matrix4().makeRotationZ(PI / 2 + 0.1)).multiply(new Matrix4().makeRotationY(0.5)), 0.55));
    out.push(...flower('#f4c21a', 0.06, 5, -0.08, 0.26, 0.16, 0.5, '#d99a0e'));
    return out;
  },
  radis: () => {
    const out: Part[] = [put(ball(0.026, '#c42c4a', '#e0506a', 1.1), T(0, 0.022, 0), 0.5), put(ball(0.012, '#f2e8e8', '#f2e8e8', 1.6), T(0, -0.004, 0))];
    out.push(...rosette(7, '#4aa844', 0.12, 0.055, { r0: 0.006, y0: 0.04, ta: 1.0, tb: 0.4, se: 0.7, curl: 0.7, shape: 'round', ruffle: 0.3 }));
    return out;
  },
  fraise: (s) => {
    const out: Part[] = [put(ball(0.03, '#3f7a3b', '#4a8c44', 0.6), T(0, 0.03, 0))];
    for (let i = 0; i < 8; i++) {
      const a = i * 2.39996 + jit(0.2), e = [Math.cos(a) * 0.11, 0.11, -Math.sin(a) * 0.11] as V3;
      out.push(put(tube([[Math.cos(a) * 0.01, 0.04, -Math.sin(a) * 0.01], [Math.cos(a) * 0.06, 0.12, -Math.sin(a) * 0.06], e], 0.006, 0.004, '#7aa347', undefined, 3), new Matrix4()));
      for (let k = -1; k <= 1; k++) out.push(put(blade(0.1, 0.085, '#3a8a3a', { curl: 0.4, fold: 0.45, shape: 'round', ruffle: 0.25, tip: '#4a9a44', seg: 3 }), T(e[0], e[1], e[2]).multiply(new Matrix4().makeRotationY(a + k * 0.75)).multiply(new Matrix4().makeRotationZ(-1.05))));
    }
    for (let i = 0; i < 4; i++) {
      const a = i * 1.7 + 0.5, x = Math.cos(a) * 0.15, z = -Math.sin(a) * 0.15;
      out.push(put(tube([[x * 0.5, 0.06, z * 0.5], [x * 0.9, 0.075, z * 0.9], [x, 0.058, z]], 0.004, 0.004, '#8aae52', undefined, 3), new Matrix4()));
      out.push(put(berry(0.021, i < 3 ? shade(s.color, -0.05) : '#e8e8c0', shade(s.color, 0.06)), T(x, 0.03, z), 0.8), ...calyx(0.02, '#4a9a44', x, 0.052, z));
    }
    out.push(...flower('#fafafa', 0.03, 5, -0.06, 0.2, 0.03, 0.2));
    return out;
  },
  poireau: (s) => {
    const out: Part[] = [put(paint(new CylinderGeometry(0.02, 0.026, 0.28, 7), '#f4f2e2', '#d9e6c2'), T(0, 0.14, 0))];
    for (let i = 0; i < 8; i++) out.push(leafAt(i % 2 ? '#4f9e6a' : '#3d8a5d', i * 2.39996, 0.012, 0.24, 0.12 + (i % 4) * 0.12, 0.32 + (i % 3) * 0.05, 0.05, { curl: 0.9, fold: 0.7, shape: 'lance', tip: '#6fb585', seg: 5 }));
    return out;
  },
  basilic: (s) => {
    const L = '#3f9a3a', out: Part[] = [put(tube(stemPts(0.26, 0.01, 0, 4), 0.01, 0.005, '#6a9a3a', undefined, 4), new Matrix4())];
    for (let i = 0; i < 6; i++) {
      const t = 0.2 + i * 0.13, y = 0.26 * t * 3.2;
      for (let k = 0; k < 2; k++) out.push(leafAt(shade(L, (i % 2) * 0.02), i * 1.1 + k * PI, 0.01, Math.min(0.24, y), 1.0 - i * 0.05, 0.12 - i * 0.006, 0.085, { curl: 0.7, fold: 0.45, ruffle: 0.2, shape: 'ovate', tip: '#58b04c', seg: 3 }));
    }
    out.push(...flower('#f4f0ff', 0.016, 5, 0, 0.29, 0, -0.1));
    void s; return out;
  },
  'pomme-de-terre': (s) => {
    const L = leafOf(s), out: Part[] = [];
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05, st = stemPts(0.3 + (i % 3) * 0.08, Math.cos(a) * 0.12, -Math.sin(a) * 0.12, 4);
      out.push(put(tube(st, 0.012, 0.006, '#5f8a3a', '#7fa84a', 5), new Matrix4()));
      for (let k = 0; k < 3; k++) { const p = along(st, 0.4 + k * 0.28); out.push(...xf(pinnate(L, 0.2, 2, 0.075, { curl: 0.8, lw: 0.65 }), T(p[0], p[1], p[2]).multiply(M(a + k * 2.2, 0, 0, 0.9)))); }
    }
    out.push(...flower('#f4f0ff', 0.03, 5, 0.04, 0.48, 0.02, 0.3, '#e8c13a'), ...flower('#e9d9f5', 0.028, 5, -0.07, 0.42, -0.04, 0.2, '#e8c13a'));
    return out;
  },
  chou: (s) => {
    const L = '#5f9f78', out: Part[] = [put(ball(0.14, '#7fb98a', '#a4d3ae', 0.95), T(0, 0.17, 0), 0.1)];
    for (let i = 0; i < 6; i++) out.push(leafAt('#5b9c6b', i * 1.05 + jit(0.1), 0.05, 0.1 + (i % 2) * 0.05, 0.55 + (i % 2) * 0.2, 0.2, 0.2, { curl: 1.5, fold: 0.5, shape: 'round', tip: '#8cc79a', seg: 4 }));
    out.push(...rosette(9, L, 0.26, 0.26, { r0: 0.04, y0: 0.04, ta: 1.45, tb: 1.0, se: 0.8, curl: 0.5, ruffle: 0.35, fold: 0.5, shape: 'round', tip: '#86bf92' }));
    void s; return out;
  },
  oignon: (s) => {
    const out: Part[] = [put(ball(0.045, '#c98e45', '#e8b86a', 0.8), T(0, 0.036, 0), 0.4)];
    for (let i = 0; i < 7; i++) out.push(leafAt(i % 2 ? '#4f9e3f' : '#62b04d', i * 2.39996, 0.012, 0.06, 0.1 + (i % 4) * 0.08, 0.34 - (i % 3) * 0.05, 0.022, { curl: 0.6 + (i % 3) * 0.2, fold: 0.9, shape: 'lance', seg: 5 }));
    void s; return out;
  },
  concombre: (s) => {
    const h = s.heightM, L = leafOf(s), st = stemPts(h * 0.95, 0.03, 0.02, 6), out: Part[] = [put(tube(st, 0.012, 0.005, '#6f9a45', '#8fb85a', 5), new Matrix4()), stake(h * 1.02, 0.1, 0), stake(h * 1.02, -0.1, 0)];
    for (let i = 0; i < 7; i++) {
      const p = along(st, 0.12 + 0.14 * i), a = i * 2.2;
      out.push(put(tube([[p[0], p[1], p[2]], [p[0] + Math.cos(a) * 0.05, p[1] + 0.03, p[2] - Math.sin(a) * 0.05], [p[0] + Math.cos(a) * 0.1, p[1] + 0.01, p[2] - Math.sin(a) * 0.1]], 0.005, 0.004, '#6f9a45', undefined, 3), new Matrix4()));
      out.push(leafAt(shade(L, (i % 2) * 0.02), a, 0.1, p[1] + 0.01, 1.2, 0.16, 0.17, { curl: 0.6, fold: 0.4, ruffle: 0.25, shape: 'round', tip: shade(L, 0.07), seg: 4 }));
      if (i % 2 === 0) { const x = Math.cos(a) * 0.07, z = -Math.sin(a) * 0.07; out.push(put(ball(0.026, '#2f7a34', '#6aa04e', 4.2), T(x, p[1] - 0.12, z), 0.6)); }
    }
    out.push(...flower('#f4c21a', 0.03, 5, 0.03, h * 0.78, 0.07, 0.4, '#d99a0e'));
    return out;
  },
  poivron: (s) => {
    const h = s.heightM, L = leafOf(s), st = stemPts(h * 0.85, 0.02, 0.01, 5), out: Part[] = [put(tube(st, 0.013, 0.007, '#5f8f3a', '#82ac4a', 5), new Matrix4())];
    for (let i = 0; i < 9; i++) { const p = along(st, 0.25 + 0.08 * i), a = i * 2.39996; out.push(leafAt(shade(L, (i % 2) * 0.02), a, p[0] + 0.01, p[1], 0.9 + (i % 3) * 0.1, 0.1, 0.06, { curl: 0.6, fold: 0.35, shape: 'ovate', tip: shade(L, 0.07), seg: 3 })); }
    for (let i = 0; i < 4; i++) {
      const a = 0.7 + i * 1.6, p = along(st, 0.45 + 0.1 * i), x = p[0] + Math.cos(a) * 0.08, z = p[2] - Math.sin(a) * 0.08, y = p[1] - 0.04;
      out.push(put(tube([p, [x, p[1] + 0.02, z], [x, y + 0.065, z]], 0.004, 0.004, '#6f8a3e', undefined, 3), new Matrix4()), fruit(0.05, i < 2 ? s.color : '#5c9a3e', x, y, z, 1.25, 1, 1), ...calyx(0.03, '#4a8a36', x, y + 0.058, z));
    }
    return out;
  },
  haricot: (s) => {
    const h = s.heightM, L = leafOf(s), out: Part[] = [];
    if (h > 0.9) { out.push(stake(h, 0.08, 0), stake(h, -0.08, 0)); }
    const n = h > 0.9 ? 8 : 5;
    for (let i = 0; i < n; i++) {
      const y = 0.1 + (i / (n - 1)) * (h - 0.22), a = i * 2.2, x = Math.cos(a) * 0.06, z = Math.sin(a) * 0.05;
      out.push(put(tube([[0, y - 0.05, 0], [x * 0.5, y, z * 0.5], [x, y + 0.01, z]], 0.005, 0.004, '#6f9a45', undefined, 3), new Matrix4()));
      for (const dy of [0, 1, -1]) out.push(put(blade(0.1, 0.085, shade(L, (i % 2) * 0.02), { curl: 0.5, fold: 0.4, shape: 'ovate', tip: shade(L, 0.07), seg: 3 }), T(x, y + 0.01, z).multiply(new Matrix4().makeRotationY(a + dy * 0.9)).multiply(new Matrix4().makeRotationZ(-1.0 + dy * 0.0))));
      if (i % 2) out.push(put(tube([[x, y - 0.02, z], [x + 0.01, y - 0.09, z + 0.01], [x + 0.02, y - 0.17, z + 0.01]], 0.007, 0.003, '#7fbf4a', '#6aa83a', 4), new Matrix4()));
    }
    if (h <= 0.9) out.push(put(tube(stemPts(0.25, 0.02, 0, 4), 0.01, 0.006, '#6f9a45', undefined, 4), new Matrix4()));
    return out;
  },
  framboisier: (s) => {
    const h = s.heightM, L = leafOf(s), out: Part[] = [];
    for (let i = 0; i < 5; i++) {
      const a = i * 1.25 + 0.3, bx = Math.cos(a) * 0.2, bz = -Math.sin(a) * 0.2, st = stemPts(h * (0.85 + (i % 2) * 0.12), bx, bz, 5);
      out.push(put(tube(st, 0.012, 0.005, '#7a5a3a', '#9a7a4a', 4), new Matrix4()));
      for (let k = 0; k < 5; k++) { const p = along(st, 0.25 + k * 0.15); out.push(...xf(pinnate(L, 0.26, 2, 0.13, { curl: 0.9, lw: 0.7 }), T(p[0], p[1], p[2]).multiply(M(a + k * 2.3, 0, 0, 0.9)))); }
      const p = along(st, 0.6);
      for (let j = 0; j < 5; j++) out.push(put(ball(0.014, '#b3124f', '#e0406e'), T(p[0] + Math.cos(a) * 0.05 + jit(0.014), p[1] - 0.02 - j * 0.012, p[2] - Math.sin(a) * 0.05 + jit(0.014)), 0.8));
    }
    return out;
  },
  pommier: (s) => fruitTree(s, { fruitSize: 0.045 }),
  poirier: (s) => fruitTree(s, { shape: 'drop', fruitSize: 0.04 }),
  cerisier: (s) => fruitTree(s, { fruitSize: 0.022 }),
  prunier: (s) => fruitTree(s, { shape: 'oval', fruitSize: 0.03 }),
  pecher: (s) => fruitTree(s, { fruitSize: 0.042 }),
  figuier: (s) => fruitTree(s, { lobed: true, shape: 'drop', fruitSize: 0.04 }),
  mais: (s) => {
    const h = s.heightM, st = stemPts(h * 0.96, 0.03, 0.02, 7), out: Part[] = [put(tube(st, 0.026, 0.012, '#7aa04a', '#9cc060', 6), new Matrix4())];
    for (let i = 0; i < 12; i++) {
      const t = 0.08 + 0.07 * i, p = along(st, t), len = 0.78 - i * 0.03;
      out.push(...xf([leafAt(i % 2 ? '#5aa23f' : '#4f9238', 0, 0.012, 0, 0.3, len, 0.12, { curl: 1.3, fold: 0.45, ruffle: 0.3, shape: 'lance', tip: '#74b955', seg: 6, wide: true })], T(p[0], p[1], p[2]).multiply(M(i * 2.39996, 0, 0, 0))));
    }
    for (const [t, a] of [[0.52, 0.5], [0.4, 3.4]] as Array<[number, number]>) {
      const p = along(st, t), x = p[0] + Math.cos(a) * 0.05, z = p[2] - Math.sin(a) * 0.05;
      out.push(put(ball(0.034, '#8fb458', '#c6d78f', 3.2), T(x, p[1] + 0.02, z).multiply(new Matrix4().makeRotationZ(-Math.cos(a) * 0.35)), 0.2));
      out.push(put(blade(0.07, 0.014, '#d9c87a', { curl: 0.6, fold: 0.1, shape: 'lance', seg: 2 }), T(x, p[1] + 0.13, z)));
    }
    const top = st[st.length - 1];
    for (let i = 0; i < 7; i++) out.push(put(tube([[top[0], top[1] - 0.04, top[2]], [top[0] + Math.cos(i) * 0.04, top[1] + 0.08, top[2] + Math.sin(i) * 0.04], [top[0] + Math.cos(i) * 0.09, top[1] + 0.2, top[2] + Math.sin(i) * 0.09]], 0.006, 0.002, '#d8c878', undefined, 3), new Matrix4()));
    return out;
  },
  tournesol: (s) => {
    const h = s.heightM, st = stemPts(h, 0, 0.1, 7), out: Part[] = [put(tube(st, 0.024, 0.016, '#5f8f3a', '#7fb050', 6), new Matrix4())];
    for (let i = 0; i < 10; i++) {
      const t = 0.1 + i * 0.075, p = along(st, t), a = i * 2.39996, sz = lerp(0.42, 0.2, i / 9);
      out.push(put(tube([[p[0], p[1], p[2]], [p[0] + Math.cos(a) * 0.06, p[1] + 0.04, p[2] - Math.sin(a) * 0.06], [p[0] + Math.cos(a) * 0.12, p[1] + 0.03, p[2] - Math.sin(a) * 0.12]], 0.007, 0.005, '#5f8f3a', undefined, 4), new Matrix4()));
      out.push(leafAt(i % 2 ? '#4f8f3a' : '#448032', a, 0.12, p[1] + 0.03, 1.0, sz, sz * 0.85, { curl: 0.6, fold: 0.2, ruffle: 0.12, shape: 'round', tip: '#62a548', seg: 5, wide: true }));
    }
    const top = along(st, 1), head: Part[] = [];
    for (let i = 0; i < 26; i++) head.push(put(blade(0.12, 0.05, s.color, { curl: 0.25, fold: 0.1, shape: 'lance', seg: 3, tip: shade(s.color, 0.05) }), M((i / 26) * PI * 2, 0.07, i % 2 ? 0.004 : 0, 1.5 - (i % 2) * 0.1)));
    head.push(put(ball(0.095, '#3d2812', '#5a3a1a', 0.3), T(0, 0.01, 0), 0.1), put(ball(0.05, '#6b4a22', '#8a6430', 0.25), T(0, 0.025, 0)));
    for (let i = 0; i < 8; i++) head.push(put(blade(0.07, 0.04, '#5f8f3a', { curl: 0.3, shape: 'lance', seg: 2 }), M((i / 8) * PI * 2, 0.04, -0.015, 1.9)));
    out.push(...xf(head, T(top[0], top[1] + 0.02, top[2]).multiply(new Matrix4().makeRotationX(PI / 2 - 0.2))));
    return out;
  },
  generic: (s) => [put(tube(stemPts(0.18, 0.01, 0, 3), 0.01, 0.005, '#6a9a3a', undefined, 4), new Matrix4()), ...rosette(8, leafOf(s), 0.1, 0.06, { ta: 1.0, tb: 0.3, se: 0.6, r0: 0.01, y0: 0.1 })],
};

// ------------------------------------------------------------------ archétypes pilotés par la fiche (couleur, hauteur, espacement)
const ARCH: Record<string, SpecFn> = {
  a_leaf: (s) => {
    const r = rad(s, 0.35), h = s.heightM, L = leafOf(s), tall = h > 0.45, upright = h > 0.22;
    return [
      ...(tall ? [put(tube(stemPts(h * 0.6, 0, 0, 3), 0.02, 0.012, '#8aa070', undefined, 5), new Matrix4())] : []),
      ...rosette(14, L, Math.max(r * 1.1 + h * 0.4, upright ? h * 1.15 : 0), r * 0.8, { y0: tall ? h * 0.3 : 0.015, ta: tall ? 0.9 : upright ? 0.75 : 1.2, tb: tall ? 0.3 : upright ? 0.1 : 0.2, se: 0.5, curl: 0.9, ruffle: 0.5, shape: 'round', tip: shade(L, 0.09) }),
    ];
  },
  a_head: (s) => {
    const r = rad(s, 0.3), h = s.heightM, L = leafOf(s), tall = h > 0.55, out: Part[] = [];
    if (tall) {
      const st = stemPts(h * 0.85, 0.02, 0, 5); out.push(put(tube(st, 0.028, 0.016, '#8aa070', '#7a9a60', 6), new Matrix4()));
      for (let i = 0; i < 12; i++) { const t = 0.3 + 0.07 * i, p = along(st, Math.min(1, t)); out.push(leafAt(shade(L, (i % 2) * 0.03), i * 2.39996, p[0], p[1], 1.1 + (i % 3) * 0.15, 0.3, 0.2, { curl: 0.9, fold: 0.5, ruffle: 0.5, shape: 'round', tip: shade(L, 0.08), seg: 5 })); }
      for (let i = 0; i < 7; i++) out.push(fruit(0.035, s.color, Math.cos(i * 2) * 0.05, h * (0.3 + i * 0.09), Math.sin(i * 2) * 0.05));
      return out;
    }
    const bloom = /fleur|brocoli|romanesco/i.test(s.name);
    out.push(put(bloom ? bumpy(r * 0.62, shade(s.color, -0.05), s.color, 0.12, 0.8) : ball(r * 0.62, shade(s.color, -0.05), shade(s.color, 0.06), 0.88), T(0, r * 0.6, 0), 0.1));
    for (let i = 0; i < 6; i++) out.push(leafAt(shade(L, (i % 2) * 0.04), i * 1.05 + jit(0.1), r * 0.15, r * 0.3 + (i % 2) * 0.04, bloom ? 0.5 + (i % 2) * 0.2 : 0.4 + (i % 2) * 0.2, r * 0.9, r * 0.8, { curl: bloom ? 0.9 : 1.6, fold: 0.5, ruffle: 0.3, shape: 'round', tip: shade(L, 0.08), seg: 4 }));
    out.push(...rosette(9, L, r * 1.2, r * 1.15, { r0: r * 0.15, y0: r * 0.12, ta: 1.45, tb: 1.0, se: 0.8, curl: 0.5, ruffle: 0.35, fold: 0.5, shape: 'round', tip: shade(L, 0.09) }));
    return out;
  },
  a_root: (s) => {
    const h = s.heightM, L = leafOf(s), rr = Math.max(0.03, Math.min(0.09, s.spacingCm / 220)), out: Part[] = [put(ball(rr, shade(s.color, -0.05), s.color, 0.75), T(0, rr * 0.35, 0), 0.25)];
    const beet = /betterave|radis|navet|blette/i.test(s.name);
    for (let i = 0; i < 7; i++) {
      if (beet) out.push(leafAt(shade(L, (i % 2) * 0.03), i * 2.39996, 0.01, rr * 0.7, 0.3 + (i % 4) * 0.2, h * 0.9, h * 0.38, { curl: 0.7, fold: 0.45, ruffle: 0.25, shape: 'ovate', tip: shade(L, 0.08), seg: 5 }));
      else out.push(...xf(pinnate(L, h * 0.85, 4, h * 0.2, { curl: 0.55, lw: 0.3, shape: 'lance' }), M(i * 2.39996, 0.01, rr * 0.7, 0.25 + (i % 3) * 0.2)));
    }
    return out;
  },
  a_allium: (s) => {
    const h = s.heightM, L = leafOf(s), out: Part[] = [put(ball(0.04, shade(s.color, -0.04), shade(s.color, 0.08), 0.85), T(0, 0.032, 0), 0.4)];
    for (let i = 0; i < 9; i++) out.push(leafAt(i % 2 ? L : shade(L, 0.05), i * 2.39996, 0.012, 0.05, 0.08 + (i % 4) * 0.09, h * (0.95 - (i % 3) * 0.12), 0.024, { curl: 0.6 + (i % 3) * 0.25, fold: 0.9, shape: 'lance', seg: 5 }));
    return out;
  },
  a_bush: (s) => {
    const h = s.heightM, L = leafOf(s), r = rad(s, 0.3), st = stemPts(h * 0.85, 0.03, 0.01, 5), out: Part[] = [put(tube(st, 0.02, 0.01, '#5f7f3a', '#84a64a', 5), new Matrix4())];
    for (let i = 0; i < 12; i++) {
      const p = along(st, 0.2 + 0.06 * i), a = i * 2.39996, sz = r * (0.75 - 0.025 * i);
      out.push(put(tube([[p[0], p[1], p[2]], [p[0] + Math.cos(a) * 0.05, p[1] + 0.03, p[2] - Math.sin(a) * 0.05]], 0.006, 0.004, '#6f9a45', undefined, 3), new Matrix4()));
      out.push(leafAt(shade(L, (i % 2) * 0.025), a, p[0] + Math.cos(a) * 0.05, p[1] + 0.03, 1.0 + (i % 3) * 0.12, sz * 1.1, sz * 0.7, { curl: 0.6, fold: 0.35, ruffle: 0.15, shape: 'ovate', tip: shade(L, 0.08), seg: 4 }));
    }
    for (let i = 0; i < 5; i++) { const a = i * 1.7 + 0.4, p = along(st, 0.4 + 0.09 * i), x = p[0] + Math.cos(a) * 0.06, z = p[2] - Math.sin(a) * 0.06; out.push(put(tube([p, [x, p[1] + 0.01, z], [x, p[1] - 0.04, z]], 0.004, 0.004, '#6f8a3e', undefined, 3), new Matrix4()), fruit(0.04, s.color, x, p[1] - 0.09, z, 1.7, 1, 1), ...calyx(0.03, '#5a8a3a', x, p[1] - 0.045, z)); }
    return out;
  },
  a_stake: (s) => {
    const h = s.heightM, L = leafOf(s), out: Part[] = [stake(h, 0.1, 0), stake(h, -0.1, 0)], n = Math.max(7, Math.round(h * 10));
    out.push(put(tube(stemPts(h * 0.95, 0.01, 0, 8), 0.008, 0.004, '#6f9a45', undefined, 4), new Matrix4()));
    for (let i = 0; i < n; i++) {
      const y = 0.08 + (i / (n - 1)) * (h - 0.16), a = i * 2.2, x = Math.cos(a) * 0.12, z = Math.sin(a) * 0.08;
      out.push(put(tube([[0, y - 0.02, 0], [x * 0.5, y + 0.02, z * 0.5], [x, y + 0.03, z]], 0.004, 0.003, '#6f9a45', undefined, 3), new Matrix4()));
      for (const d of [0, 1, -1]) out.push(put(blade(0.15, 0.12, shade(L, (i % 2) * 0.02), { curl: 0.5, fold: 0.3, shape: 'ovate', tip: shade(L, 0.07), seg: 3 }), T(x, y + 0.03, z).multiply(new Matrix4().makeRotationY(a + d * 0.9)).multiply(new Matrix4().makeRotationZ(-1.1))));
      if (i % 2) out.push(put(tube([[x, y - 0.02, z], [x + 0.01, y - 0.09, z], [x + 0.025, y - 0.2, z + 0.01]], 0.007, 0.003, s.color, undefined, 4), new Matrix4()));
    }
    return out;
  },
  a_cucurbit: (s) => {
    const r = rad(s, 0.5) * 0.6, L = leafOf(s), fr = Math.max(0.06, Math.min(0.18, s.spacingCm / 800)), out: Part[] = [];
    for (let i = 0; i < 7; i++) {
      const a = i * 2.39996, d = r * (0.6 + (i % 3) * 0.35), y = 0.2 + (i % 3) * 0.05, sz = 0.3 + (i % 2) * 0.05;
      out.push(put(tube([[0, 0.03, 0], [Math.cos(a) * d * 0.5, y * 0.9, -Math.sin(a) * d * 0.5], [Math.cos(a) * d, y, -Math.sin(a) * d]], 0.012, 0.008, '#6c9a47', undefined, 4), new Matrix4()));
      out.push(leafAt(shade(L, (i % 2) * 0.03), a, d, y, 1.3, sz, sz * 1.15, { curl: 0.3, fold: 0.14, ruffle: 0.12, shape: 'round', tip: shade(L, 0.08), seg: 6, wide: true }));
    }
    for (let i = 0; i < 2; i++) out.push(put(ball(fr, shade(s.color, -0.05), shade(s.color, 0.08), 0.85), T(Math.cos(i * 3 + 0.6) * (r * 1.1), fr * 0.7, Math.sin(i * 3 + 0.6) * (r * 1.1)), 0.35));
    out.push(...flower('#f4c21a', 0.04, 5, -0.05, 0.28, 0.1, 0.4, '#d99a0e'));
    return out;
  },
  a_herb: (s) => herbTuft(s, s.heightM, rad(s, 0.35), leafOf(s), s.group === 'Fleurs utiles'),
  a_stalk: (s) => {
    const h = s.heightM, L = leafOf(s), st = stemPts(h * 0.86, 0.03, 0.02, 5), out: Part[] = [put(tube(st, 0.024, 0.014, shade(L, -0.04), L, 6), new Matrix4())];
    for (let i = 0; i < 12; i++) { const p = along(st, 0.08 + 0.075 * i); out.push(leafAt(shade(L, (i % 2) * 0.03), i * 2.39996, p[0], p[1], 0.7 + (i % 3) * 0.2, h * 0.42, h * 0.22, { curl: 0.9, fold: 0.3, ruffle: 0.25, shape: 'ovate', tip: shade(L, 0.08), seg: 6, wide: true })); }
    out.push(put(bumpy(Math.max(0.045, h * 0.065), shade(s.color, -0.06), s.color, 0.1, 1.05), T(st[st.length - 1][0], h * 0.92, st[st.length - 1][2]), 0.2));
    return out;
  },
  a_cane: (s) => {
    const h = s.heightM, L = leafOf(s), r = rad(s, 0.4), out: Part[] = [];
    for (let i = 0; i < 5; i++) {
      const a = i * 1.25 + 0.3, st = stemPts(h * 0.9, Math.cos(a) * r * 0.55, -Math.sin(a) * r * 0.55, 5);
      out.push(put(tube(st, 0.012, 0.004, '#7a5a3a', '#9a7a4a', 4), new Matrix4()));
      for (let k = 0; k < 7; k++) { const p = along(st, 0.22 + k * 0.11); out.push(leafAt(shade(L, (k % 2) * 0.03), a + k * 2.2, p[0], p[1], 1.0 + (k % 3) * 0.12, 0.2, 0.14, { curl: 0.7, fold: 0.35, ruffle: 0.15, shape: 'ovate', tip: shade(L, 0.07), seg: 3 })); }
      const p = along(st, 0.55);
      for (let j = 0; j < 5; j++) out.push(put(ball(0.017, shade(s.color, -0.05), shade(s.color, 0.08)), T(p[0] + Math.cos(a) * 0.05 + jit(0.014), p[1] - 0.03 - j * 0.01, p[2] - Math.sin(a) * 0.05 + jit(0.014)), 0.85));
    }
    return out;
  },
  a_tree: (s) => fruitTree(s, { fruitSize: 0.04 }),
  a_vine: (s) => {
    const h = s.heightM, L = leafOf(s), w = Math.min(1.2, Math.max(0.5, s.spacingCm / 200)), out: Part[] = [];
    out.push(put(tube(stemPts(h * 0.7, 0.04, 0.02, 6), 0.035, 0.022, '#5a3f28', '#6a4a2a', 7), new Matrix4()));
    out.push(cyl(0.02, 0.022, h, '#9a7a4a', undefined, 0, h / 2, -0.2, 5), cyl(0.02, 0.022, h, '#9a7a4a', undefined, 0, h / 2, 0.2, 5), cyl(0.004, 0.004, w * 2, '#8a8a8a', undefined, 0, h * 0.9, 0, 4, new Matrix4().makeRotationZ(PI / 2)));
    out.push(put(tube([[-w, h * 0.9, 0], [0, h * 0.9, 0.0], [w, h * 0.9, 0]], 0.012, 0.012, '#6a4a2a', undefined, 5), new Matrix4()));
    for (let i = 0; i < 30; i++) {
      const cx = ((i % 15) - 7) * w * 0.14, y = h * (0.6 + 0.3 * ((i * 11) % 7) / 6), z = (i < 15 ? 1 : -1) * (0.06 + rnd() * 0.12), x = cx + jit(0.05);
      out.push(put(tube([[cx, h * 0.9, 0], [cx + (x - cx) * 0.5, (h * 0.9 + y) / 2, z * 0.5], [x, y, z]], 0.006, 0.004, '#7a9a4a', undefined, 3), new Matrix4()));
      out.push(put(blade(0.26, 0.28, shade(L, (i % 2) * 0.03), { curl: 0.35, fold: 0.2, ruffle: 0.2, shape: 'round', tip: shade(L, 0.08), seg: 4, wide: true }), T(x, y, z).multiply(M(i * 1.9, 0, 0, 1.25 + jit(0.25)))));
    }
    for (let i = 0; i < 3; i++) { const x = (i - 1) * w * 0.4; for (let r = 0; r < 4; r++) for (let c = 0; c < 4 - r; c++) out.push(put(ball(0.02, shade(s.color, -0.05), shade(s.color, 0.1), 1), T(x + (c - (3 - r) / 2) * 0.034, h * 0.66 - r * 0.032, 0.09 + (c % 2) * 0.012), 0.85)); }
    return out;
  },
};

/** Aromatiques et fleurs utiles : touffe de tiges garnies de petites feuilles, fleurs au sommet. */
function herbTuft(s: PlantSpec, h: number, r: number, L: string, fl: boolean): Part[] {
  const out: Part[] = [];
  for (let i = 0; i < 9; i++) {
    const a = i * 2.39996, st = stemPts(h * (0.55 + (i % 3) * 0.17), Math.cos(a) * r * 0.45, -Math.sin(a) * r * 0.45, 4);
    out.push(put(tube(st, 0.006, 0.003, '#6a8a3a', '#8aae52', 4), new Matrix4()));
    for (let k = 0; k < 6; k++) {
      const p = along(st, 0.2 + 0.13 * k), len = Math.max(0.045, h * 0.24), wid = Math.max(0.03, h * 0.12);
      for (const sg of [0, 1]) out.push(put(blade(len, wid, shade(L, (k % 2) * 0.03), { curl: 0.5, fold: 0.4, shape: 'ovate', seg: 3 }), T(p[0], p[1], p[2]).multiply(M(a + sg * PI + k, 0, 0, 0.9))));
    }
    if (i < (fl ? 7 : 3)) { const top = st[st.length - 1]; out.push(...flower(s.color, fl ? 0.04 : 0.016, fl ? 8 : 5, top[0], top[1] + 0.01, top[2], 0.1)); }
  }
  return out;
}

// ------------------------------------------------------------------ cache et fusion
/** Couleur moyenne d'une pièce (sRGB hex) : sert à l'export .usdz, qui n'a pas de couleurs de sommet. */
export function partColor(p: Part): string {
  const c = p.geo.attributes.color;
  if (!c) return p.color || '#58a04a';
  let r = 0, g = 0, b = 0; const n = c.count;
  for (let i = 0; i < n; i++) { r += c.getX(i); g += c.getY(i); b += c.getZ(i); }
  const col = new Color().setRGB(r / n, g / n, b / n);
  return '#' + col.getHexString();
}
const partCache = new Map<string, Part[]>();
export function getPlantParts(spec: PlantSpec): Part[] {
  const key = spec.id, mk = spec.model ?? spec.id;
  let p = partCache.get(key);
  if (!p) { seedRng(key); p = (BUILDERS[mk] ?? ARCH[mk] ?? BUILDERS.generic)(spec); partCache.set(key, p); }
  return p;
}
const geoCache = new Map<string, BufferGeometry>();
function finish(part: Part): BufferGeometry {
  const g = bake(part.geo);
  if (!g.attributes.color) withColor(g, theme(part.color || '#58a04a'));
  const n = g.attributes.position.count, gl = new Float32Array(n).fill(part.gloss ?? 0);
  g.setAttribute('aGloss', new (g.attributes.position.constructor as any)(gl, 1));
  return g;
}
/** Géométrie unique fusionnée avec couleurs par sommet (1 InstancedMesh par espèce). */
export function getPlantGeometry(spec: PlantSpec): BufferGeometry {
  let g = geoCache.get(spec.id);
  if (!g) {
    g = mergeGeometries(getPlantParts(spec).map(finish), false)!;
    g.computeBoundingSphere();
    geoCache.set(spec.id, g);
  }
  return g;
}
export { mix };
