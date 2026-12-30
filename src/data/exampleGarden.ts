import type { Garden, Plant, Structure } from '../types';
import { addDays, todayIso } from '../agro/dates';

/** Jardin d'exemple 10 m × 6 m : serre tunnel, couche, 5 planches, rangées de légumes variés. */
export function exampleGarden(): Garden {
  const structures: Structure[] = [
    { id: 'st-tunnel', type: 'tunnel', name: 'Tunnel tomates', x: 2, z: 3, rotation: 0, width: 3, length: 4.5, height: 1.9 },
    { id: 'st-couche', type: 'coldframe', name: 'Couche salades', x: 5, z: 1.6, rotation: 0, width: 1.3, length: 2.6, height: 0.45 },
    { id: 'st-b1', type: 'bed', name: 'Planche carottes', x: 7, z: 1.7, rotation: 0, width: 1.2, length: 2.8, height: 0.25 },
    { id: 'st-b2', type: 'bed', name: 'Planche poireaux', x: 8.8, z: 1.7, rotation: 0, width: 1.2, length: 2.8, height: 0.25 },
    { id: 'st-b3', type: 'bed', name: 'Planche pommes de terre', x: 7, z: 4.55, rotation: 0, width: 1.2, length: 2.4, height: 0.25 },
    { id: 'st-b4', type: 'bed', name: 'Planche courgettes', x: 8.8, z: 4.55, rotation: 0, width: 1.2, length: 2.4, height: 0.25 },
    { id: 'st-b5', type: 'bed', name: 'Planche fraisiers', x: 5, z: 4.6, rotation: 0, width: 1.2, length: 2.4, height: 0.25 },
  ];
  const plants: Plant[] = [];
  let n = 0;
  const add = (type: string, x: number, z: number, growth: number, parentId: string | null) =>
    plants.push({ id: `p${++n}`, type, x: +x.toFixed(3), z: +z.toFixed(3), growth, parentId });
  const row = (type: string, x0: number, z0: number, x1: number, z1: number, count: number, growth: number, parent: string | null) => {
    for (let i = 0; i < count; i++) { const t = count === 1 ? 0 : i / (count - 1); add(type, x0 + (x1 - x0) * t, z0 + (z1 - z0) * t, growth, parent); }
  };
  row('tomate', 1.55, 1.2, 1.55, 4.2, 6, 0.75, 'st-tunnel');
  row('tomate', 2.45, 1.2, 2.45, 4.2, 6, 0.7, 'st-tunnel');
  row('basilic', 2.0, 1.3, 2.0, 4.1, 6, 0.8, 'st-tunnel');
  row('salade', 4.65, 0.7, 4.65, 2.45, 6, 0.8, 'st-couche');
  row('salade', 5.0, 0.7, 5.0, 2.45, 6, 0.6, 'st-couche');
  row('radis', 5.4, 0.8, 5.4, 1.9, 12, 0.9, 'st-couche');
  for (const x of [6.7, 6.95, 7.2]) row('carotte', x, 0.8, x, 2.3, 20, 0.8, 'st-b1');
  for (const x of [8.55, 8.8, 9.05]) row('poireau', x, 0.8, x, 2.9, 14, 0.7, 'st-b2');
  for (const x of [6.75, 7.25]) row('pomme-de-terre', x, 3.6, x, 5.6, 6, 0.9, 'st-b3');
  add('courgette', 8.8, 3.95, 0.8, 'st-b4'); add('courgette', 8.8, 5.15, 0.55, 'st-b4');
  for (const x of [4.75, 5.25]) row('fraise', x, 3.8, x, 5.6, 7, 1, 'st-b5');
  row('framboisier', 9.75, 1.2, 9.75, 3.0, 4, 1, null);
  row('salade', 3.95, 1.0, 3.95, 2.8, 6, 0.5, null);
  const ago: Record<string, number> = { tomate: 60, basilic: 45, salade: 35, radis: 25, carotte: 50, poireau: 80, 'pomme-de-terre': 70, courgette: 40 };
  const now = todayIso();
  for (const p of plants) if (ago[p.type]) p.datePlantation = addDays(now, -ago[p.type]);
  return { version: 1, name: 'Jardin exemple', terrain: { width: 10, length: 6 }, structures, plants };
}

/** Jardin vide au premier lancement : l'utilisateur ajoute ses structures et cultures au besoin. */
export function emptyGarden(): Garden {
  return { version: 1, name: 'Mon Jardin', terrain: { width: 10, length: 6 }, structures: [], plants: [] };
}
