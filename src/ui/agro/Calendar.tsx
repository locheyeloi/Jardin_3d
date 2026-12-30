import { useStore } from '../../store';
import { CropIcon } from '../CropIcon';
import { CATALOG, getSpec } from '../../config/catalog';
import { weekOfDate } from '../../agro/climate';
import { MONTHS_FR, month } from '../../agro/dates';
import { Card, Tag } from './bits';

export function CalendarTab() {
  const calendars = useStore((s) => s.calendars), garden = useStore((s) => s.garden), climate = useStore((s) => s.climate), today = useStore((s) => s.agro.today) || new Date().toISOString().slice(0, 10);
  const mine = new Set(garden.plants.map((p) => p.type));
  const list = [...CATALOG].sort((a, b) => Number(mine.has(b.id)) - Number(mine.has(a.id)));
  const cm = month(today), wk = weekOfDate(today);
  return (
    <div className="space-y-2">
      <p className="text-xs text-slate-500">{climate ? `Calculé pour votre adresse sur ${climate.years.length} années de météo : une période n'est retenue que si la récolte est atteinte sans gel destructeur ni stress thermique au moins 8 années sur 10.` : 'Calendrier générique du catalogue (renseignez votre localisation pour un calcul à votre adresse).'}</p>
      {list.map((p) => {
        const c = calendars[p.id]; if (!c) return null;
        const now = c.weeks[wk];
        return (
          <Card key={p.id}>
            <div className="flex items-center justify-between gap-2"><b><CropIcon id={p.id} /> {getSpec(p.id).name}{mine.has(p.id) ? ' ·  dans votre jardin' : ''}</b>{c.source === 'climat' ? (now ? <Tag className="bg-lime-100 text-lime-800">À semer / planter maintenant</Tag> : <Tag className="bg-slate-100 text-slate-600">Hors fenêtre</Tag>) : <Tag className="bg-slate-100 text-slate-600">catalogue</Tag>}</div>
            <div className="mt-2 grid grid-cols-12 gap-0.5 text-center text-[9px] font-bold">
              {MONTHS_FR.map((m, i) => { const pl = c.plantMonths.includes(i + 1), hv = c.harvestMonths.includes(i + 1);
                return <div key={m} className={`rounded p-0.5 ${i + 1 === cm ? 'ring-2 ring-leaf-800' : ''}`}><div className="mb-0.5 text-slate-500">{m[0].toUpperCase()}</div><div className={`h-2 rounded-sm ${pl ? 'bg-lime-500' : 'bg-slate-200'}`} /><div className={`mt-0.5 h-2 rounded-sm ${hv ? 'bg-orange-400' : 'bg-slate-200'}`} /></div>; })}
            </div>
            <p className="mt-1.5 text-xs text-slate-600"><span className="font-bold text-lime-700">■</span> mise en culture : {c.windows.length ? c.windows.map((w) => `${w.from} → ${w.to}`).join(' ; ') : 'aucune fenêtre fiable ici'} · <span className="font-bold text-orange-500">■</span> récolte : {c.harvestMonths.length ? c.harvestMonths.map((m) => MONTHS_FR[m - 1]).join(', ') : '—'}{p.successionWeeks ? ` · semis échelonnés toutes les ${p.successionWeeks} sem.` : ''}</p>
          </Card>);
      })}
    </div>
  );
}
