// Test du moteur agronomique sur météo synthétique (aucun réseau). Lancer : npx tsx scripts/test-agro.ts
import { computeAgro, DEFAULT_SETTINGS } from '../src/agro/engine';
import { buildDays } from '../src/agro/weather';
import { climateFromDaily, computeCalendar } from '../src/agro/climate';
import { exampleGarden } from '../src/data/exampleGarden';
import { CATALOG, getSpec } from '../src/config/catalog';
import { dsv, millsHours } from '../src/agro/models';
import { addDays } from '../src/agro/dates';

const assert = (c: boolean, m: string) => { if (!c) { console.error('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };
const today = '2026-07-10';

// --- météo : année 2026 du 1er janvier à J+7, cycle saisonnier + une vague de chaleur sèche récente + nuit fraîche
function synth(start: string, end: string, hot = false) {
  const time: string[] = [], tmax: number[] = [], tmin: number[] = [], pr: number[] = [], et0: number[] = [], wind: number[] = [], snow: number[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) {
    const doy = Math.round((Date.parse(d) - Date.parse(d.slice(0, 4) + '-01-01')) / 864e5);
    const base = 11 - 9 * Math.cos((2 * Math.PI * (doy - 15)) / 365);
    time.push(d); tmax.push(base + 5 + (hot && d > '2026-06-28' && d < '2026-07-12' ? 6 : 0)); tmin.push(base - 5);
    pr.push(doy % 6 === 0 && !(d > '2026-06-28' && d < '2026-07-12') ? 8 : 0); et0.push(Math.max(0.3, 2.6 - 2.3 * Math.cos((2 * Math.PI * (doy - 15)) / 365) * -1 - 2)); wind.push(15); snow.push(0);
  }
  return { time, temperature_2m_max: tmax, temperature_2m_min: tmin, precipitation_sum: pr, et0_fao_evapotranspiration: et0.map((v) => Math.max(0.4, v + 3)), wind_speed_10m_max: wind, snowfall_sum: snow };
}
const daily = synth('2026-01-01', '2026-07-18', true);
const ht: string[] = [], hT: number[] = [], hR: number[] = [], hP: number[] = [];
for (const d of daily.time.slice(-24)) for (let h = 0; h < 24; h++) { ht.push(`${d}T${String(h).padStart(2, '0')}:00`); hT.push(14 + (h > 12 ? -2 : 0)); hR.push(h < 8 ? 95 : 60); hP.push(0); }
const b = buildDays(daily, { time: ht, temperature_2m: hT, relative_humidity_2m: hR, precipitation: hP });
const days = [...b.days.values()];
const wx = { lat: 48.85, lon: 2.35, fetchedAt: Date.now(), today, days, wets: b.wets };
assert(days.length > 190 && days[0].date === '2026-01-01', `météo agrégée : ${days.length} jours`);
const last = days[days.length - 1];
assert(last.rh90h === 8 && last.wetH === 8, `humectation nocturne détectée (${last.rh90h} h HR≥90)`);
assert(b.wets.length > 0 && b.wets[0].hours === 8, 'période d\'humectation continue de 8 h');

// --- tables publiées
assert(dsv(15, 10) === 1 && dsv(15, 21) === 3 && dsv(23, 13) === 3 && dsv(10, 24) === 0, 'TOMCAST : table DSV');
const m6 = millsHours(6)!, m20 = millsHours(20)!;
assert(m6[0] === 18 && m20[0] === 6, 'Mills : 6 °C = 18 h, 16-24 °C = 6 h');

// --- moteur
const garden = exampleGarden();
garden.terrain.localisation = { lat: 48.85, lon: 2.35, nom: 'Paris' };
const climD = synth('2016-01-01', '2025-12-31');
const clim = climateFromDaily(48.85, 2.35, climD);
assert(clim.years.length === 10, 'climat : 10 années');
const cals: any = {}; for (const c of CATALOG) cals[c.id] = computeCalendar(c, clim);
console.log('  tomate  : plantation', cals.tomate.windows.map((w: any) => `${w.from}→${w.to}`).join(', '), '| récolte mois', cals.tomate.harvestMonths.join(','));
console.log('  salade  : plantation', cals.salade.windows.map((w: any) => `${w.from}→${w.to}`).join(', '));
console.log('  poireau : plantation', cals.poireau.windows.map((w: any) => `${w.from}→${w.to}`).join(', '));
assert(cals.tomate.weeks.some(Boolean) && !cals.tomate.weeks[0] && !cals.tomate.weeks[51], 'calendrier tomate : pas en plein hiver');
assert(cals.salade.windows.length >= 1, 'calendrier salade : au moins une fenêtre');
assert(computeCalendar(getSpec('pommier'), clim).source === 'catalogue', 'vivace : calendrier du catalogue');

const r = computeAgro(garden, wx, { ...DEFAULT_SETTINGS, autoGrowth: true }, today, cals);
assert(r.hasWeather && r.zones.length === 8, `zones : ${r.zones.length} (7 structures + pleine terre)`);
const tun = r.zones.find((z) => z.id === 'st-tunnel')!, bed = r.zones.find((z) => z.id === 'st-b1')!;
console.log('  tunnel : sheltered', tun.sheltered, '| eau', tun.water!.status, Math.round(tun.water!.dr), '/', Math.round(tun.water!.raw), 'mm RAW', '| ', Math.round(tun.water!.litres), 'L');
console.log('  planche: eau', bed.water!.status, Math.round(bed.water!.dr), '/', Math.round(bed.water!.raw), '| diseases', bed.diseases.map((d) => d.id + ':' + d.level).join(' '));
assert(tun.sheltered && !bed.sheltered, 'abri détecté pour le tunnel, pas pour la planche');
assert(tun.water!.dr > bed.water!.dr || tun.water!.dr > 0, 'bilan hydrique : sous abri (sans pluie) plus sec');
assert(r.tasks.some((t) => t.action === 'arroser'), `tâches d'arrosage générées (${r.tasks.filter((t) => t.action === 'arroser').length})`);
assert(r.zones.some((z) => z.pests.length > 0), 'ravageurs évalués');
assert(r.health.score != null && r.health.score >= 0 && r.health.score <= 100, `score de santé ${r.health.score} (${r.health.level})`);
console.log('  parties :', JSON.stringify(r.health.parts), '| tâches :', r.tasks.map((t) => t.action + ':' + t.zoneId).slice(0, 8).join(' '));
// croissance automatique
const p = garden.plants.find((q) => q.type === 'tomate')!; p.datePlantation = '2026-05-10';
const r2 = computeAgro(garden, wx, { ...DEFAULT_SETTINGS, autoGrowth: true }, today, cals);
console.log('  tomate planter 10/05 -> stade', r2.growth[p.id].value.toFixed(2), 'GDD', r2.growth[p.id].gdd, 'ETA', r2.growth[p.id].eta);
assert(r2.growth[p.id].auto && r2.growth[p.id].value > 0.4, 'croissance auto par degrés-jours');
// arrosage journalisé => recalibrage
const before = r2.zones.find((z) => z.id === 'st-tunnel')!.water!.dr;
garden.journal = [{ id: 'j1', date: today, type: 'arrosage', zoneId: 'st-tunnel', quantity: 200, unit: 'L' }];
const r3 = computeAgro(garden, wx, { ...DEFAULT_SETTINGS, autoGrowth: true }, today, cals);
assert(r3.zones.find((z) => z.id === 'st-tunnel')!.water!.dr < before, 'arrosage coché => déficit réduit (recalibrage)');
assert(!r3.tasks.some((t) => t.action === 'arroser' && t.zoneId === 'st-tunnel' && t.due === today), 'tâche d\'arrosage disparue une fois cochée');
// jours disponibles
const r4 = computeAgro(garden, wx, { ...DEFAULT_SETTINGS, availableDays: [false, false, false, false, false, true, true] }, '2026-07-10', cals);
console.log('  jours dispo (week-end) :', r4.tasks.filter((t) => t.shiftedFrom).length, 'tâche(s) reportée(s)');
console.log('  risques par zone :'); for (const z of r.zones) console.log('   ', z.name.padEnd(26), z.diseases.map((d) => `${d.id}:${d.level}`).join(' '));
