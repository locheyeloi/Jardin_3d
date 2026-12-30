import { MORE } from './rules.more';
/** Règles de culture : associations, rendements, semis sous abri… Valeurs usuelles du jardinage, INDICATIVES et modifiables. */
export interface CropRule {
  companions: string[];   // bons voisins (ids du catalogue)
  antagonists: string[];  // à éloigner
  yieldKg?: number;       // récolte moyenne par plant (kg)
  rowCm?: number;         // écart entre rangs si plus grand que l'espacement sur le rang
  indoorWeeks?: number;   // semis sous abri N semaines avant mise en place
  shelter?: 'souhaite' | 'indifferent'; // culture frileuse : préfère un abri
  sun?: 'plein' | 'mi-ombre';
}
const R: Record<string, CropRule> = {
  tomate: { companions: ['basilic', 'carotte', 'oignon', 'poireau', 'salade', 'radis'], antagonists: ['pomme-de-terre', 'chou'], yieldKg: 3, indoorWeeks: 7, shelter: 'souhaite', sun: 'plein' },
  poivron: { companions: ['basilic', 'carotte', 'oignon', 'tomate'], antagonists: ['haricot', 'chou'], yieldKg: 1.2, indoorWeeks: 9, shelter: 'souhaite', sun: 'plein' },
  concombre: { companions: ['haricot', 'radis', 'salade', 'oignon'], antagonists: ['pomme-de-terre'], yieldKg: 4, indoorWeeks: 4, shelter: 'souhaite', sun: 'plein' },
  courgette: { companions: ['haricot', 'radis', 'oignon'], antagonists: ['pomme-de-terre'], yieldKg: 5, indoorWeeks: 3, shelter: 'indifferent', sun: 'plein' },
  basilic: { companions: ['tomate', 'poivron'], antagonists: [], yieldKg: 0.1, indoorWeeks: 6, shelter: 'souhaite', sun: 'plein' },
  haricot: { companions: ['carotte', 'concombre', 'courgette', 'salade', 'fraise', 'pomme-de-terre'], antagonists: ['oignon', 'poireau', 'poivron'], yieldKg: 0.25, rowCm: 40, indoorWeeks: 0, sun: 'plein' },
  salade: { companions: ['carotte', 'radis', 'fraise', 'poireau', 'oignon', 'concombre', 'tomate'], antagonists: [], yieldKg: 0.3, indoorWeeks: 4, sun: 'mi-ombre' },
  radis: { companions: ['salade', 'carotte', 'courgette', 'concombre', 'tomate'], antagonists: [], yieldKg: 0.03, rowCm: 15, sun: 'mi-ombre' },
  carotte: { companions: ['poireau', 'oignon', 'radis', 'salade', 'tomate', 'haricot'], antagonists: [], yieldKg: 0.1, rowCm: 25, sun: 'plein' },
  poireau: { companions: ['carotte', 'fraise', 'tomate', 'salade'], antagonists: ['haricot'], yieldKg: 0.25, rowCm: 30, indoorWeeks: 8, sun: 'plein' },
  oignon: { companions: ['carotte', 'fraise', 'salade', 'tomate'], antagonists: ['haricot'], yieldKg: 0.12, rowCm: 20, sun: 'plein' },
  chou: { companions: ['salade', 'oignon', 'haricot'], antagonists: ['tomate', 'fraise'], yieldKg: 1.2, indoorWeeks: 5, sun: 'plein' },
  'pomme-de-terre': { companions: ['haricot', 'radis'], antagonists: ['tomate', 'courgette', 'concombre'], yieldKg: 0.8, rowCm: 60, sun: 'plein' },
  fraise: { companions: ['poireau', 'oignon', 'haricot', 'salade'], antagonists: ['chou'], yieldKg: 0.35, sun: 'mi-ombre' },
  framboisier: { companions: ['fraise'], antagonists: ['pomme-de-terre'], yieldKg: 1.5, sun: 'mi-ombre' },
};
/** Associations déclarées dans un seul sens : on les rend symétriques (un antagonisme l'emporte sur une association). */
function symmetrize(r: Record<string, CropRule>) {
  for (const [a, ra] of Object.entries(r)) {
    for (const b of ra.companions) { const rb = (r[b] ??= { companions: [], antagonists: [] }); if (!rb.companions.includes(a) && !rb.antagonists.includes(a)) rb.companions.push(a); }
    for (const b of ra.antagonists) { const rb = (r[b] ??= { companions: [], antagonists: [] }); rb.companions = rb.companions.filter((x) => x !== a); if (!rb.antagonists.includes(a)) rb.antagonists.push(a); }
  }
  for (const ra of Object.values(r)) { ra.companions = ra.companions.filter((x) => !ra.antagonists.includes(x)); }
}
Object.assign(R, MORE);
symmetrize(R);
const DEFAULT: CropRule = { companions: [], antagonists: [] };
export const getRule = (id: string): CropRule => (Object.prototype.hasOwnProperty.call(R, id) ? R[id] : DEFAULT);

/** Groupes de rotation (cycle : fruits → racines → légumineuses → feuilles → fruits). */
export type RotGroup = 'fruits' | 'racines' | 'legumineuses' | 'feuilles' | 'autre';
export const ROT_ORDER: RotGroup[] = ['fruits', 'racines', 'legumineuses', 'feuilles'];
export const ROT_LABEL: Record<RotGroup, string> = { fruits: 'Légumes-fruits', racines: 'Racines et bulbes', legumineuses: 'Légumineuses', feuilles: 'Légumes-feuilles', autre: 'Autres' };
const FAM: Record<string, RotGroup> = { 'Solanacées': 'fruits', 'Cucurbitacées': 'fruits', 'Apiacées': 'racines', 'Alliacées': 'racines', 'Fabacées': 'legumineuses', 'Brassicacées': 'feuilles', 'Astéracées': 'feuilles', 'Chénopodiacées': 'feuilles', 'Poacées': 'fruits', 'Convolvulacées': 'racines', 'Asparagacées': 'autre' };
export const rotGroup = (family?: string): RotGroup => (family && FAM[family]) || 'autre';
/** Années de repos conseillées avant de remettre la même famille au même endroit. */
export const restYears = (family?: string) => (family === 'Solanacées' || family === 'Brassicacées' || family === 'Alliacées' || family === 'Apiacées' ? 3 : 2);
