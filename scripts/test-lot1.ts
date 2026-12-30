// Tests du lot 1 : validation météo, rayonnement, migrations, biofix, rotation. Lancer : npx tsx scripts/test-lot1.ts
import { buildDays, okNum, inFrance } from '../src/agro/weather';
import { migrateRaw, sanitizeGarden, SCHEMA_VERSION } from '../src/lib/io';
import { pestStatus, PESTS } from '../src/agro/models';
import { simulateShelter } from '../src/agronomy/thermal';
import { restYears } from '../src/config/rules';
import { exampleGarden } from '../src/data/exampleGarden';
import { addDays } from '../src/agro/dates';
import type { Day } from '../src/agro/weather';

const assert = (c: boolean, m: string) => { if (!c) { console.error('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };

// --- validation météo
assert(okNum(NaN, 0, 10) === null && okNum(null, 0, 10) === null && okNum('3', 0, 10) === null && okNum(11, 0, 10) === null && okNum(5, 0, 10) === 5, 'okNum filtre NaN/null/texte/hors bornes');
const bad = { time: ['2026-05-01', '2026-05-02', '2026-05-03', '2026-05-04'], temperature_2m_max: [20, null, 15, 90], temperature_2m_min: [10, 5, 18, 0], precipitation_sum: [null, 2, 1, 0],
  et0_fao_evapotranspiration: [NaN, 3, 3, 3], wind_speed_10m_max: [10, 10, 10, 10], snowfall_sum: [0, 0, 0, 0], shortwave_radiation_sum: [18, 20, 99, 10] };
const r = buildDays(bad, { time: [] });
assert(r.days.size === 1 && r.days.has('2026-05-01'), 'jours à températures nulles, absurdes ou tmax < tmin ignorés (reste 1 jour)');
const d1 = r.days.get('2026-05-01')!;
assert(d1.precip === 0 && d1.et0 === 2 && d1.rs === 18, 'précip nulle → 0, ET0 NaN → valeur par défaut, rayonnement valide conservé');
const r2 = buildDays({ ...bad, time: ['2026-05-01', '2026-05-02', '2026-05-03', '2026-05-04'], temperature_2m_max: [20, 21, 22, 23], temperature_2m_min: [10, 10, 10, 10] }, { time: [] });
assert(r2.days.get('2026-05-03')!.rs === undefined, 'rayonnement hors bornes (99 MJ) rejeté');
assert(inFrance(48.85, 2.35) && inFrance(42.0, 9.0) && !inFrance(51.5, 0.1) && !inFrance(40.4, -3.7) && !inFrance(45, 12), 'boîte France : Paris/Corse oui, Londres/Madrid/Italie non');

// --- rayonnement mesuré utilisé par le modèle thermique
const mk = (rs?: number): Day[] => Array.from({ length: 5 }, (_, i) => ({ date: addDays('2026-06-10', i), tmin: 10, tmax: 24, tmean: 17, precip: 0, et0: 4, wind: 10, snow: 0, rh90h: 0, wetH: 0, wetT: null, rhMean: 60, ...(rs != null ? { rs } : {}) }));
const inp = { lat: 47, type: 'tunnel', w: 3, l: 5, h: 1.9, soil: 'limoneux', open: false, etcMm: () => 3 };
const lo = simulateShelter({ ...inp, days: mk(8) }), hi = simulateShelter({ ...inp, days: mk(28) });
assert(hi[4].tmax > lo[4].tmax + 2, `plus de rayonnement mesuré → tunnel plus chaud (${lo[4].tmax.toFixed(1)} → ${hi[4].tmax.toFixed(1)} °C)`);

// --- migrations
assert(migrateRaw({ terrain: {} })?.version === 1, 'fichier sans version migré vers la version 1');
assert(migrateRaw({ version: SCHEMA_VERSION + 1, terrain: {} }) === null, 'fichier d\'une version future refusé (jamais dégradé)');
const g = sanitizeGarden(JSON.parse(JSON.stringify(exampleGarden())));
assert(!!g && g.version === SCHEMA_VERSION && g.plants.length > 100, 'jardin exemple : aller-retour sanitize OK');

// --- biofix
const days: Day[] = Array.from({ length: 150 }, (_, i) => { const d = addDays('2026-01-01', i), t = 4 + i * 0.12; return { date: d, tmin: t - 4, tmax: t + 4, tmean: t, precip: 0, et0: 3, wind: 5, snow: 0, rh90h: 0, wetH: 0, wetT: null, rhMean: 60 }; });
const p = PESTS.find((x) => x.id === 'mouche-chou')!, ti = 120;
const nat = pestStatus(p, days, ti, '2026'), bf = '2026-04-01';
const withBf = pestStatus(p, days, ti, '2026', bf);
assert(nat.dd !== withBf.dd, `biofix modifie le cumul (${nat.dd} → ${withBf.dd} °j)`);
const atBf = pestStatus(p, days, days.findIndex((d) => d.date === bf), '2026', bf);
assert(atBf.dd === Math.round(p.events[0].dd), `le jour du biofix, le cumul vaut le seuil du 1er stade (${atBf.dd} = ${p.events[0].dd})`);
assert(pestStatus(p, days, ti, '2026', '2027-01-01').dd === nat.dd && pestStatus(p, days, ti, '2026', '2025-12-01').dd === nat.dd, 'biofix futur ou hors saison ignoré');

// --- rotation centralisée
assert(restYears('Solanacées') === 3 && restYears('Cucurbitacées') === 2, 'restYears : 3 ans (Solanacées…), 2 ans sinon');

// --- test de la poignée (USDA NRCS) : valeurs croissantes, bornées par flétrissement et capacité au champ
import { handToTheta, HAND_TEST } from '../src/agro/hand';
import { SOILS } from '../src/agro/water';
import { zoneHistory } from '../src/plan/history';
for (const soil of ['sableux', 'limoneux', 'argileux', 'humifere'] as const) {
  const v = HAND_TEST.map((h) => handToTheta(h.id, soil)), s = SOILS[soil];
  assert(v.every((x, i) => i === 0 || x > v[i - 1]) && v[0] > s.wp * 100 && v[3] < s.fc * 100 && v[4] > s.fc * 100, `poignée (${soil}) : ${v.join(' < ')} % entre flétrissement ${s.wp * 100} et capacité ${s.fc * 100}`);
}
assert(handToTheta('boule', undefined) === handToTheta('boule', 'limoneux'), 'poignée sans type de sol : limoneux par défaut');

// --- archivage : exclu du jardin vivant, compté pour la rotation (sauf échec)
const eg = exampleGarden(), tom = eg.plants.find((q) => q.type === 'tomate')!;
const arch = { ...eg, plants: eg.plants.filter((q) => q.id !== tom.id), archive: [{ id: tom.id, type: 'tomate', zoneId: (tom.parentId ?? 'ground'), datePlantation: '2026-05-01', dateFin: '2026-10-01', statut: 'termine' as const }] };
const fam = (g: typeof eg) => [...(zoneHistory(g, 2027).get(tom.parentId ?? 'ground')?.get(2026) ?? [])];
assert(fam(arch).includes('Solanacées'), 'culture terminée : la famille reste dans l\'historique de rotation');
const fail = { ...arch, plants: arch.plants.filter((q) => q.type !== 'tomate' && q.type !== 'tomate-cerise'), archive: [{ ...arch.archive[0], statut: 'echec' as const }] };
assert(!fam(fail).includes('Solanacées'), 'échec de levée : ne compte pas pour la rotation');
const rt = sanitizeGarden(JSON.parse(JSON.stringify(arch)));
assert(rt?.archive?.length === 1 && rt.archive[0].statut === 'termine', 'archive conservée à l\'export / import');

// --- précocité et calendrier .ics
import { growthOf } from '../src/agro/engine';
import { getSpec } from '../src/config/catalog';
import { buildIcs } from '../src/lib/ics';
{
  const sp = getSpec('tomate'), base = { id: 'a', type: 'tomate', x: 0, z: 0, growth: 0.1, datePlantation: '2026-04-01' } as any;
  const dd: Day[] = Array.from({ length: 100 }, (_, i) => ({ date: addDays('2026-04-01', i), tmin: 12, tmax: 26, tmean: 19, precip: 0, et0: 4, wind: 5, snow: 0, rh90h: 0, wetH: 0, wetT: null, rhMean: 60 }));
  const n = growthOf(base, sp, dd, 60, true), pr = growthOf({ ...base, precocite: 'precoce' }, sp, dd, 60, true), ta = growthOf({ ...base, precocite: 'tardive' }, sp, dd, 60, true);
  assert(pr.value > n.value && n.value > ta.value && n.value < 1, `précocité : précoce ${pr.value.toFixed(2)} > mi-saison ${n.value.toFixed(2)} > tardive ${ta.value.toFixed(2)}`);
  assert(!n.eta || !pr.eta || pr.eta <= n.eta, 'précocité : récolte estimée plus tôt pour une variété précoce');
  const g2 = sanitizeGarden(JSON.parse(JSON.stringify({ ...eg, plants: [{ ...base, precocite: 'precoce', variete: ' Marmande ' }, { ...base, id: 'b', precocite: 'nimporte' }] })))!;
  assert(g2.plants[0].precocite === 'precoce' && g2.plants[0].variete === 'Marmande' && g2.plants[1].precocite === undefined, 'précocité / variété conservées à l\'import, valeur invalide rejetée');
}
{
  const g3 = { ...exampleGarden(), name: 'Mon, jardin; test', plan: [{ id: 'p1', type: 'tomate', zoneId: 'ground', date: '2027-03-15', count: 6, kind: 'semis-abri' as const, note: 'ligne\nsuivante' }, { id: 'p0', type: 'tomate', zoneId: 'ground', date: '2020-01-01', count: 1, kind: 'plantation' as const }] };
  const { text, count } = buildIcs({ garden: g3, today: '2026-12-26', etas: [{ type: 'carotte', zoneId: 'ground', date: '2027-06-10', count: 20 }, { type: 'carotte', zoneId: 'ground', date: '2025-06-10', count: 2 }] });
  const lines = text.split('\r\n');
  assert(count === 2 && text.startsWith('BEGIN:VCALENDAR\r\n') && text.endsWith('END:VCALENDAR\r\n'), 'ics : 2 événements futurs (les passés sont ignorés), CRLF, structure VCALENDAR');
  assert(text.includes('DTSTART;VALUE=DATE:20270315') && text.includes('DTEND;VALUE=DATE:20270316'), 'ics : événements sur la journée (DTEND = lendemain)');
  assert(lines.every((l) => new TextEncoder().encode(l).length <= 75) && text.includes('ligne\\nsuivante'.replace('\\n', '\\n')) , 'ics : lignes ≤ 75 octets, retours à la ligne échappés');
  assert(text.includes('X-WR-CALNAME:Mon\\, jardin\\; test'), 'ics : virgules et points-virgules échappés');
  assert(new Set(text.match(/UID:[^\r]+/g)).size === 2, 'ics : identifiants uniques et stables');
}

// --- semis direct : température du sol vs minimum de germination
import { GERM_MIN_C, sowVerdict } from '../src/agronomy/germination';
import { computeAgro as ca2, DEFAULT_SETTINGS as DS2 } from '../src/agro/engine';
{
  const ids = Object.keys(GERM_MIN_C);
  assert(ids.every((id) => getSpec(id).id === id), `germination : les ${ids.length} identifiants existent au catalogue`);
  assert(GERM_MIN_C.tomate === 10 && GERM_MIN_C.carotte === 4.4 && GERM_MIN_C.salade === 0 && GERM_MIN_C.haricot === 15.6 && GERM_MIN_C.courgette === 18.3, 'germination : conversions °F → °C (50→10, 40→4,4, 32→0, 60→15,6, 65→18,3)');
  assert(sowVerdict(14, 10) === 'favorable' && sowVerdict(11, 10) === 'limite' && sowVerdict(9.9, 10) === 'froid', 'verdicts : ≥ min+3 favorable, ≥ min limite, < min froid');
  const days2: Day[] = Array.from({ length: 40 }, (_, i) => ({ date: addDays('2026-04-01', i), tmin: 2 + i * 0.3, tmax: 10 + i * 0.3, tmean: 6 + i * 0.3, precip: 0, et0: 2, wind: 5, snow: 0, rh90h: 0, wetH: 0, wetT: null, rhMean: 60 }));
  const wx: any = { lat: 47, lon: 2, fetchedAt: Date.now(), today: '2026-04-20', days: days2, wets: [] };
  const r2 = ca2(exampleGarden(), wx, DS2, '2026-04-20', {});
  assert(r2.soilT != null && r2.soilT7 != null && r2.soilT7 > r2.soilT, `sol estimé ${r2.soilT?.toFixed(1)} °C → ${r2.soilT7?.toFixed(1)} °C dans 7 jours (réchauffement printanier)`);
}

// --- icônes de cultures (Open Crop Icons, CC0)
import { CROP_ICON } from '../src/lib/cropIcons';
import { existsSync, readFileSync } from 'node:fs';
{
  const ids = Object.keys(CROP_ICON);
  assert(ids.every((id) => getSpec(id).id === id), `icônes : ${ids.length} cultures mappées, toutes présentes au catalogue`);
  assert(Object.values(CROP_ICON).every((f) => existsSync(`public/crop-icons/${f}.svg`) && readFileSync(`public/crop-icons/${f}.svg`, 'utf8').startsWith('<svg')), 'icônes : tous les fichiers SVG existent');
}

// --- audit : pas de note de santé sans météo ; garde-fous
{
  const noWx = ca2(exampleGarden(), null as any, DS2, '2026-04-20', {});
  assert(noWx.health.score === null, 'sans météo : pas de note de santé (ni faux « 100 »)');
}
