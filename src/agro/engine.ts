import { zoneOf } from '../lib/geometry';
import type { Garden, JournalEntry, MetaAgro, Plant, PlantSpec, Structure } from '../types';
import { getSpec } from '../config/catalog';
import { DISEASES, PESTS, evalDisease, pestStatus, type PestStatus, type Risk } from './models';
import { waterBalance, IRRIGATION, type WaterResult } from './water';
import { addDays, diffDays, weekday, fmtShort, JOURS } from './dates';
import { weekOfDate, type CalendarResult } from './climate';
import type { Day, Weather } from './weather';
import { computeGDD, soilTemp10 } from '../agronomy/gdd';
import { simulateShelter, SHELTER_COVER } from '../agronomy/thermal';
import { sunHours, sunNeed } from '../agronomy/shade';
import { getRule } from '../config/rules';

export interface AgroSettings { frost: number; heat: number; rain: number; wind: number; snow: boolean; availableDays: boolean[]; autoGrowth: boolean; biofix?: Record<string, string> }
export const DEFAULT_SETTINGS: AgroSettings = { frost: 0, heat: 32, rain: 20, wind: 50, snow: true, availableDays: [true, true, true, true, true, true, true], autoGrowth: true };

export interface Alert { date: string; type: 'gel' | 'chaleur' | 'pluie' | 'vent' | 'neige'; value: number; label: string; severity: 1 | 2 }
export interface GrowthInfo { value: number; auto: boolean; gdd?: number; eta?: string }
export interface FrostInfo { date: string; tmin: number; species: string[] }
export interface ZoneAgro {
  id: string; name: string; kind: string; area: number; sheltered: boolean; meta: Required<Pick<MetaAgro, 'typeSol' | 'exposition' | 'modeArrosage'>> & MetaAgro;
  plantIds: string[]; species: string[]; meanGrowth: number;
  sun?: { today: number; summer: number; need: number; short: boolean; species: string[] };
  thermal?: { tmin: number; tmax: number; tmaxOpen: number | null; open: boolean; model: 'rc' | 'offset' };
  water?: WaterResult; diseases: Risk[]; pests: PestStatus[]; frost?: FrostInfo; heat?: { date: string; tmax: number }; worstRisk: 0 | 1 | 2; cx: number; cz: number; top: number;
}
export type TaskAction = 'arroser' | 'proteger' | 'surveiller' | 'semer' | 'recolter';
export interface Task { planId?: string; id: string; action: TaskAction; title: string; detail: string; due: string; urgent: boolean; zoneId: string; plantType?: string; shiftedFrom?: string; entry: Omit<JournalEntry, 'id'> }
export interface Health { score: number | null; level: string; parts: { eau: number; meteo: number; maladies: number; diversite: number } }
export interface AgroResult { soilT?: number; soilT7?: number; today: string; hasWeather: boolean; zones: ZoneAgro[]; alerts: Alert[]; tasks: Task[]; health: Health; growth: Record<string, GrowthInfo>; forecast: Day[] }

const SHELTER: Record<string, { dTmax: number; dTmin: number; et0: number }> = { tunnel: { dTmax: 4, dTmin: 2, et0: 0.75 }, glasshouse: { dTmax: 6, dTmin: 3, et0: 0.7 }, coldframe: { dTmax: 4, dTmin: 2, et0: 0.7 }, bed: { dTmax: 3, dTmin: 1.5, et0: 0.85 }, ground: { dTmax: 0, dTmin: 0, et0: 1 } };

/** Climat estimé à l'intérieur d'un abri (offsets indicatifs) ; une voile de protection ajoute ≈ 1,5 °C la nuit. */
export function adjustDays(days: Day[], kind: string, sheltered: boolean, voile: boolean, rc?: Array<{ tmin: number; tmax: number; tmean: number }>): Day[] {
  const a = SHELTER[kind] ?? SHELTER.ground;
  if (!sheltered && !voile) return days;
  return days.map((d, i) => {
    const dn = (sheltered ? (rc ? rc[i].tmin - d.tmin : a.dTmin) : 0) + (voile ? 1.5 : 0), dx = sheltered ? (rc ? rc[i].tmax - d.tmax : a.dTmax) : 0;
    return { ...d, tmin: d.tmin + dn, tmax: d.tmax + dx, tmean: d.tmean + (dn + dx) / 2, precip: sheltered ? 0 : d.precip,
      rh90h: sheltered ? Math.min(24, d.rh90h + 2) : d.rh90h, wetH: sheltered ? Math.min(24, d.rh90h + 2) : d.wetH, wetT: d.wetT == null ? null : d.wetT + dn };
  });
}

/** Profil de précocité : variation indicative de la somme de degrés-jours jusqu'à maturité selon la variété (précoce ≈ −15 %, tardive ≈ +15 %). Ordre de grandeur, à ajuster d'après vos observations. */
export const PRECOCITE_FACTOR = { precoce: 0.85, tardive: 1.15 } as const;
export function growthOf(p: Plant, spec: PlantSpec, days: Day[], ti: number, auto: boolean): GrowthInfo {
  if (!auto || !p.datePlantation || !spec.gddMat || spec.tBase == null || spec.perennial) return { value: p.growth, auto: false };
  const mat = spec.gddMat * (p.precocite ? PRECOCITE_FACTOR[p.precocite] : 1);
  let g = 0;   // degrés-jours plafonnés (coupure horizontale), cf. src/agronomy/gdd.ts
  for (let i = 0; i <= ti; i++) if (days[i].date >= p.datePlantation) g += computeGDD(days[i].tmin, days[i].tmax, spec.tBase, spec.tUpper);
  const value = Math.max(0.05, Math.min(1, g / mat));
  let eta: string | undefined;
  if (value < 1) {
    let r = 0; for (let i = Math.max(0, ti - 13); i <= ti; i++) r += Math.max(0, days[i].tmean - spec.tBase); r /= 14;
    if (r > 0.3) eta = addDays(days[ti].date, Math.min(365, Math.ceil((mat - g) / r)));
  }
  return { value, auto: true, gdd: Math.round(g), eta };
}

const metaOf = (meta: MetaAgro | undefined, type: string): ZoneAgro['meta'] => ({
  typeSol: meta?.typeSol ?? 'limoneux', exposition: meta?.exposition ?? 'sud', modeArrosage: meta?.modeArrosage ?? 'arrosoir',
  sousAbri: meta?.sousAbri ?? (type === 'tunnel' || type === 'glasshouse' || type === 'coldframe'), voileProtection: !!meta?.voileProtection, paillage: meta?.paillage ?? 'aucun',
});

export function computeAgro(garden: Garden, wx: Weather | null, settings: AgroSettings, today: string, calendars: Record<string, CalendarResult> = {}): AgroResult {
  const journal = garden.journal ?? [];
  const empty = (): AgroResult => ({ today, hasWeather: false, zones: [], alerts: [], tasks: [], health: { score: null, level: '—', parts: { eau: 100, meteo: 100, maladies: 100, diversite: 0 } }, growth: {}, forecast: [] });
  const days = wx?.days ?? [];
  const ti = days.findIndex((d) => d.date === today);
  const hasWx = !!wx && ti >= 0;

  // ---- zones
  const zones: Array<{ id: string; name: string; kind: string; s?: Structure; plants: Plant[] }> = garden.structures.map((s) => ({ id: s.id, name: s.name, kind: s.type, s, plants: garden.plants.filter((p) => p.parentId === s.id) }));
  const ground = garden.plants.filter((p) => p.area !== 'verger' && (!p.parentId || !garden.structures.some((s) => s.id === p.parentId)));
  if (ground.length) zones.push({ id: 'ground', name: 'Pleine terre', kind: 'ground', plants: ground });
  const orchard = garden.plants.filter((p) => p.area === 'verger');
  if (orchard.length) zones.push({ id: 'verger', name: 'Verger', kind: 'verger', plants: orchard });

  const growth: Record<string, GrowthInfo> = {};
  const out: ZoneAgro[] = [];
  const tasks: Task[] = [];
  const alerts: Alert[] = [];

  if (hasWx) {
    for (let i = ti; i <= Math.min(days.length - 1, ti + 7); i++) {
      const d = days[i];
      if (d.tmin <= settings.frost) alerts.push({ date: d.date, type: 'gel', value: d.tmin, label: `Gel : ${d.tmin.toFixed(0)} °C`, severity: d.tmin <= settings.frost - 3 ? 2 : 1 });
      if (d.tmax >= settings.heat) alerts.push({ date: d.date, type: 'chaleur', value: d.tmax, label: `Chaleur : ${d.tmax.toFixed(0)} °C`, severity: d.tmax >= settings.heat + 5 ? 2 : 1 });
      if (d.precip >= settings.rain) alerts.push({ date: d.date, type: 'pluie', value: d.precip, label: `Pluie : ${d.precip.toFixed(0)} mm`, severity: d.precip >= settings.rain * 2 ? 2 : 1 });
      if (d.wind >= settings.wind) alerts.push({ date: d.date, type: 'vent', value: d.wind, label: `Vent : ${d.wind.toFixed(0)} km/h`, severity: d.wind >= settings.wind * 1.4 ? 2 : 1 });
      if (settings.snow && d.snow > 0) alerts.push({ date: d.date, type: 'neige', value: d.snow, label: `Neige : ${d.snow.toFixed(1)} cm`, severity: d.snow >= 5 ? 2 : 1 });
    }
  }

  for (const z of zones) {
    const metaRaw = z.s ? z.s.metaAgro : z.id === 'verger' ? garden.verger?.metaAgro : garden.terrain.metaAgro;
    const meta = metaOf(metaRaw, z.kind), sheltered = !!meta.sousAbri;
    const area = z.s ? z.s.width * z.s.length : Math.max(1, z.plants.reduce((a, p) => a + (getSpec(p.type).spacingCm / 100) ** 2, 0));
    const lat = garden.terrain.localisation?.lat ?? wx?.lat;
    const kcEst = z.plants.length ? z.plants.reduce((a, p) => a + (getSpec(p.type).kcMid ?? 1) * 0.8, 0) / z.plants.length : 0.8;
    const useRc = hasWx && sheltered && !!z.s && !!SHELTER_COVER[z.kind] && lat != null;
    const rcIn = useRc ? { days, lat: lat!, type: z.kind, w: z.s!.width, l: z.s!.length, h: z.s!.height, soil: meta.typeSol, open: !!z.s!.open, etcMm: (i: number) => (z.plants.length ? days[i].et0 * (SHELTER[z.kind]?.et0 ?? 1) * kcEst : 0) } : null;
    const rc = rcIn ? simulateShelter(rcIn) : undefined;
    const adj = hasWx ? adjustDays(days, z.kind, sheltered, !!meta.voileProtection, rc) : [];
    for (const p of z.plants) growth[p.id] = hasWx ? growthOf(p, getSpec(p.type), adj, ti, settings.autoGrowth) : { value: p.growth, auto: false };
    const species = [...new Set(z.plants.map((p) => p.type))];
    const meanGrowth = z.plants.reduce((a, p) => a + growth[p.id].value, 0) / Math.max(1, z.plants.length);
    const np = Math.max(1, z.plants.length), cx = z.s ? z.s.x : z.plants.reduce((a, p) => a + p.x, 0) / np, cz = z.s ? z.s.z : z.plants.reduce((a, p) => a + p.z, 0) / np;
    const top = z.s ? z.s.height : z.plants.length ? Math.max(...z.plants.map((p) => getSpec(p.type).heightM)) : 0;
    const za: ZoneAgro = { id: z.id, name: z.name, kind: z.kind, area, sheltered, meta, plantIds: z.plants.map((p) => p.id), species, meanGrowth, diseases: [], pests: [], worstRisk: 0, cx, cz, top };
    out.push(za);
    // ---- ensoleillement direct par lancer de rayons (position du soleil NOAA)
    if (lat != null && z.plants.length) {
      const space = z.id === 'verger' ? garden.plants.filter((p) => p.area === 'verger') : garden.plants.filter((p) => p.area !== 'verger');
      const occl = z.id === 'verger' ? [] : garden.structures, gv = (p: Plant) => growth[p.id]?.value ?? p.growth;
      const step = Math.max(1, Math.ceil(z.plants.length / 12));
      const pts = z.plants.filter((_, k) => k % step === 0).map((p) => ({ id: p.id, x: p.x, z: p.z, y: Math.max(0.1, 0.5 * getSpec(p.type).heightM * Math.max(0.2, gv(p))) }));
      const sT = sunHours(lat, today, pts, occl, space, gv).mean, sS = sunHours(lat, `${today.slice(0, 4)}-06-21`, pts, occl, space, gv).mean;
      const need = Math.max(...species.map((sp) => sunNeed(getSpec(sp).group, getRule(sp).sun)));
      za.sun = { today: sT, summer: sS, need, short: sS < need, species: species.filter((sp) => sunNeed(getSpec(sp).group, getRule(sp).sun) > sS) };
    }
    if (rc && hasWx) {
      const r = rc.slice(ti, ti + 3), ro = z.s!.open ? null : simulateShelter({ ...rcIn!, open: true }).slice(ti, ti + 3);
      za.thermal = { tmin: Math.min(...r.map((x) => x.tmin)), tmax: Math.max(...r.map((x) => x.tmax)), tmaxOpen: ro ? Math.max(...ro.map((x) => x.tmax)) : null, open: !!z.s!.open, model: 'rc' };
    }
    if (!hasWx || !z.plants.length) continue;

    // ---- bilan hydrique FAO-56
    const specs = z.plants.map((p) => ({ p, s: getSpec(p.type) }));
    // Kcb (transpiration) : 0,15 au semis jusqu'à Kc mi-saison − 0,07 (écart usuel Kcb/Kc des tableaux 12 et 17 de FAO-56) ; Ke gère l'évaporation du sol
    const kcbMean = specs.reduce((a, { p, s }) => { const g = growth[p.id].value; return a + 0.15 + Math.max(0, (s.kcMid ?? 1) - 0.07 - 0.15) * Math.min(1, g / 0.6); }, 0) / specs.length;
    const heightMean = specs.reduce((a, { p, s }) => a + s.heightM * Math.max(0.2, growth[p.id].value), 0) / specs.length;
    const zrMax = specs.reduce((a, { s }) => a + (s.rootM ?? 0.4), 0) / specs.length, pDep = specs.reduce((a, { s }) => a + (s.pDep ?? 0.4), 0) / specs.length;
    const eff = IRRIGATION[meta.modeArrosage].eff;
    const zj = journal.filter((j) => j.zoneId === z.id);
    const plantDates = z.plants.map((p) => p.datePlantation).filter(Boolean) as string[];
    const firstPlanted = plantDates.sort().find((d) => d <= today);
    const start = firstPlanted ? [addDays(today, -20), firstPlanted].sort().pop()! : addDays(today, -20);
    za.water = waterBalance({ days: adj, ti, soil: meta.typeSol, area, sheltered, et0Factor: SHELTER[z.kind]?.et0 ?? 1, mode: meta.modeArrosage, kcb: kcbMean, height: heightMean, mulch: meta.paillage ?? 'aucun', zrMax, p: pDep, growth: meanGrowth, startDate: start,
      irrigations: zj.filter((j) => j.type === 'arrosage').map((j) => ({ date: j.date, mm: j.unit === 'mm' ? (j.quantity ?? 0) : ((j.quantity ?? 0) / area) * eff })),
      probes: zj.filter((j) => j.type === 'sonde' && j.quantity != null).map((j) => ({ date: j.date, theta: j.quantity! })) });

    // ---- maladies
    const lastTreat = zj.filter((j) => j.type === 'traitement').map((j) => j.date).sort().pop();
    for (const def of DISEASES) {
      const hostPlants = z.plants.filter((p) => def.hosts.includes(p.type)); if (!hostPlants.length) continue;
      const sd = hostPlants.map((p) => p.datePlantation).filter(Boolean).sort()[0];
      za.diseases.push(evalDisease(def, { days: adj, todayIdx: ti, wets: wx!.wets, today, startDate: sd, lastTreatment: lastTreat }));
    }
    // conseils tirés des sources : l'irrigation sur le feuillage et les plants serrés prolongent l'humectation (UF/IFAS ; Cappaert et Powelson 1990)
    for (const r of za.diseases) if (r.level >= 1) {
      const hosts = z.plants.filter((p) => r.hosts.includes(p.type));
      const crowded = hosts.filter((p) => hosts.some((q) => q !== p && Math.hypot(p.x - q.x, p.z - q.z) < 0.9 * (getSpec(p.type).spacingCm + getSpec(q.type).spacingCm) / 200)).length;
      const tips: string[] = [];
      if (meta.modeArrosage === 'tuyau') tips.push('arrosez au pied et le matin : mouiller le feuillage prolonge l\'humectation');
      if (hosts.length >= 4 && crowded / hosts.length >= 0.2) tips.push('plants serrés, aérez ou éclaircissez');
      if (tips.length) r.detail += ' Conseil : ' + tips.join(' ; ') + '.';
    }
    za.worstRisk = za.diseases.reduce<number>((m, r) => Math.max(m, r.level), 0) as 0 | 1 | 2;
    // ---- ravageurs (degrés-jours)
    for (const pd of PESTS) if (pd.hosts.some((h) => species.includes(h))) za.pests.push(pestStatus(pd, adj, ti, today.slice(0, 4), settings.biofix?.[pd.id]));
    // ---- gel / chaleur sous abri
    for (let i = ti; i <= Math.min(adj.length - 1, ti + 3); i++) {
      const off = species.filter((sp) => { const f = getSpec(sp).frostMin; return f != null && adj[i].tmin < f; });
      if (off.length) { za.frost = { date: adj[i].date, tmin: adj[i].tmin, species: off }; break; }
    }
    if (sheltered) for (let i = ti; i <= Math.min(adj.length - 1, ti + 2); i++) if (adj[i].tmax >= 32) { za.heat = { date: adj[i].date, tmax: adj[i].tmax }; break; }

    // ---- tâches
    const doneToday = (type: string, plantType?: string) => journal.some((j) => j.date === today && j.type === type && (j.zoneId ?? null) === z.id && (!plantType || j.plantType === plantType));
    const w = za.water;
    if (w && !doneToday('arrosage')) {
      const mm = Math.ceil(w.needMm), arrosoirs = Math.max(1, Math.round(w.litres / 10));
      const how = meta.modeArrosage === 'arrosoir' ? `≈ ${arrosoirs} arrosoir(s) de 10 L` : meta.modeArrosage === 'goutte_a_goutte' ? 'à répartir en goutte-à-goutte' : 'au tuyau / aspersion';
      const detail = `≈ ${Math.round(w.litres)} L (${mm} mm), ${how}. ${w.text}`;
      const rainSoon = w.series.slice(0, 3).reduce((a, x) => a + x.rain, 0);
      if (w.status === 'critique' || (w.status === 'arroser' && rainSoon <= 8)) tasks.push({ id: `arroser:${z.id}:${today}`, action: 'arroser', title: `Arroser — ${z.name}`, detail, due: today, urgent: w.status === 'critique', zoneId: z.id, entry: { date: today, type: 'arrosage', zoneId: z.id, quantity: Math.round(w.litres), unit: 'L' } });
      else if (w.waterInDays != null && w.waterInDays >= 1 && w.waterInDays <= 3) { const due = addDays(today, w.waterInDays); tasks.push({ id: `arroser:${z.id}:${due}`, action: 'arroser', title: `Arroser — ${z.name}`, detail, due, urgent: false, zoneId: z.id, entry: { date: due, type: 'arrosage', zoneId: z.id, quantity: Math.round(w.litres), unit: 'L' } }); }
    }
    if (za.frost && !doneToday('protection')) {
      const due = diffDays(za.frost.date, today) > 0 ? addDays(za.frost.date, -1) : today;
      tasks.push({ id: `proteger:${z.id}:gel:${due}`, action: 'proteger', title: `Protéger du gel — ${z.name}`, detail: `${za.frost.tmin.toFixed(0)} °C attendu le ${fmtShort(za.frost.date)} (sensible : ${za.frost.species.map((s) => getSpec(s).name).join(', ')}). Poser un voile d'hivernage ou fermer l'abri.`, due, urgent: true, zoneId: z.id, entry: { date: due, type: 'protection', zoneId: z.id, note: 'Protection antigel' } });
    }
    if (za.heat && !doneToday('protection')) tasks.push({ id: `proteger:${z.id}:chaleur:${za.heat.date}`, action: 'proteger', title: `Aérer / ombrer — ${z.name}`, detail: `${za.heat.tmax.toFixed(0)} °C attendus sous abri le ${fmtShort(za.heat.date)} : ouvrir les aérations${za.thermal?.tmaxOpen != null ? ` (≈ ${za.thermal.tmaxOpen.toFixed(0)} °C une fois ouvert)` : ''}.`, due: za.heat.date, urgent: diffDays(za.heat.date, today) <= 0, zoneId: z.id, entry: { date: za.heat.date, type: 'protection', zoneId: z.id, note: 'Aération / ombrage' } });
    if (w && w.hypoxia > 0 && !doneToday('observation')) tasks.push({ id: `surveiller:${z.id}:hypoxie:${today}`, action: 'surveiller', title: `Excès d'eau — ${z.name}`, detail: `Sol saturé depuis ${w.satDays} jours : suspendez l'arrosage, améliorez le drainage (buttes, planches surélevées) et surveillez le jaunissement.${w.hypoxia === 2 ? ' Risque d\'asphyxie racinaire élevé.' : ''}`, due: today, urgent: w.hypoxia === 2, zoneId: z.id, entry: { date: today, type: 'observation', zoneId: z.id, note: 'Excès d\'eau / asphyxie racinaire' } });
    if (!doneToday('observation')) {
      for (const r of za.diseases) if (r.level === 2) tasks.push({ id: `surveiller:${z.id}:${r.id}:${today}`, action: 'surveiller', title: `Surveiller : ${r.name} — ${z.name}`, detail: r.detail, due: today, urgent: false, zoneId: z.id, entry: { date: today, type: 'observation', zoneId: z.id, note: r.name } });
      for (const pst of za.pests) if (pst.imminent) tasks.push({ id: `surveiller:${z.id}:${pst.id}:${today}`, action: 'surveiller', title: `Ravageur : ${pst.name} — ${z.name}`, detail: `${pst.dd} °j cumulés${pst.next ? ` · prochain : ${pst.next.label}${pst.next.inDays != null ? ` dans ≈ ${pst.next.inDays} j` : ''}` : ''}. ${pst.tip}`, due: today, urgent: false, zoneId: z.id, entry: { date: today, type: 'observation', zoneId: z.id, note: pst.name } });
    }
    for (const sp of species) {
      const spec = getSpec(sp), ps = z.plants.filter((p) => p.type === sp), ripe = ps.filter((p) => growth[p.id].value >= 0.9);
      if (ripe.length && !doneToday('recolte', sp)) tasks.push({ id: `recolter:${z.id}:${sp}:${today}`, action: 'recolter', title: `Récolter ${spec.name} — ${z.name}`, detail: `${ripe.length} plant(s) à maturité (stade ≥ 90 %).`, due: today, urgent: false, zoneId: z.id, plantType: sp, entry: { date: today, type: 'recolte', zoneId: z.id, plantType: sp, unit: 'kg' } });
    }
  }

  // ---- semis échelonnés (calendrier dynamique)
  if (hasWx) {
    const done = new Set<string>();
    for (const p of garden.plants) {
      const spec = getSpec(p.type); if (!spec.successionWeeks || done.has(p.type)) continue; done.add(p.type);
      const cal = calendars[p.type]; if (!cal || !cal.weeks[weekOfDate(today)]) continue;
      const last = journal.filter((j) => (j.type === 'semis' || j.type === 'plantation') && j.plantType === p.type).map((j) => j.date).sort().pop();
      if (last && diffDays(today, last) < spec.successionWeeks * 7) continue;
      const zid = zoneOf(p);
      tasks.push({ id: `semer:${p.type}:${today}`, action: 'semer', title: `Semis échelonné : ${spec.name}`, detail: `Fenêtre favorable maintenant, à renouveler toutes les ${spec.successionWeeks} semaines.`, due: today, urgent: false, zoneId: zid, plantType: p.type, entry: { date: today, type: 'semis', zoneId: zid, plantType: p.type } });
    }
  }

  // ---- cultures planifiées arrivées à échéance
  for (const it of garden.plan ?? []) {
    if (it.date > addDays(today, 2)) continue;
    const spec = getSpec(it.type), abri = it.kind === 'semis-abri';
    tasks.push({ id: `plan:${it.id}`, planId: it.id, action: 'semer', title: `${abri ? 'Semer sous abri' : 'Mettre en place'} : ${it.count} × ${spec.name}`, detail: it.note ?? (abri ? 'Semis prévu au plan de culture.' : 'Plantation prévue au plan de culture.'), due: it.date < today ? today : it.date, urgent: false, zoneId: it.zoneId, plantType: it.type, entry: { date: it.date < today ? today : it.date, type: abri ? 'semis' : 'plantation', zoneId: it.zoneId, plantType: it.type, quantity: it.count } });
  }

  // ---- adaptation aux jours disponibles : les tâches non urgentes sont reportées au prochain jour libre
  const avail = settings.availableDays;
  for (const t of tasks) {
    if (t.urgent || !avail.some(Boolean) || avail[weekday(t.due)]) continue;
    for (let k = 1; k <= 7; k++) { const d = addDays(t.due, k); if (avail[weekday(d)]) { t.shiftedFrom = t.due; t.due = d; t.entry = { ...t.entry, date: d }; break; } }
  }
  const order: Record<TaskAction, number> = { proteger: 0, arroser: 1, surveiller: 2, recolter: 3, semer: 4 };
  tasks.sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : Number(b.urgent) - Number(a.urgent) || order[a.action] - order[b.action]));

  // ---- indice de santé composite (0-100) : moyenne ET valeur la plus faible de 4 sous-indicateurs
  const withPlants = out.filter((z) => z.plantIds.length);
  const eau = withPlants.length && hasWx ? Math.min(...withPlants.filter((z) => z.water).map((z) => { const w = z.water!; return w.dr <= w.raw ? 100 - (w.dr / (w.raw || 1)) * 30 : Math.max(0, 70 - ((w.dr - w.raw) / (w.taw - w.raw || 1)) * 70); }), 100) : 100;
  const wpen = { gel: [20, 35], chaleur: [12, 25], pluie: [8, 15], vent: [8, 15], neige: [15, 25] } as const;
  const meteo = Math.max(0, 100 - alerts.reduce((a, x) => a + wpen[x.type][x.severity - 1], 0));
  const highs = withPlants.reduce((a, z) => a + z.diseases.filter((r) => r.level === 2).length, 0), worst = withPlants.reduce((m, z) => Math.max(m, z.worstRisk), 0);
  const maladies = worst === 2 ? Math.max(15, 45 - (highs - 1) * 10) : worst === 1 ? 75 : 100;
  const spAll = new Set(garden.plants.map((p) => p.type)), fam = new Set([...spAll].map((s) => getSpec(s).family ?? s));
  const diversite = Math.round(100 * (0.6 * Math.min(1, spAll.size / 8) + 0.4 * Math.min(1, fam.size / 5)));
  const parts = { eau: Math.round(eau), meteo: Math.round(meteo), maladies: Math.round(maladies), diversite };
  const vals = Object.values(parts), mean = vals.reduce((a, b) => a + b, 0) / 4;
  const score = garden.plants.length && hasWx ? Math.round(0.5 * mean + 0.5 * Math.min(...vals)) : null;   // sans météo, aucune note : afficher 100 serait une fausse assurance
  const level = score == null ? '—' : score < 25 ? 'À soigner' : score < 50 ? 'Correct' : score < 75 ? 'En forme' : 'Excellent';
  const soilT = hasWx ? soilTemp10(days.map((d) => d.tmean), ti) ?? undefined : undefined;
  const soilT7 = hasWx ? soilTemp10(days.map((d) => d.tmean), Math.min(days.length - 1, ti + 7)) ?? undefined : undefined;   // estimation à 7 jours (utilise la prévision)
  return { ...empty(), soilT, soilT7, hasWeather: hasWx, zones: out, alerts, tasks, growth, forecast: hasWx ? days.slice(ti, ti + 8) : [], health: { score, level, parts } };
}
export { JOURS };
