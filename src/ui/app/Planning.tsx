import { useMemo, useState } from 'react';
import { CropIcon } from '../CropIcon';
import { CropOptions, CropGrid } from './CropPicker';
import { Check, Sparkles, Trash2 } from 'lucide-react';
import { useStore } from '../../store';
import { CATALOG, getSpec } from '../../config/catalog';
import { ROT_LABEL } from '../../config/rules';
import { MONTHS_FR, fmtShort, todayIso } from '../../agro/dates';
import { evalLayout } from '../../plan/layout';
import { rotationAdvice } from '../../plan/history';
import { freeArea, needFor } from '../../plan/schedule';
import { Card, Pill, Primary, Title } from './ui';

const CROPS = CATALOG.filter((c) => c.category !== 'arbre');
export const zoneName = (g: { structures: Array<{ id: string; name: string }>; verger?: unknown }, id: string) => (id === 'ground' ? 'Pleine terre' : id === 'verger' ? 'Verger' : g.structures.find((s) => s.id === id)?.name ?? '—');

export function PlanningTab() {
  const s = useStore(), g = s.garden, today = s.agro.today || todayIso(), year = +today.slice(0, 4);
  const report = useMemo(() => evalLayout(g, year), [g, year]);
  const rot = useMemo(() => rotationAdvice(g, year, CROPS.filter((c) => !c.perennial).map((c) => c.id)), [g, year]);
  const [crop, setCrop] = useState('tomate'), [kg, setKg] = useState(20);
  const need = needFor(crop, kg), free = freeArea(g);
  const plan = [...(g.plan ?? [])].sort((a, b) => (a.date < b.date ? -1 : 1));
  const byMonth = plan.reduce<Record<string, typeof plan>>((m, it) => { (m[it.date.slice(0, 7)] ??= []).push(it); return m; }, {});
  const nm = (t: string) => getSpec(t).name;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <Primary onClick={() => { s.setOptWish({}); s.openSheet('optimiser'); }}><Sparkles size={18} />Optimiser le jardin</Primary>
        <Pill className="bg-white shadow-sm" onClick={() => s.openSheetArg('planAdd', '')}>+ Planifier une culture</Pill>
      </div>

      <Card>
        <Title>🗓️ Plan de la saison</Title>
        {plan.length === 0 ? <p className="text-slate-600">Rien de planifié. Ajoutez une culture : l'app propose les dates de semis sous abri, de mise en place et les successions.</p> :
          Object.entries(byMonth).map(([m, items]) => (
            <div key={m} className="mb-3"><p className="mb-1 text-xs font-extrabold uppercase tracking-wide text-slate-500">{MONTHS_FR[+m.slice(5) - 1]} {m.slice(0, 4)}</p>
              <ul className="divide-y divide-slate-100">{items.map((it) => (
                <li key={it.id} className="flex items-center gap-2 py-2">
                  <span className="text-xl"><CropIcon id={it.type} /></span>
                  <div className="min-w-0 flex-1 text-sm"><p className="font-bold">{it.kind === 'semis-abri' ? 'Semis sous abri' : 'Mise en place'} · {it.count} × {nm(it.type)}</p><p className="text-slate-500">{fmtShort(it.date)} · {zoneName(g, it.zoneId)}{it.note ? ` · ${it.note}` : ''}</p></div>
                  <button aria-label="Fait" onClick={() => s.applyPlan(it.id, true)} className="rounded-full bg-lime-100 p-2 text-lime-800"><Check size={16} /></button>
                  <button aria-label="Retirer du plan" onClick={() => s.removePlan(it.id)} className="p-2 text-slate-400"><Trash2 size={16} /></button>
                </li>))}</ul></div>))}
        <p className="text-xs text-slate-500">« Fait » ajoute les plants au jardin (mise en place) et note l'action dans le carnet. Les étapes du jour apparaissent aussi dans « À faire aujourd'hui ».</p>
      </Card>

      <Card>
        <Title>🔄 Rotation des cultures</Title>
        {rot.length === 0 ? <p className="text-slate-600">Pas encore d'historique : la rotation se construit à partir des plantes et des semis/plantations du carnet.</p> :
          <div className="space-y-3">{rot.map((r) => (
            <div key={r.zoneId} className="rounded-3xl bg-[#f6f6ef] p-3 text-sm">
              <p className="text-base font-extrabold">{r.name}</p>
              <p className="text-slate-600">{r.last.map((l) => `${l.year} : ${l.families.join(', ')}`).join(' · ')}</p>
              {r.avoid.length > 0 && <p className="mt-1">🚫 À éviter la saison prochaine : <b>{r.avoid.join(', ')}</b></p>}
              {r.nextGroup && <p>➡️ Groupe conseillé : <b>{ROT_LABEL[r.nextGroup]}</b></p>}
              {r.suggestions.length > 0 && <p className="mt-1 flex flex-wrap gap-1">{r.suggestions.map((id) => <span key={id} className="rounded-full bg-white px-2.5 py-1 font-semibold"><CropIcon id={id} /> {nm(id)}</span>)}</p>}
            </div>))}</div>}
        <p className="mt-2 text-xs text-slate-500">Cycle : légumes-fruits → racines → légumineuses → feuilles. Repos de 3 ans pour solanacées, crucifères, alliacées et ombellifères, 2 ans pour les autres.</p>
      </Card>

      <Card>
        <Title right={<b className={report.score >= 75 ? 'text-lime-700' : report.score >= 50 ? 'text-amber-700' : 'text-rust'}>{report.score}/100</b>}>🤝 Associations de plantes</Title>
        {report.bad.length === 0 && report.good.length === 0 && report.rotationBad.length === 0 && <p className="text-slate-600">Aucune association remarquable dans votre jardin actuel.</p>}
        <ul className="space-y-1.5 text-sm">
          {report.bad.map((b, i) => <li key={'b' + i} className="rounded-2xl bg-red-50 px-3 py-2 text-red-800">⚠️ {nm(b.a)} et {nm(b.b)} se gênent ({b.zoneName})</li>)}
          {report.rotationBad.map((b, i) => <li key={'r' + i} className="rounded-2xl bg-amber-50 px-3 py-2 text-amber-900">🔄 {b.family} déjà cultivées récemment ici ({b.zoneName})</li>)}
          {report.good.map((b, i) => <li key={'g' + i} className="rounded-2xl bg-lime-50 px-3 py-2 text-lime-900">✅ {nm(b.a)} et {nm(b.b)} s'entraident ({b.zoneName})</li>)}
          {report.shelterTotal > 0 && report.shelterOk < report.shelterTotal && <li className="rounded-2xl bg-amber-50 px-3 py-2 text-amber-900">❄️ {report.shelterTotal - report.shelterOk} plant(s) frileux hors abri</li>}
        </ul>
        {(report.bad.length > 0 || report.shelterOk < report.shelterTotal) && <Pill className="mt-3" onClick={() => { s.setOptWish({}); s.openSheet('optimiser'); }}><Sparkles size={14} />Corriger avec l'optimiseur</Pill>}
        <p className="mt-2 text-xs text-slate-500">Associations traditionnelles du jardinage : à prendre comme des conseils, pas comme des règles absolues.</p>
      </Card>

      <Card>
        <Title>🧺 Planificateur de besoins</Title>
        <p className="mb-2 text-slate-600">Combien planter pour récolter ce dont vous avez besoin ?</p>
        <div className="grid grid-cols-2 gap-2">
          <select value={crop} onChange={(e) => setCrop(e.target.value)} className="h-11 rounded-xl border border-slate-300 bg-white px-2"><CropOptions list={CROPS} /></select>
          <label className="flex h-11 items-center gap-2 rounded-xl border border-slate-300 bg-white px-3"><input inputMode="decimal" value={kg} onChange={(e) => setKg(Math.max(0, parseFloat(e.target.value.replace(',', '.')) || 0))} className="w-full outline-none" /><span className="text-slate-500">kg</span></label>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2 text-center text-sm">
          <div className="rounded-2xl bg-cream p-2"><b className="block text-xl">{need.plants}</b>plants</div>
          <div className="rounded-2xl bg-cream p-2"><b className="block text-xl">{need.areaM2.toFixed(1)}</b>m² nécessaires</div>
          <div className={`rounded-2xl p-2 ${need.areaM2 <= free ? 'bg-lime-100' : 'bg-red-100'}`}><b className="block text-xl">{free.toFixed(0)}</b>m² libres</div>
        </div>
        <p className="mt-2 text-sm text-slate-600">{need.areaM2 <= free ? '✅ La place est suffisante.' : '⚠️ Pas assez de place : agrandissez le jardin ou réduisez la quantité.'} Rendement moyen : {(need.harvestKg / need.plants).toFixed(2)} kg par plant.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Pill onClick={() => s.openSheetArg('planAdd', crop + '|' + need.plants)}>Planifier {need.plants} plants</Pill>
          <Pill onClick={() => { const cur: Record<string, number> = {}; g.plants.filter((p) => p.area !== 'verger').forEach((p) => (cur[p.type] = (cur[p.type] ?? 0) + 1)); cur[crop] = (cur[crop] ?? 0) + need.plants; s.setOptWish(cur); s.openSheet('optimiser'); }}><Sparkles size={14} />Les ajouter à l'optimiseur</Pill>
        </div>
        <p className="mt-2 text-xs text-slate-500">Rendements moyens indicatifs d'un jardin familial.</p>
      </Card>
    </div>
  );
}
