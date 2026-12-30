import { sunAt, dayLength, extraterrestrial, hargreavesRs, declination, doyOf } from '../src/agronomy/solar';
import { computeGDD, soilTemp10 } from '../src/agronomy/gdd';
import { sunHours } from '../src/agronomy/shade';
import { simulateShelter } from '../src/agronomy/thermal';
let fail = 0; const ok = (c: boolean, m: string) => { console.log(c ? 'ok  ' : 'FAIL', m); if (!c) fail++; };
const deg = (r: number) => (r * 180) / Math.PI;
// solstice d'été à 48,85° N : déclinaison 23,4°, élévation méridienne 64,6°, durée du jour ≈ 16 h 10
ok(Math.abs(deg(declination(doyOf('2026-06-21'))) - 23.44) < 0.4, 'déclinaison au solstice ≈ 23,4°');
ok(Math.abs(deg(sunAt(48.85, doyOf('2026-06-21'), 12).elev) - 64.6) < 0.6, 'élévation méridienne 21 juin à Paris ≈ 64,6°');
ok(Math.abs(deg(sunAt(48.85, doyOf('2026-06-21'), 12).az) - 180) < 0.5, 'midi solaire : soleil au sud');
ok(sunAt(48.85, doyOf('2026-06-21'), 8).az < Math.PI, 'matin : soleil à l\'est');
ok(Math.abs(dayLength(48.85, doyOf('2026-06-21')).hours - 16.2) < 0.3, 'jour le plus long ≈ 16,2 h');
ok(Math.abs(extraterrestrial(48.85, doyOf('2026-06-21')) - 41.5) < 1.5, `Ra 21 juin ≈ 41,5 MJ/m²/j (${extraterrestrial(48.85, 172).toFixed(1)})`);
ok(hargreavesRs(40, 12, 26) < 0.75 * 40, 'Hargreaves borné par Rso');
// GDD plafonnés
ok(computeGDD(10, 40, 10, 30) === 10, 'GDD : Tmax plafonnée à 30 °C -> 10');
ok(computeGDD(2, 8, 10, 30) === 0, 'GDD : jamais négatif');
ok(computeGDD(4, 20, 10, 30) === 5, 'GDD : Tmin relevée à la base (4 -> 10)');
ok(Math.abs(soilTemp10([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 11], 10)! - 1) < 1e-9, 'sol : moyenne glissante de 11 jours');
// ombrage
const plain = { id: 's', type: 'tunnel' as const, name: 't', x: 0, z: -5, rotation: 0, width: 3, length: 6, height: 2 };
const pt = [{ x: 0, z: 0, y: 0.3 }];
const open = sunHours(48.85, '2026-06-21', pt, [], [], () => 1).mean;
ok(Math.abs(open - dayLength(48.85, 172).hours) < 0.6, `terrain dégagé : ${open.toFixed(1)} h de soleil`);
const wall = { id: 'w', type: 'glasshouse' as const, name: 'g', x: 0, z: 1.2, rotation: 0, width: 8, length: 0.2, height: 3 };
const sh = sunHours(48.85, '2026-12-21', [{ x: 0, z: 0.0, y: 0.3 }], [wall], [], () => 1).mean;
const sh0 = sunHours(48.85, '2026-12-21', [{ x: 0, z: 0.0, y: 0.3 }], [], [], () => 1).mean;
ok(sh < sh0 * 0.95 && sh > sh0 * 0.5, `ombre d'une serre au sud en hiver : ${sh0.toFixed(1)} h -> ${sh.toFixed(1)} h (la couverture laisse passer 91 %)`);
const northOf = sunHours(48.85, '2026-12-21', [{ x: 0, z: -3, y: 0.3 }], [{ ...wall, z: 0, type: 'bed', height: 2.5 }], [], () => 1).mean;
ok(northOf < 2, `derrière un mur opaque au sud (côté nord) : ${northOf.toFixed(1)} h en décembre... côté nord du mur`);
// abri : journée d'été ensoleillée
const days = Array.from({ length: 6 }, (_, i) => ({ date: `2026-07-0${i + 1}`, tmin: 12, tmax: 27, tmean: 19.5, precip: 0, et0: 5, wind: 10, snow: 0, rh90h: 0, wetH: 0, wetT: null, rhMean: 60 }));
const geo = { days, lat: 48.85, type: 'tunnel', w: 3, l: 6, h: 1.8, soil: 'limoneux', etcMm: () => 3.5 };
const closed = simulateShelter({ ...geo, open: false })[5], op = simulateShelter({ ...geo, open: true })[5];
console.log(`tunnel fermé : ${closed.tmin.toFixed(1)} / ${closed.tmax.toFixed(1)} °C ; ouvert : ${op.tmin.toFixed(1)} / ${op.tmax.toFixed(1)} °C (dehors 12 / 27)`);
ok(closed.tmax > 27 + 5 && closed.tmax < 27 + 25, 'tunnel fermé : pic nettement plus chaud que dehors');
ok(op.tmax < closed.tmax - 5 && op.tmax < 27 + 10, 'tunnel ouvert : pic réduit');
ok(closed.tmin >= 12 && closed.tmin < 12 + 7, `nuit : +${(closed.tmin - 12).toFixed(1)} K (inertie du sol)`);
const winter = days.map((d) => ({ ...d, date: d.date.replace('-07-', '-01-'), tmin: -4, tmax: 4, tmean: 0, et0: 0.5 }));
const w = simulateShelter({ ...geo, days: winter, open: false, etcMm: () => 0.3 })[5];
console.log(`hiver, dehors -4 / 4 : tunnel ${w.tmin.toFixed(1)} / ${w.tmax.toFixed(1)}`);
ok(w.tmin > -4 && w.tmin < 0.5, 'gel : le tunnel fermé protège de quelques degrés seulement');
// bilan hydrique à double coefficient
import { waterBalance } from '../src/agro/water';
const mk = (rain: (i: number) => number) => Array.from({ length: 20 }, (_, i) => ({ date: `2026-06-${String(i + 1).padStart(2, '0')}`, tmin: 12, tmax: 26, tmean: 19, precip: rain(i), et0: 4.5, wind: 10, snow: 0, rh90h: 0, wetH: 0, wetT: null, rhMean: 60 }));
const base = { ti: 14, soil: 'limoneux' as const, area: 4, sheltered: false, et0Factor: 1, mode: 'arrosoir' as const, kcb: 0.5, height: 0.4, zrMax: 0.5, p: 0.4, growth: 0.5, startDate: '2026-06-01', irrigations: [{ date: '2026-06-03', mm: 15 }], probes: [] };
const dry = mk(() => 0);
const w0 = waterBalance({ ...base, days: dry }), wp = waterBalance({ ...base, days: dry, mulch: 'organique' }), wq = waterBalance({ ...base, days: dry, mulch: 'plastique' });
ok(wp.dr < w0.dr && wq.dr < wp.dr, `paillage : épuisement ${w0.dr.toFixed(0)} > ${wp.dr.toFixed(0)} > ${wq.dr.toFixed(0)} mm`);
ok(w0.ke >= 0 && w0.ke <= 1.25 - w0.kcb + 1e-9, `Ke borné par Kcmax - Kcb (${w0.ke.toFixed(2)})`);
const wet = waterBalance({ ...base, days: mk((i) => (i >= 7 && i <= 14 ? 12 : 0)) });
ok(wet.hypoxia >= 1 && wet.satDays >= 3, `8 jours de pluie : asphyxie racinaire niveau ${wet.hypoxia} (${wet.satDays} j de sol saturé)`);
ok(w0.hypoxia === 0, 'temps sec : pas d\'alerte');
console.log(fail ? `${fail} FAIL` : 'agronomy OK'); process.exit(fail ? 1 : 0);
