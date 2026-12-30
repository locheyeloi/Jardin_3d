import type { Garden, PlanItem } from '../types';
import { getSpec } from '../config/catalog';
import { getRule } from '../config/rules';
import { addDays, diffDays } from '../agro/dates';
import { weekOfDate, type CalendarResult } from '../agro/climate';

/** Mois de mise en culture par défaut quand ni le calendrier local ni le catalogue n'en donnent. */
function monthsFor(type: string): number[] {
  const sp = getSpec(type);
  if (sp.plantMonths?.length) return sp.plantMonths;
  if (getRule(type).shelter === 'souhaite' || (sp.frostMin ?? -5) >= 0) return [5, 6];
  return [3, 4, 5, 6, 7, 8, 9];
}
/** Premier jour ≥ from dont la semaine est favorable (calendrier local ou, à défaut, mois de plantation du catalogue). */
export function nextWindowDate(type: string, cal: CalendarResult | undefined, from: string, horizonDays = 400): string | null {
  const sp = getSpec(type);
  for (let d = 0; d < horizonDays; d++) {
    const iso = addDays(from, d);
    const ok = cal && cal.source === 'climat' ? cal.weeks[weekOfDate(iso)] : monthsFor(type).includes(+iso.slice(5, 7));
    if (ok) return iso;
  }
  return null;
}
const okOn = (type: string, cal: CalendarResult | undefined, iso: string) => (cal && cal.source === 'climat' ? cal.weeks[weekOfDate(iso)] : monthsFor(type).includes(+iso.slice(5, 7)));

export interface Proposal { items: Array<Omit<PlanItem, 'id'>>; warning?: string }

/** Propose les dates de semis sous abri puis de mise en place, avec successions éventuelles. */
export function proposeSchedule(type: string, zoneId: string, count: number, cal: CalendarResult | undefined, today: string, successions: number, everyWeeks?: number): Proposal {
  const sp = getSpec(type), rule = getRule(type), items: Proposal['items'] = [];
  const step = (everyWeeks ?? sp.successionWeeks ?? 3) * 7;
  let from = today;
  const first = nextWindowDate(type, cal, from);
  if (!first) return { items, warning: 'Aucune période favorable trouvée dans les 12 prochains mois.' };
  let plantDate = first;
  for (let k = 0; k < Math.max(1, successions); k++) {
    if (k > 0) { plantDate = addDays(plantDate, step); if (!okOn(type, cal, plantDate)) break; }
    if (rule.indoorWeeks && rule.indoorWeeks > 0) {
      let sow = addDays(plantDate, -rule.indoorWeeks * 7), pd = plantDate;
      if (sow < today) { sow = today; pd = addDays(today, rule.indoorWeeks * 7); }
      items.push({ type, zoneId, date: sow, count, kind: 'semis-abri', note: `Semis sous abri, mise en place vers le ${pd.slice(8)}/${pd.slice(5, 7)}.` });
      items.push({ type, zoneId, date: pd, count, kind: 'plantation', note: 'Repiquage / mise en place.' });
    } else items.push({ type, zoneId, date: plantDate, count, kind: 'plantation', note: sp.successionWeeks ? 'Semis direct (succession).' : 'Semis direct ou plantation.' });
  }
  const local = cal && cal.source === 'climat';
  return { items: items.sort((a, b) => (a.date < b.date ? -1 : 1)), ...(local ? {} : { warning: 'Dates indicatives : renseignez l\'emplacement du jardin (onglet Jardin) pour un calcul avec la météo locale.' }) };
}

export interface Need { plants: number; areaM2: number; harvestKg: number }
export const needFor = (type: string, kg: number): Need => {
  const y = getRule(type).yieldKg ?? 0.3, plants = Math.max(1, Math.ceil(kg / y)), sp = Math.max(0.05, getSpec(type).spacingCm / 100), rs = Math.max(sp, (getRule(type).rowCm ?? 0) / 100);
  return { plants, areaM2: plants * sp * rs, harvestKg: plants * y };
};
/** Surface cultivable restante (m²) : structures + pleine terre libre, moins l'emprise des plants déjà en place. */
export function freeArea(g: Garden): number {
  const used = g.plants.filter((p) => p.area !== 'verger').reduce((a, p) => { const sp = Math.max(0.05, getSpec(p.type).spacingCm / 100), rs = Math.max(sp, (getRule(p.type).rowCm ?? 0) / 100); return a + sp * rs; }, 0);
  const inStruct = g.structures.reduce((a, s) => a + Math.max(0, s.width - 0.3) * Math.max(0, s.length - 0.3) * 0.92, 0);
  const foot = g.structures.reduce((a, s) => a + (s.width + 1) * (s.length + 1), 0);
  const ground = Math.max(0, (g.terrain.width - 0.8) * (g.terrain.length - 0.8) - foot) * 0.85;
  return Math.max(0, inStruct + ground - used);
}
export { diffDays };
