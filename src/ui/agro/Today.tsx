import { useState } from 'react';
import { Check } from 'lucide-react';
import { useStore } from '../../store';
import { addDays, fmtDow, fmtShort } from '../../agro/dates';
import type { Task } from '../../agro/engine';
import { getSpec } from '../../config/catalog';
import { Micro, ACTION, ALERT_ICON, Bar, Card, H, Tag, Conf, levelColor, riskLabel, riskTag, waterColor } from './bits';

const dueLabel = (due: string, today: string) => (due <= today ? "Aujourd'hui" : due === addDays(today, 1) ? 'Demain' : `${fmtDow(due)} ${fmtShort(due)}`);

export function Today() {
  const { agro, wxStatus, wx } = useStore();
  const st = useStore.getState();
  const hasLoc = !!useStore((s) => s.garden.terrain.localisation);
  const [open, setOpen] = useState<string | null>(null);
  const h = agro.health;

  if (!hasLoc) return (
    <Card className="text-center">
      <p className="text-4xl">📍</p>
      <p className="mt-1 font-bold">Indiquez l'emplacement de votre jardin</p>
      <p className="mt-1 text-sm text-slate-600">La météo locale, l'arrosage, les risques de maladies et le calendrier de plantation sont calculés à partir de votre adresse.</p>
      <button className="mt-3 rounded-xl bg-leaf-800 px-4 py-2.5 font-bold text-white" onClick={() => useStore.setState({ agroTab: 'reglages' })}>Choisir l'emplacement</button>
    </Card>
  );
  if (!agro.hasWeather) return (
    <Card className="text-center text-sm">{wxStatus === 'loading' ? '⏳ Chargement de la météo…' : wxStatus === 'error' ? <>⚠️ Météo indisponible (réseau ?)<br /><button className="mt-2 rounded-lg bg-slate-100 px-3 py-1.5 font-bold" onClick={() => useStore.setState({ agroTab: 'meteo' })}>Détails</button></> : 'Préparation des calculs…'}</Card>
  );

  const today = agro.today;
  const todo = agro.tasks.filter((t) => t.due <= today), later = agro.tasks.filter((t) => t.due > today && t.due <= addDays(today, 6));
  const tick = (t: Task) => {
    let qty = t.entry.quantity;
    if (t.action === 'recolter') { const a = prompt(`Quantité récoltée (kg) — ${getSpec(t.plantType ?? '').name} ?`, '1'); if (a == null) return; qty = parseFloat(a.replace(',', '.')) || 0; }
    st.completeTask(t, qty);
  };
  const TaskRow = ({ t }: { t: Task }) => (
    <li className="flex gap-2 py-2">
      <button onClick={() => tick(t)} aria-label="Marquer comme fait" className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-slate-300 active:bg-lime-300"><Check size={16} className="opacity-30" /></button>
      <div className="min-w-0 text-sm">
        <p className="font-bold">{t.title} {t.urgent && <Tag className="bg-red-100 text-red-700">Urgent</Tag>}</p>
        <p className="text-slate-600">{t.detail}</p>
        {t.shiftedFrom && <p className="text-xs text-slate-500">↪ reporté (jour non disponible), initialement {fmtShort(t.shiftedFrom)}</p>}
        {t.due > today && <p className="text-xs font-semibold text-slate-500">{dueLabel(t.due, today)}</p>}
      </div>
    </li>
  );
  const groups = (list: Task[]) => Object.keys(ACTION).map((a) => ({ a, items: list.filter((t) => t.action === a) })).filter((g) => g.items.length);

  return (
    <div>
      <Card>
        <div className="flex items-end justify-between">
          <div><p className="text-xs font-bold uppercase text-slate-500">Santé du jardin</p><p className="text-4xl font-black leading-none">{h.score ?? '—'}<span className="text-lg text-slate-400">/100</span></p></div>
          <Tag className={`${h.score != null ? levelColor(h.score).replace('bg-', 'bg-') + ' text-white' : 'bg-slate-200'}`}>{h.level}</Tag>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-xs font-semibold">
          {([['Eau', h.parts.eau], ['Météo', h.parts.meteo], ['Maladies', h.parts.maladies], ['Diversité', h.parts.diversite]] as const).map(([l, v]) => (
            <div key={l}><div className="mb-0.5 flex justify-between"><span>{l}</span><span>{v}</span></div><Bar value={v} color={levelColor(v)} /></div>
          ))}
        </div>
        <p className="mt-2 text-[11px] text-slate-500">Score = moyenne des 4 indicateurs combinée à la valeur la plus faible : un problème critique fait chuter la note.</p>
      </Card>
      {wx?.stale && <p className="mt-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-800">Mode hors ligne : calculs basés sur les dernières données météo ({new Date(wx.fetchedAt).toLocaleString('fr-FR')}).</p>}

      {agro.alerts.length > 0 && (<><H>Alertes météo (7 jours)</H>
        <div className="flex flex-wrap gap-1.5">{agro.alerts.map((a, i) => <Tag key={i} className={a.severity === 2 ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-800'}>{ALERT_ICON[a.type]} {fmtDow(a.date)} {fmtShort(a.date)} · {a.label}</Tag>)}</div></>)}

      <H>À faire aujourd'hui</H>
      {todo.length === 0 ? <Card className="text-sm text-slate-600">Rien d'urgent. Profitez-en pour observer vos cultures 🌿</Card> :
        groups(todo).map((g) => (<Card key={g.a} className="mb-2"><p className="text-sm font-extrabold">{ACTION[g.a].icon} {ACTION[g.a].label}</p><ul className="divide-y divide-slate-100">{g.items.map((t) => <TaskRow key={t.id} t={t} />)}</ul></Card>))}
      {later.length > 0 && (<><H>Cette semaine</H><Card><ul className="divide-y divide-slate-100">{later.map((t) => <TaskRow key={t.id} t={t} />)}</ul></Card></>)}

      <H>Zones de culture</H>
      <div className="space-y-2">
        {agro.zones.filter((z) => z.plantIds.length).map((z) => (
          <Card key={z.id}>
            <button className="w-full text-left" onClick={() => setOpen(open === z.id ? null : z.id)}>
              <div className="flex items-center justify-between gap-2"><b className="truncate">{z.name}</b>
                <span className="flex gap-1">{z.sheltered && <Tag className="bg-sky-100 text-sky-800">sous abri</Tag>}{z.worstRisk > 0 && <Tag className={riskTag(z.worstRisk)}>🦠 {riskLabel(z.worstRisk)}</Tag>}</span></div>
              {z.water && <div className="mt-1.5"><div className="mb-0.5 flex justify-between text-xs font-semibold"><span>💧 Réserve en eau</span><span>{Math.round(z.water.pct * 100)} %</span></div><Bar value={z.water.pct * 100} color={waterColor(z.water.status)} /></div>}
            </button>
            {open === z.id && (
              <div className="mt-2 space-y-2 text-sm">
                {z.water && <p>{z.water.text} {z.water.waterInDays != null && z.water.waterInDays > 0 ? `Prochain arrosage vers ${fmtShort(addDays(today, z.water.waterInDays))}.` : ''} <span className="text-slate-500">({Math.round(z.water.dr)} mm d'épuisement / {Math.round(z.water.raw)} mm facilement utilisables)</span></p>}
                <Micro z={z} />
                {z.frost && <p>❄️ Gel possible le {fmtShort(z.frost.date)} ({z.frost.tmin.toFixed(0)} °C) pour : {z.frost.species.map((s) => getSpec(s).name).join(', ')}.</p>}
                {z.diseases.map((r) => (<div key={r.id}><p><Tag className={riskTag(r.level)}>{riskLabel(r.level)}</Tag> <b>{r.name}</b> <Conf published={r.published} /> <span className="text-[11px] text-slate-500">{r.model}</span></p><p className="text-slate-600">{r.detail}</p></div>))}
                {z.pests.map((p) => (<p key={p.id}>🐛 <b>{p.name}</b> — {p.dd} °j{p.indicative ? ' (seuils indicatifs)' : ''}{p.next ? ` · ${p.next.label}${p.next.inDays != null ? ` dans ≈ ${p.next.inDays} j` : ''}` : ' · tous les stades passés'}</p>))}
              </div>)}
          </Card>))}
      </div>
    </div>
  );
}
