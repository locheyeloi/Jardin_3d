import type { Garden } from '../types';
import { getSpec } from '../config/catalog';
import { hashYaw, supportY } from './geometry';

export interface Placement { id: string; type: string; x: number; y: number; z: number; growth: number; r: number; yaw: number; crowded: boolean; parentId: string | null }

export const growthScale = (g: number) => 0.12 + 0.88 * Math.min(1, Math.max(0, g));

export function computePlacements(g: Garden, growth?: Record<string, { value: number }>): Placement[] {
  const sMap = new Map(g.structures.map((s) => [s.id, s]));
  const out: Placement[] = g.plants.map((p) => {
    const parent = p.parentId ? sMap.get(p.parentId) ?? null : null;
    return { id: p.id, type: p.type, x: p.x, y: supportY(parent), z: p.z, growth: growth?.[p.id]?.value ?? p.growth,
      r: getSpec(p.type).spacingCm / 200, yaw: hashYaw(p.id), crowded: false, parentId: parent ? parent.id : null };
  });
  // Détection de surcharge via grille spatiale (distance < 75 % de l'espacement conseillé)
  const cell = 1, grid = new Map<string, number[]>();
  out.forEach((p, i) => { const k = Math.floor(p.x / cell) + ',' + Math.floor(p.z / cell); (grid.get(k) ?? grid.set(k, []).get(k)!).push(i); });
  out.forEach((p, i) => {
    const cx = Math.floor(p.x / cell), cz = Math.floor(p.z / cell);
    for (let dx = -1; dx <= 1 && !p.crowded; dx++) for (let dz = -1; dz <= 1 && !p.crowded; dz++) {
      for (const j of grid.get(cx + dx + ',' + (cz + dz)) ?? []) {
        if (j === i) continue;
        const q = out[j];
        if (q.parentId !== p.parentId) continue;
        if (Math.hypot(p.x - q.x, p.z - q.z) < 0.75 * (p.r + q.r)) { p.crowded = true; break; }
      }
    }
  });
  return out;
}
