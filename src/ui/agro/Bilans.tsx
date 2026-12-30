import { useMemo, useState } from 'react';
import { CropIcon } from '../CropIcon';
import { useStore } from '../../store';
import { computeBilan } from '../../agro/bilan';
import { readScores } from '../../agro/runtime';
import { MONTHS_FR } from '../../agro/dates';
import { getSpec } from '../../config/catalog';
import { Card, H } from './bits';

export function BilansTab() {
  const { garden, wx, climate } = useStore();
  const now = new Date(), [year, setYear] = useState(now.getFullYear()), [month, setMonth] = useState(now.getMonth() + 1);
  const scores = useMemo(() => readScores(), [garden, wx]);
  const b = useMemo(() => computeBilan(garden, wx, climate, scores, year, month), [garden, wx, climate, scores, year, month]);
  const spark = Object.entries(scores).filter(([d]) => +d.slice(0, 4) === year && (month === 0 || +d.slice(5, 7) === month)).sort();
  const sel = 'h-10 rounded-lg border border-slate-300 bg-white px-2 font-semibold';
  return (
    <div>
      <div className="flex gap-2">
        <select className={sel} value={month} onChange={(e) => setMonth(+e.target.value)}><option value={0}>Année entière</option>{MONTHS_FR.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select>
        <select className={sel} value={year} onChange={(e) => setYear(+e.target.value)}>{[0, 1, 2].map((k) => <option key={k} value={now.getFullYear() - k}>{now.getFullYear() - k}</option>)}</select>
      </div>
      <H>Bilan {b.label}</H>
      <div className="grid grid-cols-2 gap-2">
        <Card><p className="text-xs font-bold uppercase text-slate-500">Récoltes</p><p className="text-2xl font-black">{b.totalKg.toFixed(1)} kg</p></Card>
        <Card><p className="text-xs font-bold uppercase text-slate-500">Eau apportée</p><p className="text-2xl font-black">{b.waterL} L</p>{b.savedL != null && <p className="text-xs text-sky-700">≈ {b.savedL} L économisés vs arrosage systématique (2 mm/j, estimation)</p>}</Card>
        <Card><p className="text-xs font-bold uppercase text-slate-500">Santé moyenne</p><p className="text-2xl font-black">{b.scoreAvg ?? '—'}</p>{b.scoreMin != null && <p className="text-xs text-slate-500">minimum {b.scoreMin}</p>}</Card>
        <Card><p className="text-xs font-bold uppercase text-slate-500">Actions au carnet</p><p className="text-2xl font-black">{Object.values(b.counts).reduce((a, c) => a + c, 0)}</p></Card>
      </div>
      {spark.length > 1 && <Card className="mt-2"><p className="mb-1 text-xs font-bold uppercase text-slate-500">Score quotidien</p>
        <svg viewBox="0 0 300 60" className="w-full"><polyline fill="none" stroke="#65a30d" strokeWidth="2" points={spark.map(([, v], i) => `${(i / (spark.length - 1)) * 300},${58 - (v / 100) * 56}`).join(' ')} /></svg></Card>}
      {b.harvests.length > 0 && <><H>Récoltes par culture</H><Card><ul className="text-sm">{b.harvests.map((h) => <li key={h.plantType} className="flex justify-between py-0.5"><span><CropIcon id={h.plantType} /> {getSpec(h.plantType).name}</span><b>{h.kg.toFixed(1)} kg</b></li>)}</ul></Card></>}
      {b.records.length > 0 && <><H>Records météo</H><Card><ul className="space-y-1 text-sm">{b.records.map((r) => <li key={r.label}><b>{r.label}</b> : {r.value}{r.note && <span className="block text-xs text-slate-500">{r.note}</span>}</li>)}</ul></Card></>}
      {!wx && <p className="mt-2 text-xs text-slate-500">Les records météo et l'estimation d'eau économisée nécessitent une localisation.</p>}
    </div>
  );
}
