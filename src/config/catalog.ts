import raw from './catalog.json';
import type { PlantSpec } from '../types';

/** Catalogue extensible : ajouter une entrée dans catalog.json suffit (modèle générique si pas de générateur).
 *  Pour un modèle 3D réel, renseigner "glb": "models/mon_plant.glb" (fichier à placer dans /public/models). */
export const CATALOG: PlantSpec[] = raw as PlantSpec[];
const MAP = new Map(CATALOG.map((c) => [c.id, c]));
const FALLBACK: PlantSpec = { id: '?', name: 'Plante', emoji: '🌱', spacingCm: 30, heightM: 0.4, color: '#58a04a', model: 'generic' };
export const getSpec = (id: string): PlantSpec => MAP.get(id) ?? { ...FALLBACK, id };

/** Ordre d'affichage des rubriques du catalogue. */
export const GROUP_ORDER = ['Légumes-fruits', 'Cucurbitacées', 'Légumes-feuilles', 'Choux', 'Racines et tubercules', 'Ail, oignons et poireaux', 'Légumineuses', 'Aromatiques', 'Fleurs utiles', 'Petits fruits', 'Céréales et grandes cultures', 'Arbres fruitiers et vigne'];
/** Regroupe une liste de cultures par rubrique (ordre fixe, puis « Autres »). */
export function groupCatalog(list: PlantSpec[]): Array<{ group: string; items: PlantSpec[] }> {
  const m = new Map<string, PlantSpec[]>();
  for (const p of list) { const g = p.group ?? 'Autres'; (m.get(g) ?? m.set(g, []).get(g)!).push(p); }
  const keys = [...GROUP_ORDER.filter((g) => m.has(g)), ...[...m.keys()].filter((g) => !GROUP_ORDER.includes(g))];
  return keys.map((g) => ({ group: g, items: m.get(g)!.slice().sort((a, b) => a.name.localeCompare(b.name, 'fr')) }));
}
const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const matchCrop = (p: PlantSpec, q: string) => !q.trim() || norm(`${p.name} ${p.family ?? ''} ${p.group ?? ''}`).includes(norm(q.trim()));
