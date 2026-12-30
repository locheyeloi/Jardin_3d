import type { StructureType } from '../types';

export interface StructureSpec {
  label: string; emoji: string; desc: string;
  defaults: { width: number; length: number; height: number };
  limits: { width: [number, number]; length: [number, number]; height: [number, number] };
  heightLabel: string;
}

export const STRUCTURES: Record<StructureType, StructureSpec> = {
  tunnel:     { label: 'Serre tunnel', emoji: '⛺', desc: 'Arceaux + bâche translucide', defaults: { width: 3, length: 5, height: 1.9 },
                limits: { width: [1, 8], length: [1, 30], height: [0.5, 4] }, heightLabel: 'Hauteur au faîte' },
  glasshouse: { label: 'Serre verre / polycarbonate', emoji: '🏡', desc: 'Murs droits + toit à deux pentes', defaults: { width: 3, length: 4, height: 2.4 },
                limits: { width: [1, 10], length: [1, 20], height: [1, 5] }, heightLabel: 'Hauteur au faîte' },
  coldframe:  { label: 'Couche / châssis', emoji: '🪟', desc: 'Cadre bois + vitre inclinée', defaults: { width: 1.3, length: 2, height: 0.45 },
                limits: { width: [0.5, 4], length: [0.5, 8], height: [0.2, 1] }, heightLabel: 'Hauteur arrière' },
  bed:        { label: 'Planche / carré potager', emoji: '🟫', desc: 'Bordures bois + terreau', defaults: { width: 1.2, length: 3, height: 0.25 },
                limits: { width: [0.3, 6], length: [0.3, 20], height: [0.05, 0.8] }, heightLabel: 'Hauteur bordure' },
};
export const STRUCTURE_TYPES = Object.keys(STRUCTURES) as StructureType[];
