import { SOILS } from './water';
import type { SoilType } from '../types';

/** Test de la poignée (USDA NRCS, Program Aid 1619) : l'état de la terre pressée dans la main donne la part de réserve utile restante. */
export const HAND_TEST: Array<{ id: string; label: string; hint: string; frac: number }> = [
  { id: 'sec', label: 'Sec, poudreux', hint: 'Se désagrège, ne tache pas les doigts', frac: 0.12 },
  { id: 'frais', label: 'Frais, friable', hint: 'Boule fragile qui s\'effrite', frac: 0.37 },
  { id: 'boule', label: 'Tient en boule', hint: 'Boule qui se tient, légèrement humide', frac: 0.62 },
  { id: 'humide', label: 'Humide, ruban', hint: 'Forme un ruban, tache les doigts', frac: 0.87 },
  { id: 'sature', label: 'Détrempé', hint: 'L\'eau perle quand on presse', frac: 1.05 },
];
/** Humidité volumique (%) correspondant à l'état ressenti, selon le sol de la zone. frac = part de la réserve utile (0 = flétrissement, 1 = capacité au champ). */
export function handToTheta(id: string, soil: SoilType | undefined): number {
  const h = HAND_TEST.find((x) => x.id === id) ?? HAND_TEST[2], s = SOILS[soil ?? 'limoneux'];
  return Math.round((s.wp + h.frac * (s.fc - s.wp)) * 1000) / 10;
}
