import type { Garden } from '../types';
import { getSpec } from '../config/catalog';
import { ROT_ORDER, restYears, rotGroup, type RotGroup } from '../config/rules';
import { zoneOf } from '../lib/geometry';

/** Familles cultivées par zone et par année, d'après les plantes (date de plantation) et le carnet (semis / plantation). */
export function zoneHistory(g: Garden, year: number): Map<string, Map<number, Set<string>>> {
  const out = new Map<string, Map<number, Set<string>>>();
  const add = (zone: string, y: number, type: string) => {
    const sp = getSpec(type); if (sp.perennial || sp.category === 'arbre') return;
    const fam = sp.family ?? sp.id;
    const zm = out.get(zone) ?? out.set(zone, new Map()).get(zone)!;
    (zm.get(y) ?? zm.set(y, new Set()).get(y)!).add(fam);
  };
  for (const p of g.plants) add(zoneOf(p), p.datePlantation ? +p.datePlantation.slice(0, 4) : year, p.type);
  for (const a of g.archive ?? []) if (a.statut === 'termine') add(a.zoneId, +(a.datePlantation ?? a.dateFin).slice(0, 4), a.type);   // culture terminée : compte pour la rotation (un échec de levée, non)
  for (const j of g.journal ?? []) if ((j.type === 'plantation' || j.type === 'semis') && j.plantType) add(j.zoneId ?? 'ground', +j.date.slice(0, 4), j.plantType);
  return out;
}

export interface RotationAdvice { zoneId: string; name: string; last: Array<{ year: number; families: string[] }>; avoid: string[]; nextGroup: RotGroup | null; suggestions: string[] }

export function rotationAdvice(g: Garden, year: number, candidates: string[]): RotationAdvice[] {
  const hist = zoneHistory(g, year);
  const zones = [{ id: 'ground', name: 'Pleine terre' }, ...g.structures.map((s) => ({ id: s.id, name: s.name }))];
  return zones.filter((z) => hist.has(z.id)).map((z) => {
    const zm = hist.get(z.id)!;
    const last = [...zm.entries()].sort((a, b) => b[0] - a[0]).slice(0, 4).map(([y, f]) => ({ year: y, families: [...f] }));
    // familles à éviter pour la prochaine saison : cultivées depuis moins de « repos » années
    const avoid = new Set<string>();
    for (const [y, fams] of zm) for (const f of fams) if (year + 1 - y < restYears(f)) avoid.add(f);
    // groupe suivant dans le cycle, d'après la culture la plus récente
    const latest = last[0]; const latestGroups = new Set(latest?.families.map((f) => rotGroup(f)));
    let nextGroup: RotGroup | null = null;
    for (const gr of ROT_ORDER) if (latestGroups.has(gr)) { nextGroup = ROT_ORDER[(ROT_ORDER.indexOf(gr) + 1) % ROT_ORDER.length]; break; }
    const ok = candidates.filter((id) => { const sp = getSpec(id); return !avoid.has(sp.family ?? id); });
    const pref = ok.filter((id) => nextGroup && rotGroup(getSpec(id).family) === nextGroup);
    return { zoneId: z.id, name: z.name, last, avoid: [...avoid], nextGroup, suggestions: (pref.length ? pref : ok).slice(0, 6) };
  });
}
