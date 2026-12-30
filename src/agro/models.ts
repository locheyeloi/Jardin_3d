import type { Day, WetPeriod } from './weather';
import { addDays, month } from './dates';

// ================================================================ MALADIES
// Modèles publiés : Hutton (mildiou), TOMCAST/FAST (alternariose), Mills révisé (tavelure).
// Modèles « simplifiés » : règles de type seuils température / humidité, à valeur indicative (signalées dans l'interface).
export interface DiseaseDef { id: string; name: string; model: string; hosts: string[]; published: boolean; ref: string }
export const DISEASES: DiseaseDef[] = [
  { id: 'mildiou', name: 'Mildiou (tomate, pomme de terre)', model: 'Critères de Hutton', hosts: ['tomate', 'pomme-de-terre'], published: true, ref: '2 jours consécutifs avec Tmin ≥ 10 °C et ≥ 6 h à HR ≥ 90 % (James Hutton Institute / AHDB)' },
  { id: 'alternariose', name: 'Alternariose / septoriose', model: 'TOMCAST (FAST)', hosts: ['tomate', 'pomme-de-terre', 'carotte'], published: true, ref: 'Valeurs de sévérité (DSV 0-4) selon humectation et température ; seuil de traitement indicatif 15 DSV (Madden et al. 1978)' },
  { id: 'tavelure', name: 'Tavelure du pommier', model: 'Table de Mills révisée', hosts: ['pommier'], published: true, ref: 'Heures d\'humectation foliaire nécessaires selon la température (Mills / MacHardy) ; valeurs de 8 à 15 °C interpolées' },
  { id: 'botrytis', name: 'Pourriture grise (botrytis)', model: 'Règle simplifiée humectation × température', hosts: ['fraise', 'framboisier', 'tomate', 'haricot', 'salade'], published: false, ref: 'Infection si humectation ≥ 8 h (plus longue quand il fait frais) entre 10 et 25 °C' },
  { id: 'oidium', name: 'Oïdium', model: 'Règle simplifiée jours favorables', hosts: ['courgette', 'concombre', 'fraise', 'pommier'], published: false, ref: 'Jour favorable : 18-28 °C, HR moyenne ≥ 60 %, peu de pluie' },
  { id: 'allium', name: 'Mildiou / rouille des alliacées', model: 'Règle simplifiée humectation × température', hosts: ['poireau', 'oignon'], published: false, ref: 'Jour favorable : 10-22 °C avec ≥ 6 h d\'humectation' },
  { id: 'bremia', name: 'Mildiou de la salade (Bremia)', model: 'Règle simplifiée humidité × température', hosts: ['salade'], published: false, ref: 'Jour favorable : 12-20 °C avec ≥ 8 h à HR ≥ 90 %' },
];

/** Table DSV de TOMCAST/FAST (UC IPM, d'après Madden et al. 1978). */
export function dsv(tempC: number, hours: number): number {
  const rows: Array<[number, number, number[]]> = [[13, 17, [6, 15, 20]], [18, 20, [3, 8, 15, 22]], [21, 25, [2, 5, 12, 20]], [26, 29, [3, 8, 15, 22]]];
  for (const [lo, hi, th] of rows) if (tempC >= lo && tempC < hi + 1) { let v = 0; for (const t of th) if (hours > t) v++; return v; }
  return 0;
}
/** Mills (°C → heures d'humectation : léger / modéré / fort). 1-7 et 16-25,5 °C : table publiée (OMAFRA) ; 8-15 °C : interpolation linéaire. */
const MILLS: Array<[number, number, number, number]> = [[1, 40, 69, 93], [2, 34, 69, 93], [3, 30, 52, 65], [4, 27, 42, 57], [5, 21, 34, 50], [6, 18, 27, 44], [7, 15, 23, 37], [16, 6, 9, 16], [24, 6, 9, 16], [25, 8, 11, 18], [25.5, 10, 14, 23]];
export function millsHours(t: number): [number, number, number] | null {
  if (t < 1 || t > 25.5) return null;
  for (let i = 0; i < MILLS.length - 1; i++) {
    const a = MILLS[i], b = MILLS[i + 1];
    if (t >= a[0] && t <= b[0]) { const k = (t - a[0]) / (b[0] - a[0] || 1); return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, a[3] + (b[3] - a[3]) * k]; }
  }
  return null;
}

export interface Risk { id: string; name: string; model: string; level: 0 | 1 | 2; detail: string; published: boolean; ref: string; hosts: string[] }
export interface RiskCtx { days: Day[]; todayIdx: number; wets: WetPeriod[]; today: string; startDate?: string; lastTreatment?: string }
const L = (n: number): 0 | 1 | 2 => (n >= 2 ? 2 : n >= 1 ? 1 : 0);

export function evalDisease(def: DiseaseDef, c: RiskCtx): Risk {
  const base = { id: def.id, name: def.name, model: def.model, published: def.published, ref: def.ref, hosts: def.hosts };
  const { days, todayIdx: ti } = c;
  const d = (i: number) => days[i];
  let level: 0 | 1 | 2 = 0, detail = 'Conditions peu favorables.';
  if (def.id === 'mildiou') {
    const q = (i: number) => d(i) && d(i).tmin >= 10 && d(i).rh90h >= 6;
    const near = (i: number) => d(i) && (d(i).tmin >= 9 || d(i).rh90h >= 5) && d(i).tmin >= 8;
    let pair = -1;
    for (let i = ti - 2; i <= Math.min(days.length - 2, ti + 3); i++) if (i >= 0 && q(i) && q(i + 1)) pair = i;
    if (pair >= 0 && pair + 1 >= ti) { level = 2; detail = `Critères de Hutton remplis (${days[pair].date.slice(5)} → ${days[pair + 1].date.slice(5)}) : risque de mildiou élevé.`; }
    else if (pair >= 0) { level = 1; detail = 'Critères de Hutton remplis récemment : rester vigilant.'; }
    else if (q(ti) || q(ti + 1) || near(ti) || near(ti + 1)) { level = 1; detail = 'Une journée proche des critères de Hutton (cas limite).'; }
  } else if (def.id === 'alternariose') {
    const idx = (date: string) => { const k = days.findIndex((x) => x.date >= date); return k < 0 ? ti + 1 : k; };
    let from = Math.max(0, ti - 30);
    if (c.startDate) from = Math.max(from, idx(c.startDate));
    if (c.lastTreatment) from = Math.max(from, idx(addDays(c.lastTreatment, 1)));
    let cum = 0;
    for (let i = from; i <= ti; i++) cum += dsv(d(i).wetT ?? d(i).tmean, d(i).wetH);
    let proj = cum; for (let i = ti + 1; i <= Math.min(days.length - 1, ti + 3); i++) proj += dsv(d(i).wetT ?? d(i).tmean, d(i).wetH);
    level = cum >= 19 ? 2 : cum >= 15 || proj >= 19 ? 1 : 0;
    detail = `DSV cumulés ${cum}${proj > cum ? ` (≈ ${proj} dans 3 j)` : ''} / seuil indicatif 15-19. ${level ? 'Un traitement préventif ou l\'élimination des feuilles basses est conseillé.' : ''}`;
  } else if (def.id === 'tavelure') {
    if (month(c.today) < 3 || month(c.today) > 9) { detail = 'Hors période de végétation (mars → septembre).'; }
    else {
      let best = 0, when = '';
      for (const w of c.wets) {
        if (w.date < addDays(c.today, -7) || w.date > c.today) continue;
        const h = millsHours(w.meanT); if (!h) continue;
        const lv = w.hours >= h[1] ? 2 : w.hours >= h[0] ? 1 : 0;
        if (lv > best) { best = lv; when = `${w.date.slice(5)} (${w.hours} h à ${w.meanT.toFixed(0)} °C)`; }
      }
      level = best as 0 | 1 | 2;
      detail = best ? `Période d'infection (${best === 2 ? 'modérée à forte' : 'légère'}) le ${when}.` : 'Aucune infection selon la table de Mills sur 7 jours.';
    }
  } else if (def.id === 'botrytis' || def.id === 'allium' || def.id === 'bremia' || def.id === 'oidium') {
    let fav = 0;
    for (let i = Math.max(0, ti - 4); i <= ti; i++) {
      const x = d(i); if (!x) continue; const t = x.wetT ?? x.tmean;
      if (def.id === 'botrytis' && t >= 10 && t <= 25 && x.wetH >= 8 + Math.max(0, 20 - t) * 0.8) fav++;
      if (def.id === 'allium' && x.tmean >= 10 && x.tmean <= 22 && x.wetH >= 6) fav++;
      if (def.id === 'bremia' && x.tmean >= 12 && x.tmean <= 20 && x.rh90h >= 8) fav++;
      if (def.id === 'oidium' && x.tmean >= 18 && x.tmean <= 28 && x.rhMean >= 60 && x.precip < 2) fav++;
    }
    level = def.id === 'oidium' ? (fav >= 5 ? 2 : fav >= 3 ? 1 : 0) : fav >= 3 ? 2 : fav >= 2 ? 1 : 0;
    detail = `${fav} jour(s) favorable(s) sur les 5 derniers.`;
  }
  return { ...base, level, detail };
}

// ================================================================ RAVAGEURS (degrés-jours)
// Seuils tirés de l'Université du Wisconsin (hort.extension.wisc.edu) convertis en °C ; « indicatif » = ordre de grandeur de la littérature.
export interface PestDef { id: string; name: string; hosts: string[]; base: number; upper?: number; start: string; events: Array<{ label: string; dd: number }>; indicative?: boolean; tip: string }
export const PESTS: PestDef[] = [
  { id: 'mouche-chou', name: 'Mouche du chou', hosts: ['chou', 'radis'], base: 6.1, start: '01-01', events: [{ label: 'vol de la 1re génération', dd: 167 }, { label: 'vol de la 2e génération', dd: 820 }, { label: 'vol de la 3e génération', dd: 1473 }], tip: 'Poser un filet anti-insectes avant le vol.' },
  { id: 'mouche-oignon', name: "Mouche de l'oignon", hosts: ['oignon', 'poireau'], base: 4.4, start: '01-01', events: [{ label: 'ponte 1re génération', dd: 130 }, { label: 'vol de la 1re génération', dd: 378 }, { label: 'vol de la 2e génération', dd: 1083 }], tip: 'Filet anti-insectes, rotation des cultures.' },
  { id: 'carpocapse', name: 'Carpocapse des pommes', hosts: ['pommier'], base: 10, upper: 31, start: '01-01', events: [{ label: 'début des vols', dd: 83 }, { label: 'ponte', dd: 139 }, { label: 'pic de vol', dd: 278 }, { label: '2e génération', dd: 639 }], tip: 'Piège à phéromone, confusion sexuelle, bandes pièges.' },
  { id: 'altise', name: 'Altises', hosts: ['chou', 'radis'], base: 10, start: '01-01', events: [{ label: 'activité des adultes', dd: 83 }, { label: 'pic d\'activité', dd: 111 }], tip: 'Arrosage régulier, voile de protection.' },
  { id: 'doryphore', name: 'Doryphore', hosts: ['pomme-de-terre'], base: 10, start: '03-01', events: [{ label: 'sortie / ponte', dd: 60 }, { label: 'larves L1', dd: 163 }, { label: 'larves L2', dd: 193 }], indicative: true, tip: 'Ramasser adultes et pontes orangées sous les feuilles.' },
  { id: 'mouche-carotte', name: 'Mouche de la carotte', hosts: ['carotte'], base: 4, start: '01-01', events: [{ label: 'vol 1re génération', dd: 300 }, { label: 'vol 2e génération', dd: 1100 }], indicative: true, tip: 'Filet anti-insectes, semis tardifs.' },
  { id: 'teigne-poireau', name: 'Teigne du poireau', hosts: ['poireau', 'oignon'], base: 6, start: '01-01', events: [{ label: 'vol de printemps', dd: 150 }, { label: 'vol d\'été', dd: 800 }], indicative: true, tip: 'Filet, retirer les feuilles attaquées.' },
  { id: 'piéride', name: 'Piéride du chou', hosts: ['chou'], base: 10, start: '01-01', events: [{ label: 'vol de printemps', dd: 100 }, { label: 'vol d\'été', dd: 600 }], indicative: true, tip: 'Filet, ramasser les pontes jaunes sous les feuilles.' },
  { id: 'anthonome', name: 'Anthonome du fraisier', hosts: ['fraise', 'framboisier'], base: 6, start: '03-01', events: [{ label: 'activité sur boutons', dd: 80 }], indicative: true, tip: 'Surveiller les boutons coupés.' },
  { id: 'pyrale-courge', name: 'Foreur / mineuse des cucurbitacées', hosts: ['courgette', 'concombre'], base: 10, start: '04-01', events: [{ label: 'début de ponte', dd: 250 }], indicative: true, tip: 'Inspecter les tiges à la base.' },
];
/** Hôtes supplémentaires (cultures ajoutées au catalogue) : mêmes familles botaniques, mêmes modèles. */
const MORE_HOSTS: Record<string, string[]> = {
  mildiou: ['tomate-cerise', 'aubergine', 'physalis'],
  alternariose: ['tomate-cerise', 'aubergine', 'poivron', 'panais', 'celeri-rave', 'celeri-branche'],
  tavelure: ['poirier', 'cognassier'],
  botrytis: ['groseillier', 'cassissier', 'groseillier-maquereau', 'murier-ronce', 'vigne', 'aubergine', 'pois', 'laitue-romaine', 'mesclun', 'chicoree', 'scarole', 'endive', 'tomate-cerise'],
  oidium: ['melon', 'pasteque', 'cornichon', 'courge-butternut', 'potimarron', 'potiron', 'patisson', 'pois', 'pois-mange-tout', 'vigne', 'groseillier-maquereau', 'poirier', 'cognassier', 'persil'],
  allium: ['ail', 'echalote', 'cebette', 'ciboulette'],
  bremia: ['laitue-romaine', 'mesclun', 'chicoree', 'scarole', 'endive'],
  'mouche-chou': ['chou-fleur', 'brocoli', 'chou-rave', 'chou-bruxelles', 'chou-frise', 'chou-rouge', 'navet', 'radis-noir', 'rutabaga'],
  'mouche-oignon': ['ail', 'echalote', 'cebette'],
  carpocapse: ['poirier', 'noyer', 'cognassier'],
  altise: ['chou-fleur', 'brocoli', 'chou-rave', 'chou-frise', 'roquette', 'navet', 'radis-noir', 'pak-choi'],
  doryphore: ['aubergine'],
  'mouche-carotte': ['panais', 'celeri-rave', 'celeri-branche', 'persil', 'fenouil'],
  'teigne-poireau': ['ail', 'echalote', 'cebette'],
  'piéride': ['chou-fleur', 'brocoli', 'chou-rave', 'chou-bruxelles', 'chou-frise', 'chou-rouge', 'capucine'],
  anthonome: [],
  'pyrale-courge': ['cornichon', 'courge-butternut', 'potimarron', 'potiron', 'patisson', 'melon', 'pasteque'],
};
for (const d of [...DISEASES, ...PESTS]) for (const h of MORE_HOSTS[d.id] ?? []) if (!d.hosts.includes(h)) d.hosts.push(h);
export interface PestStatus { id: string; name: string; dd: number; next?: { label: string; dd: number; inDays: number | null }; passed: string[]; imminent: boolean; indicative: boolean; tip: string }
/** Biofix : date de la 1re capture / observation de l'insecte. Le cumul est alors recalé pour valoir, ce jour-là, le seuil du 1er stade
 *  (pratique standard des modèles à degrés-jours : UC IPM, Univ. du Wisconsin). Ignoré si la date est future ou avant le début de saison. */
export function pestStatus(p: PestDef, days: Day[], ti: number, year: string, biofix?: string): PestStatus {
  const start = `${year}-${p.start}`; let dd = 0, last7 = 0, offset = 0;
  const bf = biofix && biofix >= start && biofix <= days[ti].date ? biofix : undefined;
  for (let i = 0; i <= ti; i++) {
    if (days[i].date < start) continue;
    const g = Math.max(0, Math.min(days[i].tmean, p.upper ?? 99) - p.base);
    dd += g; if (i > ti - 7) last7 += g;
    if (bf && days[i].date === bf) offset = p.events[0].dd - dd;   // le jour du biofix, le cumul vaut le seuil du 1er stade
  }
  dd += offset;
  const rate = last7 / 7;
  const passed = p.events.filter((e) => dd >= e.dd).map((e) => e.label);
  const nx = p.events.find((e) => dd < e.dd);
  let inDays: number | null = null;
  if (nx) { let acc = dd, k = 0; for (let i = ti + 1; i < days.length; i++) { k++; acc += Math.max(0, Math.min(days[i].tmean, p.upper ?? 99) - p.base); if (acc >= nx.dd) { inDays = k; break; } } if (inDays == null && rate > 0.3) inDays = Math.ceil((nx.dd - dd) / rate); }
  const justPassed = p.events.some((e) => dd >= e.dd && dd - e.dd < Math.max(25, e.dd * 0.1));
  return { id: p.id, name: p.name, dd: Math.round(dd), next: nx ? { label: nx.label, dd: nx.dd, inDays } : undefined, passed, imminent: justPassed || (inDays != null && inDays <= 7), indicative: !!p.indicative, tip: p.tip };
}
