import { lazy, Suspense } from 'react';
import { Box, Check, LocateFixed, Map as MapIcon, Pencil } from 'lucide-react';
import { useStore } from '../../store';
import { addDays, fmtDow, fmtShort } from '../../agro/dates';
import { getSpec } from '../../config/catalog';
import type { Task } from '../../agro/engine';
import { ACTION, ALERT_ICON, Bar, levelColor } from '../agro/bits';
import { ViewSwitch } from '../ViewSwitch';
import { ExportReminder } from './ExportReminder';
import { Card, PageHead, Pill, Primary, Title, wxIcon, wxLabel } from './ui';

const Scene = lazy(() => import('../../three/Scene'));
const DAYS_FR = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'], MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
export const longDate = (d = new Date()) => `${DAYS_FR[d.getDay()][0].toUpperCase()}${DAYS_FR[d.getDay()].slice(1)} ${d.getDate()} ${MONTHS[d.getMonth()]}`;

export function HealthPill() {
  const h = useStore((s) => s.agro.health);
  return (
    <div className="flex items-center gap-3 rounded-full bg-white px-4 py-2 shadow-sm">
      <span className="font-bold">Santé</span>
      {h.score != null ? <><div className="w-24"><Bar value={h.score} color={levelColor(h.score)} /></div><span className="font-extrabold">{h.score}</span></> : <div className="h-1.5 w-24 rounded bg-slate-200" />}
    </div>);
}

export function useTodayTasks() {
  const agro = useStore((s) => s.agro);
  return { agro, todo: agro.tasks.filter((t) => t.due <= agro.today), soon: agro.tasks.filter((t) => t.due > agro.today && t.due <= addDays(agro.today, 3)) };
}
export function tickTask(t: Task) {
  let qty = t.entry.quantity;
  if (t.action === 'recolter') { const a = prompt(`Quantité récoltée (kg) — ${getSpec(t.plantType ?? '').name} ?`, '1'); if (a == null) return; qty = parseFloat(a.replace(',', '.')) || 0; }
  useStore.getState().completeTask(t, qty);
}

export function TodayPage() {
  const s = useStore(), { agro, todo, soon } = useTodayTasks();
  const nz = s.garden.structures.length + 1 + (s.garden.verger ? 1 : 0), loc = s.garden.terrain.localisation, fc = agro.forecast;
  const d0 = fc[0], d1 = fc[1];
  const rainSoon = d0 && d1 ? Math.max(d0.precip, d1.precip) : 0;
  return (
    <div>
      <PageHead title={s.garden.name || 'Mon Jardin'} badge={todo.length} sub={`${longDate()} · ${nz} zone${nz > 1 ? 's' : ''}`} right={<HealthPill />} />
      <ExportReminder />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <div className="relative h-[52dvh] min-h-[320px] overflow-hidden rounded-[28px] bg-[#e8ebdd] shadow-sm lg:h-[calc(100dvh-170px)]">
          <Suspense fallback={<div className="flex h-full items-center justify-center text-leaf-900">Chargement du jardin…</div>}><Scene /></Suspense>
          <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-wrap items-start justify-between gap-2 p-3">
            <div className="pointer-events-auto flex flex-col gap-1.5"><ViewSwitch />
            <div className="flex gap-0.5 rounded-full bg-white/90 p-0.5 text-xs font-bold shadow">
              {([['none', 'Calque'], ['eau', '💧 Eau'], ['risques', '⚠ Risques']] as const).map(([v, l]) => (
                <button key={v} onClick={() => s.setPref('overlay', v)} className={`rounded-full px-3 py-1.5 ${s.overlay === v ? 'bg-brand text-white' : ''}`}>{l}</button>))}
            </div></div>
            <div className="pointer-events-auto flex gap-1">
              <button aria-label="Basculer 2D / 3D" onClick={() => s.setPref('mode', s.mode === '3d' ? '2d' : '3d')} className="flex h-9 items-center gap-1 rounded-full bg-white/90 px-3 text-xs font-extrabold shadow">{s.mode === '3d' ? <Box size={16} /> : <MapIcon size={16} />}{s.mode === '3d' ? '3D' : '2D'}</button>
              <button aria-label="Recentrer" onClick={s.recenter} className="flex h-9 w-9 items-center justify-center rounded-full bg-white/90 shadow"><LocateFixed size={16} /></button>
            </div>
          </div>
          {s.view === 'verger' && !s.garden.plants.some((p) => p.area === 'verger') && (
            <div className="pointer-events-none absolute inset-x-0 top-24 flex justify-center px-4"><div className="pointer-events-auto max-w-xs rounded-3xl bg-white/95 p-4 text-center shadow-lg">
              <p className="font-extrabold">Votre verger est vide</p><p className="mb-3 text-sm text-slate-600">Ajoutez vos arbres fruitiers : ils sont placés automatiquement.</p>
              <Primary onClick={() => s.openSheetArg('addCulture', '')}>🌳 Ajouter un arbre</Primary></div></div>)}
          {s.view === 'jardin' && s.garden.structures.length === 0 && s.garden.plants.length === 0 && (
            <div className="pointer-events-none absolute inset-x-0 top-14 flex justify-center px-4">
              <div className="pointer-events-auto max-w-xs rounded-3xl bg-white/95 p-4 text-center shadow-lg">
                <p className="font-extrabold">Votre jardin est vide</p>
                <p className="mb-3 text-sm text-slate-600">Ajoutez les structures dont vous avez besoin (tunnel, serre, planche…) ou une première culture.</p>
                <div className="flex flex-wrap justify-center gap-2">
                  <Primary onClick={() => { s.set_({ editing: true, tool: 'select' }); s.openSheet('structures'); }}>+ Structure</Primary>
                  <Pill onClick={() => s.openSheetArg('addCulture', '')}>🌱 Culture</Pill>
                  <Pill onClick={() => { if (confirm("Charger un jardin d'exemple ?")) s.resetExample(); }}>Exemple</Pill>
                </div>
              </div>
            </div>)}
          <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center">
            <button onClick={() => s.set_({ editing: true, tool: 'select' })} className="pointer-events-auto inline-flex items-center gap-2 rounded-full bg-white px-5 py-3 font-bold text-brand shadow-lg active:scale-95"><Pencil size={18} />Éditer le {s.view === 'verger' ? 'verger' : 'jardin'}</button>
          </div>
        </div>

        <div className="space-y-4">
          <Card>
            <Title right={<Pill onClick={() => s.set_({ page: 'cultures' })}>Calendrier →</Pill>}>À faire aujourd'hui</Title>
            {!agro.hasWeather && !loc ? <p className="text-slate-600">Indiquez l'emplacement du jardin pour obtenir vos tâches personnalisées.</p>
              : todo.length === 0 ? <p className="text-slate-600">Rien à faire aujourd'hui, le jardin suit son cours.</p>
              : <ul className="divide-y divide-slate-100">{todo.slice(0, 6).map((t) => (
                <li key={t.id} className="flex items-start gap-3 py-2.5">
                  <button aria-label="Marquer comme fait" onClick={() => tickTask(t)} className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-slate-300 active:bg-lime-300"><Check size={15} className="opacity-30" /></button>
                  <div className="min-w-0 text-sm"><p className="font-bold">{ACTION[t.action]?.icon} {t.title}</p><p className="text-slate-600">{t.detail}</p></div>
                </li>))}</ul>}
            {todo.length > 6 && <p className="mt-1 text-xs text-slate-500">+ {todo.length - 6} autre(s) dans le Suivi</p>}
            {soon.length > 0 && <p className="mt-2 text-xs font-semibold text-slate-500">À venir : {soon.slice(0, 3).map((t) => `${t.title.split(' — ')[0]} ${fmtDow(t.due)}`).join(' · ')}</p>}
          </Card>

          <Card>
            <Title right={<span className="text-sm text-slate-500">{loc?.nom ?? ''}</span>}>Météo</Title>
            {!loc ? (<div className="text-center"><p className="mb-3 text-slate-600">Choisissez l'emplacement pour voir la météo locale.</p><Primary onClick={() => s.openSheet('settings')}>Indiquer l'emplacement</Primary></div>)
              : !d0 ? <p className="text-slate-600">{s.wxStatus === 'loading' ? 'Chargement de la météo…' : 'Météo indisponible pour le moment.'}</p> : (<>
              <div className="flex items-center gap-3">
                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-cream text-leaf-900">{wxIcon(d0, 28)}</span>
                <div><p className="text-lg font-extrabold leading-tight">{rainSoon >= 1 ? `Pluie attendue (${rainSoon.toFixed(1)} mm)` : 'Pas de pluie dans les 24 prochaines heures'}</p>
                  <p className="text-slate-600">Entre {Math.round(d0.tmin)} et {Math.round(d0.tmax)} °C · {wxLabel(d0)}</p></div>
              </div>
              <div className="no-scrollbar mt-4 flex gap-1 overflow-x-auto">
                {fc.slice(0, 8).map((d, i) => (<div key={d.date} className={`flex min-w-[58px] flex-1 flex-col items-center gap-1 rounded-2xl px-1 py-2 text-sm ${i === 0 ? 'bg-cream' : ''}`}>
                  <b className="text-xs">{i === 0 ? 'Auj.' : fmtDow(d.date)}</b>{wxIcon(d, 22)}<b>{Math.round(d.tmax)}°</b><span className="text-slate-500">{Math.round(d.tmin)}°</span>
                  <span className="text-[11px] text-sky-700">{d.precip >= 0.5 ? `${d.precip.toFixed(0)} mm` : ''}</span></div>))}
              </div>
              {agro.alerts.length > 0 && <div className="mt-2 flex flex-wrap gap-1.5">{agro.alerts.slice(0, 4).map((a, i) => <span key={i} className={`rounded-full px-2.5 py-1 text-xs font-bold ${a.severity === 2 ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-800'}`}>{ALERT_ICON[a.type]} {fmtDow(a.date)} {fmtShort(a.date)} · {a.label}</span>)}</div>}
            </>)}
          </Card>
        </div>
      </div>
    </div>
  );
}
