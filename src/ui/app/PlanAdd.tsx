import { useMemo, useState } from 'react';
import { CropOptions, CropGrid } from './CropPicker';
import { useStore } from '../../store';
import { CATALOG, getSpec } from '../../config/catalog';
import { proposeSchedule } from '../../plan/schedule';
import { fmtShort, todayIso } from '../../agro/dates';
import { NumField, Sheet, Toggle } from '../widgets';
import { Primary } from './ui';

const CROPS = CATALOG.filter((c) => c.category !== 'arbre');
export function PlanAdd({ close }: { close: () => void }) {
  const s = useStore(), arg = (s.sheetArg ?? '').split('|');
  const [type, setType] = useState(arg[0] || 'tomate'), [zone, setZone] = useState('ground'), [n, setN] = useState(+arg[1] || 6), [succ, setSucc] = useState(false), [times, setTimes] = useState(4);
  const sp = getSpec(type), today = s.agro.today || todayIso();
  const zones = [{ id: 'ground', name: 'Pleine terre' }, ...s.garden.structures.map((x) => ({ id: x.id, name: x.name }))];
  const prop = useMemo(() => proposeSchedule(type, zone, n, s.calendars[type], today, succ ? times : 1), [type, zone, n, succ, times, s.calendars, today]);
  const inp = 'h-11 w-full rounded-xl border border-slate-300 bg-white px-3';
  return (
    <Sheet title="Planifier une culture" onClose={close} tall>
      <div className="grid grid-cols-2 gap-3">
        <label className="block"><span className="text-xs font-semibold uppercase text-slate-500">Culture</span><select className={inp} value={type} onChange={(e) => setType(e.target.value)}><CropOptions list={CROPS} /></select></label>
        <label className="block"><span className="text-xs font-semibold uppercase text-slate-500">Zone</span><select className={inp} value={zone} onChange={(e) => setZone(e.target.value)}>{zones.map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}</select></label>
        <NumField label="Nombre de plants" unit="" value={n} min={1} max={300} step={1} decimals={0} onChange={setN} />
        {sp.successionWeeks ? <div className="self-end"><Toggle label={`Successions (/${sp.successionWeeks} sem.)`} checked={succ} onChange={setSucc} /></div> : <p className="self-end text-xs text-slate-500">Pas de succession pour cette culture.</p>}
        {succ && <NumField label="Nombre de semis" unit="" value={times} min={2} max={10} step={1} decimals={0} onChange={setTimes} />}
      </div>
      <h3 className="mb-1 mt-4 text-sm font-extrabold">Dates proposées</h3>
      {prop.warning && <p className="mb-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{prop.warning}</p>}
      <ul className="divide-y divide-slate-100 rounded-2xl bg-cream p-2 text-sm">{prop.items.map((it, i) => <li key={i} className="flex justify-between gap-2 p-2"><span>{it.kind === 'semis-abri' ? '🌱 Semis sous abri' : '🪴 Mise en place'}</span><b>{fmtShort(it.date)}</b></li>)}</ul>
      <p className="mt-2 text-xs text-slate-500">{s.calendars[type]?.source === 'climat' ? 'Dates calculées avec la météo des 10 dernières années à votre adresse.' : ''}</p>
      <Primary className="mt-4 w-full" onClick={() => { if (!prop.items.length) return; s.addPlan(prop.items); s.showToast(`${prop.items.length} étape(s) ajoutée(s) au plan`); close(); }}>Ajouter au plan</Primary>
    </Sheet>);
}
