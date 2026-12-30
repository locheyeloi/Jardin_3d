import { BoxGeometry, BufferGeometry, Euler, Float32BufferAttribute, Matrix4, Quaternion, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const noRaycast = () => null;

/** Clone + applique une matrice + normalise les attributs (non indexé, sans uv) pour pouvoir fusionner. */
export function bake(geo: BufferGeometry, m?: Matrix4): BufferGeometry {
  let g = geo.clone();
  if (m) g.applyMatrix4(m);
  if (g.index) g = g.toNonIndexed();
  g.deleteAttribute('uv');
  if (!g.attributes.normal) g.computeVertexNormals();
  return g;
}
export function mergeAll(geos: BufferGeometry[]): BufferGeometry {
  const baked = geos.map((g) => bake(g));
  return mergeGeometries(baked, false) ?? new BufferGeometry();
}
export function composeM(pos: [number, number, number] = [0, 0, 0], rot: [number, number, number] = [0, 0, 0], sc: [number, number, number] = [1, 1, 1]) {
  return new Matrix4().compose(new Vector3(...pos), new Quaternion().setFromEuler(new Euler(...rot)), new Vector3(...sc));
}
/** Boîte dimensionnée en mètres, positionnée/rotée -> géométrie « cuite ». Les épaisseurs ne sont jamais étirées. */
export function box(w: number, h: number, d: number, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0): BufferGeometry {
  return bake(new BoxGeometry(w, h, d), composeM([x, y, z], [rx, ry, rz]));
}
export function withColor(geo: BufferGeometry, hex: string): BufferGeometry {
  const c = hexToRgb(hex), n = geo.attributes.position.count, arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = c[0]; arr[i * 3 + 1] = c[1]; arr[i * 3 + 2] = c[2]; }
  geo.setAttribute('color', new Float32BufferAttribute(arr, 3));
  return geo;
}
export function hexToRgb(hex: string): [number, number, number] {
  const v = parseInt(hex.slice(1), 16);
  const srgb = [(v >> 16) & 255, (v >> 8) & 255, v & 255].map((x) => x / 255);
  // sRGB -> linéaire (les couleurs de sommets sont interprétées en linéaire par Three)
  return srgb.map((c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4))) as [number, number, number];
}

/** UV par projection « boîte » (en mètres) : permet de texturer les pièces de bois fusionnées, dont les UV ont été retirés. */
export function boxUV(geo: BufferGeometry, scale = 1.7): BufferGeometry {
  const p = geo.attributes.position, n = geo.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    let u: number, v: number;
    if (ay >= ax && ay >= az) { u = p.getX(i); v = p.getZ(i); } else if (ax >= az) { u = p.getZ(i); v = p.getY(i); } else { u = p.getX(i); v = p.getY(i); }
    uv[i * 2] = u * scale; uv[i * 2 + 1] = v * scale;
  }
  geo.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  return geo;
}
