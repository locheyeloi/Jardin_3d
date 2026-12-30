import { sunAt, dayLength, doyOf } from './solar';
import type { Plant, Structure } from '../types';
import { getSpec } from '../config/catalog';

/** Transmission lumineuse des couvertures : polyéthylène simple 85-87 %, verre simple 88-94 % (Univ. Arkansas). */
export const COVER_TAU: Record<string, number> = { tunnel: 0.86, glasshouse: 0.91, coldframe: 0.88, bed: 0 };
interface Cyl { x: number; z: number; r: number; h: number; id: string }
const D = Math.PI / 180;

/** Heures de soleil direct (heure solaire) à `date` pour chaque point, par lancer de rayons vers le soleil :
 *  - les abris couverts atténuent le rayon d'un facteur τ (ils laissent passer la lumière) ;
 *  - un plant ne fait de l'ombre que s'il est nettement plus haut que le point visé (≥ 0,2 m).
 *  Retourne la moyenne et le minimum sur les points. */
export function sunHours(lat: number, date: string, points: Array<{ x: number; z: number; y: number; id?: string }>, structures: Structure[], plants: Plant[], growth: (p: Plant) => number): { mean: number; min: number } {
  if (!points.length) return { mean: 0, min: 0 };
  const doy = doyOf(date), dl = dayLength(lat, doy), step = 0.5;
  const cyls: Cyl[] = plants.map((p) => { const s = getSpec(p.type), g = Math.max(0.15, growth(p)); return { id: p.id, x: p.x, z: p.z, r: Math.min(1.2, (s.spacingCm / 200) * (0.4 + 0.6 * g)), h: s.heightM * (0.2 + 0.8 * g) }; });
  const boxes = structures.map((s) => ({ s, tau: COVER_TAU[s.type] ?? 0.9, h: s.type === 'tunnel' ? s.height * 0.8 : s.height, c: Math.cos(s.rotation * D), sn: Math.sin(s.rotation * D) }));
  const sums = points.map(() => 0);
  for (let t = Math.ceil(dl.rise / step) * step; t <= dl.set; t += step) {
    const { elev, az } = sunAt(lat, doy, t); if (elev <= 0.02) continue;
    const ce = Math.cos(elev), dx = ce * Math.sin(az), dy = Math.sin(elev), dz = -ce * Math.cos(az);   // x = est, z = sud
    points.forEach((P, k) => {
      let f = 1;
      for (const b of boxes) {                                                   // pochoir : boîte orientée (repère local de la structure)
        const ox = P.x - b.s.x, oz = P.z - b.s.z;
        const lx = ox * b.c - oz * b.sn, lz = ox * b.sn + oz * b.c, ldx = dx * b.c - dz * b.sn, ldz = dx * b.sn + dz * b.c;
        if (b.tau === 0 && Math.abs(lx) < b.s.width / 2 && Math.abs(lz) < b.s.length / 2) continue;   // plant dans sa planche : pas d'ombre de la bordure
        let t0 = 0, t1 = Infinity;
        const slab = (o: number, d: number, lo: number, hi: number) => { if (Math.abs(d) < 1e-9) { if (o < lo || o > hi) t1 = -1; return; } let a = (lo - o) / d, c = (hi - o) / d; if (a > c) [a, c] = [c, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, c); };
        slab(lx, ldx, -b.s.width / 2, b.s.width / 2); slab(lz, ldz, -b.s.length / 2, b.s.length / 2); slab(P.y, dy, 0, b.h);
        if (t1 >= t0 && t1 > 1e-6) f *= b.tau;
        if (f === 0) break;
      }
      if (f > 0) for (const c of cyls) {                                         // plants plus hauts : cylindres opaques
        if (c.id === P.id || c.h < P.y + 0.2) continue;
        const ox = P.x - c.x, oz = P.z - c.z, a = dx * dx + dz * dz; if (a < 1e-9) continue;
        const b2 = 2 * (ox * dx + oz * dz), cc = ox * ox + oz * oz - c.r * c.r, disc = b2 * b2 - 4 * a * cc; if (disc < 0) continue;
        const sq = Math.sqrt(disc), ta = (-b2 - sq) / (2 * a), tb = (-b2 + sq) / (2 * a); if (tb <= 0) continue;
        const ya = P.y + dy * Math.max(0, ta), yb = P.y + dy * tb; if (Math.min(ya, yb) <= c.h) { f = 0; break; }
      }
      sums[k] += f * step;
    });
  }
  return { mean: sums.reduce((a, b) => a + b, 0) / sums.length, min: Math.min(...sums) };
}
/** Classe d'ensoleillement (Univ. Saskatchewan / Iowa State) et besoin d'une culture. */
export const sunClass = (h: number) => (h >= 6 ? 'plein soleil' : h >= 4 ? 'soleil partiel' : h >= 2 ? 'mi-ombre' : 'ombre');
/** Heures minimales de soleil direct d'après les fiches d'extension : fruits-légumes et aromatiques ≥ 6 h, racines 4-6 h, feuilles 3-4 h. */
export function sunNeed(group: string | undefined, rule?: 'plein' | 'mi-ombre'): number {
  if (rule === 'mi-ombre' || group === 'Légumes-feuilles') return 3;
  if (group === 'Racines et tubercules' || group === 'Choux' || group === 'Légumineuses' || group === 'Ail, oignons et poireaux') return 4;
  return 6;
}
