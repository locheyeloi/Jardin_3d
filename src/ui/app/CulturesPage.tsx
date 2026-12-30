import { useMemo, useState } from 'react';
import { CropIcon } from '../CropIcon';
import { ChevronLeft, ChevronRight, Map as MapIcon, Plus, Trash2 } from 'lucide-react';
import { useStore } from '../../store';
import { CATALOG, getSpec } from '../../config/catalog';
import { weekOfDate } from '../../agro/climate';
import { MONTHS_FR, fmtShort, todayIso } from '../../agro/dates';
import { Card, PageHead, Pill, Primary, Title } from './ui';
import { zoneOf } from '../../lib/geometry';
import type { Plant } from '../../types';
import { longDate } from './TodayPage';
import { PlanningTab } from './Planning';

export function CulturesPage() {
  const s = useStore(), g = s.garden, agro = s.agro;
  const [tab, setTab] = useState<'liste' | 'recoltes' | 'planning'>('liste'), [yr, setYr] = useState(0);
  const today = agro.today || todayIso(), wk = weekOfDate(today), cfg = s.agroSettings;
  const zones = [{ id: 'ground', name: 'Pleine terre' }, ...g.structures.map((x) => ({ id: x.id, name: x.name })), ...(g.verger ? [{ id: 'verger', name: 'Verger' }] : [])];
  const start = new Date(); start.setMonth(start.getMonth() + 12 * yr); const end = new Date(start); end.setMonth(end.getMonth() + 12);
  const iso = (d: Date) => d.toISOString().slice(0, 10), inWin = (d?: string) => !d || (d >= iso(start) && d <= iso(end));
  const label = yr === 0 ? '12 prochains mois' : yr > 0 ? `${yr > 1 ? yr + ' ans plus tard' : 'Année suivante'}` : 'Année passée';
  const toPlant = useMemo(() => CATALOG.filter((c) => c.category !== 'arbre' && s.calendars[c.id]?.source === 'climat' && s.calendars[c.id].weeks[wk]), [s.calendars, wk]);

  const subOf = (id: string, name: string) => {
    const ps = g.plants.filter((p) => zoneOf(p) === id);
    const groups = Object.values(ps.reduce<Record<string, typeof ps>>((m, p) => { (m[p.type] ??= []).push(p); return m; }, {}));
    return { id, name, groups };
  };
  // Pleine terre = zone mère qui contient des sous-zones (plantes libres + une par structure) ; Verger = arbres uniquement.
  const earth = [subOf('ground', 'Cultures en pleine terre'), ...g.structures.map((x) => subOf(x.id, x.name))].filter((z) => z.groups.length > 0);
  const orchard = g.verger ? subOf('verger', 'Arbres') : null;
  const harvests = g.plants.map((p) => ({ p, gi: agro.growth[p.id] })).filter((x) => x.gi?.eta && inWin(x.gi.eta)).sort((a, b) => (a.gi!.eta! < b.gi!.eta! ? -1 : 1));
  const harvested = (g.journal ?? []).filter((j) => j.type === 'recolte' && inWin(j.date));
  const kg = harvested.reduce((a, j) => a + (j.quantity ?? 0), 0);

  return (
    <div>
      <PageHead title={g.name || 'Mon Jardin'} sub={`${longDate()} · ${zones.length} zone${zones.length > 1 ? 's' : ''}`}
        right={<div className="flex items-center gap-1 rounded-full bg-white px-1.5 py-1 shadow-sm"><button aria-label="Période précédente" onClick={() => setYr(yr - 1)} className="rounded-full bg-cream p-2"><ChevronLeft size={16} /></button><span className="min-w-36 text-center font-bold">{label}</span><button aria-label="Période suivante" onClick={() => setYr(yr + 1)} className="rounded-full bg-cream p-2"><ChevronRight size={16} /></button></div>} />
      <div className="mb-3 flex items-center justify-between">
        <div className="flex rounded-full bg-white p-1 shadow-sm">{([['liste', 'Liste'], ['recoltes', 'Récoltes'], ['planning', 'Planning']] as const).map(([v, l]) => <button key={v} onClick={() => setTab(v)} className={`rounded-full px-4 py-2 font-bold ${tab === v ? 'bg-brand text-white' : ''}`}>{l}</button>)}</div>
        <Pill className="bg-white shadow-sm" onClick={() => s.set_({ page: 'today' })}><MapIcon size={16} />Sur la carte</Pill>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)]">
        <div className="space-y-4">
          {tab === 'planning' ? <PlanningTab /> : tab === 'liste' ? (<>
            <div className="flex items-center gap-4 rounded-[28px] border-2 border-dashed border-lime-600/40 bg-[#eef4e8] p-4">
              <span className="text-5xl">🥕</span>
              <div><h2 className="text-xl font-extrabold">Qu'allez-vous cultiver ?</h2><p className="mb-2 text-slate-600">Choisissez la culture : elle est placée dans la zone et datée pour le suivi.</p><Primary onClick={() => s.openSheetArg('addCulture', '')}><Plus size={18} />Ajouter une culture</Primary></div>
            </div>
            {earth.length === 0 && !g.verger && <Card className="text-center text-slate-600">Aucune culture pour l'instant. Les zones apparaissent ici dès qu'elles contiennent des plantes.</Card>}
            {earth.length > 0 && (
              <Card><h2 className="mb-2 text-xl font-extrabold">🌱 Pleine terre</h2>
                <div className="space-y-3">{earth.map((z) => (
                  <div key={z.id} className="rounded-3xl bg-[#f6f6ef] p-3"><h3 className="mb-1 text-base font-extrabold">{z.id === 'ground' ? z.name : `↳ ${z.name}`}</h3><Groups groups={z.groups} zone={z.name} /></div>))}</div>
              </Card>)}
            {orchard && (
              <Card><h2 className="mb-2 flex items-center justify-between text-xl font-extrabold"><span>🍎 Verger</span><Pill onClick={() => s.openSheetArg('addCulture', '')}><Plus size={14} />Arbre</Pill></h2>
                {orchard.groups.length === 0 ? <p className="text-slate-600">Aucun arbre pour l'instant. Le verger contient uniquement vos arbres fruitiers.</p> : <Groups groups={orchard.groups} zone="Verger" />}
              </Card>)}
          </>) : (<>
            <Card><Title>Récoltes prévues</Title>
              {harvests.length === 0 ? <p className="text-slate-600">Aucune récolte estimée sur cette période. Renseignez la date de plantation pour obtenir une estimation en degrés-jours.</p> :
                <ul className="divide-y divide-slate-100">{harvests.map(({ p, gi }) => <li key={p.id} className="flex items-center justify-between py-2"><span><CropIcon id={p.type} /> <b>{getSpec(p.type).name}</b> <span className="text-sm text-slate-500">· {zones.find((z) => z.id === zoneOf(p))?.name}</span></span><b>≈ {fmtShort(gi!.eta!)}</b></li>)}</ul>}
            </Card>
            <Card><Title right={<b>{kg.toFixed(1)} kg</b>}>Déjà récolté</Title>
              {harvested.length === 0 ? <p className="text-slate-600">Aucune récolte déclarée sur la période.</p> : <ul className="divide-y divide-slate-100">{harvested.map((j) => <li key={j.id} className="flex justify-between py-2 text-sm"><span>{fmtShort(j.date)} · {j.plantType ? getSpec(j.plantType).name : 'Récolte'}</span><b>{j.quantity ?? 0} kg</b></li>)}</ul>}
            </Card>
            {(s.garden.archive?.length ?? 0) > 0 && <Card><Title right={<span className="text-xs text-slate-500">{s.garden.archive!.length}</span>}>Cultures terminées</Title>
              <ul className="divide-y divide-slate-100">{[...s.garden.archive!].sort((a, b) => (a.dateFin < b.dateFin ? 1 : -1)).slice(0, 30).map((a) => <li key={a.id} className="flex justify-between py-2 text-sm"><span><CropIcon id={a.type} /> <b>{a.name || getSpec(a.type).name}</b> <span className="text-slate-500">· {a.statut === 'echec' ? 'échec de levée' : 'terminée'}</span></span><span className="text-slate-500">{fmtShort(a.dateFin)}</span></li>)}</ul>
              <p className="mt-2 text-xs text-slate-500">Les cultures terminées comptent pour la rotation des familles (sauf les échecs de levée).</p>
            </Card>}</>)}
        </div>

        <div className="space-y-4">
          <Card><div className="flex items-center gap-3"><span className="flex h-12 w-12 items-center justify-center rounded-full bg-lime-100 text-2xl">🎯</span><div className="flex-1"><p className="text-sm text-slate-500">Calendrier</p><p className="text-lg font-extrabold">{s.climate ? `${s.climate.years.length} ans d'archive` : 'À calculer'}</p><p className="text-sm text-slate-600">{s.garden.terrain.localisation ? s.garden.terrain.localisation.nom ?? 'Position définie' : 'Emplacement à indiquer'}</p></div><Pill onClick={() => s.openSheet('calendar')}>Ouvrir</Pill></div></Card>
          <Card className="bg-[#fbf6e6]"><p className="text-sm font-bold text-[#8a6a1f]">Ajustement météo</p><p className="mb-2 text-sm text-[#6b5520]">Vos dates et l'arrosage suivent la météo :</p>
            <div className="flex flex-wrap gap-2">{[`Gel ≤ ${cfg.frost}°`, `Chaleur ≥ ${cfg.heat}°`, `Pluie ≥ ${cfg.rain} mm`, cfg.autoGrowth ? 'Croissance auto ✓' : 'Croissance auto ✗'].map((t) => <span key={t} className="rounded-full bg-white px-3 py-1.5 text-sm font-semibold">{t}</span>)}</div>
            <Pill className="mt-3 bg-white" onClick={() => s.openSheet('settings')}>Régler</Pill></Card>
          <Card><Title right={<span className="text-xs text-slate-500">{MONTHS_FR[new Date().getMonth()]}</span>}>À planifier</Title>
            {toPlant.length === 0 ? <p className="text-sm text-slate-600">{s.climate ? 'Rien de conseillé à semer ou planter cette semaine.' : 'Indiquez l\'emplacement pour obtenir des conseils de période.'}</p> :
              <div className="flex gap-2 overflow-x-auto no-scrollbar">{toPlant.map((c) => <button key={c.id} onClick={() => s.openSheetArg('addCulture', c.id)} className="flex w-24 shrink-0 flex-col items-center gap-1 rounded-2xl bg-cream p-2 text-center active:scale-95"><span className="text-3xl"><CropIcon id={c.id} /></span><b className="text-xs">{c.name}</b><span className="text-[11px] font-bold text-brand">+ Ajouter</span></button>)}</div>}
          </Card>
        </div>
      </div>
    </div>
  );
}

function Groups({ groups, zone }: { groups: Plant[][]; zone: string }) {
  const s = useStore(), agro = s.agro;
  return (
    <ul className="divide-y divide-slate-100">{groups.map((ps) => { const sp = getSpec(ps[0].type), gi = agro.growth[ps[0].id], v = gi?.value ?? ps[0].growth, d = ps.map((p) => p.datePlantation).filter(Boolean).sort()[0];
      return (<li key={sp.id} className="flex items-center gap-3 py-2.5">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-cream text-2xl"><CropIcon id={sp.id} /></span>
        <div className="min-w-0 flex-1"><p className="font-bold">{sp.name} <span className="font-normal text-slate-500">× {ps.length}</span></p>
          <div className="mt-1 h-1.5 rounded-full bg-slate-200"><div className="h-full rounded-full bg-lime-500" style={{ width: `${Math.round(v * 100)}%` }} /></div>
          <p className="mt-0.5 text-xs text-slate-500">{d ? `planté le ${fmtShort(d)}` : 'date de plantation non renseignée'} · stade {Math.round(v * 100)} %{gi?.eta ? ` · récolte ≈ ${fmtShort(gi.eta)}` : ''}</p></div>
        <button aria-label={`Retirer ${sp.name}`} onClick={() => { if (confirm(`Retirer ${ps.length} × ${sp.name} de ${zone} ?`)) s.deletePlants(ps.map((p) => p.id)); }} className="p-2 text-slate-400"><Trash2 size={16} /></button>
      </li>); })}</ul>);
}
