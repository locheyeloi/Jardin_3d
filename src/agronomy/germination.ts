/** Température minimale du sol pour la germination, en °C, pour les cultures semées en direct.
 *  Tables d'extension universitaire (valeurs en °F converties) : UF/IFAS NW District, Oregon State, Auburn ANR-1061, Alberta Agriculture.
 *  Seules les cultures documentées figurent ici : pour les autres, l'application ne donne pas de verdict plutôt que d'en inventer un.
 *  Quand deux tables divergent (aubergine, courges, melon : 60 ou 65 °F), on retient la valeur la plus prudente (la plus élevée). */
const F = (f: number) => Math.round(((f - 32) * 5) / 9 * 10) / 10;
export const GERM_MIN_C: Record<string, number> = {
  // 32 °F
  salade: F(32), 'laitue-romaine': F(32), endive: F(32), oignon: F(32), panais: F(32), epinard: F(32),
  // 40 °F
  betterave: F(40), brocoli: F(40), chou: F(40), 'chou-fleur': F(40), 'chou-rave': F(40), 'chou-rouge': F(40), 'chou-frise': F(40), 'chou-bruxelles': F(40),
  carotte: F(40), persil: F(40), pois: F(40), 'pois-mange-tout': F(40), radis: F(40), blette: F(40), 'celeri-branche': F(40),
  // 50 °F
  'mais-doux': F(50), tomate: F(50), 'tomate-cerise': F(50), navet: F(50),
  // 60 °F
  haricot: F(60), 'haricot-grimpant': F(60), concombre: F(60), cornichon: F(60), poivron: F(60), piment: F(60),
  // 65 °F (valeur prudente)
  aubergine: F(65), melon: F(65), pasteque: F(65), courgette: F(65), 'courge-butternut': F(65), potimarron: F(65), potiron: F(65), patisson: F(65),
};

export type SowVerdict = 'favorable' | 'limite' | 'froid';
/** favorable : sol ≥ minimum + 3 °C ; limite : au-dessus du minimum mais levée lente et irrégulière ; froid : sous le minimum (les graines pourrissent). */
export function sowVerdict(soilC: number, minC: number): SowVerdict { return soilC >= minC + 3 ? 'favorable' : soilC >= minC ? 'limite' : 'froid'; }
