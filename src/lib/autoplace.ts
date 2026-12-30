import type { Garden } from '../types';
import { getSpec } from '../config/catalog';
import { findParent, toWorld } from './geometry';

/** Positions libres pour `count` plants d'une espèce dans une zone ('ground' = pleine terre, sinon id de structure). */
export function autoPlace(g: Garden, type: string, zoneId: string, count: number): Array<[number, number]> {
  const sp = Math.max(0.1, getSpec(type).spacingCm / 100), out: Array<[number, number]> = [];
  const orchard = zoneId === 'verger';
  const taken = g.plants.filter((p) => (p.area === 'verger') === orchard).map((p) => [p.x, p.z, Math.max(0.1, getSpec(p.type).spacingCm / 100)] as const);
  const free = (x: number, z: number) => taken.every(([px, pz, ps]) => Math.hypot(px - x, pz - z) >= Math.min(sp, ps) * 0.8) && out.every(([ox, oz]) => Math.hypot(ox - x, oz - z) >= sp * 0.8);
  const margin = 0.2;
  if (orchard || zoneId === 'ground') {
    const { width, length } = orchard ? (g.verger ?? { width: 0, length: 0 }) : g.terrain;
    for (let z = margin; z <= length - margin && out.length < count; z += sp)
      for (let x = margin; x <= width - margin && out.length < count; x += sp)
        if ((orchard || !findParent(g.structures, x, z)) && free(x, z)) out.push([x, z]);
    return out;
  }
  const s = g.structures.find((q) => q.id === zoneId); if (!s) return out;
  const hw = s.width / 2 - margin, hl = s.length / 2 - margin;
  for (let lz = -hl; lz <= hl + 1e-6 && out.length < count; lz += sp)
    for (let lx = -hw; lx <= hw + 1e-6 && out.length < count; lx += sp) {
      const [x, z] = toWorld(s, lx, lz);
      if (free(x, z)) out.push([x, z]);
    }
  return out;
}
