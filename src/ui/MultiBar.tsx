import { Trash2, X } from 'lucide-react';
import { useStore } from '../store';
import { inView, zoneOf } from '../lib/geometry';

export function MultiBar() {
  const garden = useStore((s) => s.garden), multi = useStore((s) => s.multi), sel = useStore((s) => s.multiSel), view = useStore((s) => s.view), st = useStore.getState();
  if (!multi) return null;
  const inV = garden.plants.filter((p) => inView(p, view)), total = inV.length;
  const zones = (view === 'verger' ? [{ id: 'verger', name: 'Verger' }] : [{ id: 'ground', name: 'Pleine terre' }, ...garden.structures.map((x) => ({ id: x.id, name: x.name }))])
    .map((z) => ({ ...z, ids: inV.filter((p) => zoneOf(p) === z.id).map((p) => p.id) })).filter((z) => z.ids.length);
  const toggleZone = (ids: string[]) => { const all = ids.every((i) => sel.includes(i)); st.setMultiSel(all ? sel.filter((i) => !ids.includes(i)) : [...new Set([...sel, ...ids])]); };
  const del = () => { if (sel.length && confirm(`Supprimer ${sel.length} plante${sel.length > 1 ? 's' : ''} ?`)) st.deletePlants(sel); };
  return (
    <div className="pointer-events-auto mx-2 mb-2 rounded-[28px] bg-white p-3 text-leaf-900 shadow-2xl md:mx-auto md:w-full md:max-w-xl">
      <div className="flex items-center justify-between gap-2">
        <p className="font-extrabold">{sel.length ? `${sel.length} plante${sel.length > 1 ? 's' : ''} sélectionnée${sel.length > 1 ? 's' : ''}` : 'Touchez les plantes à sélectionner'}</p>
        <button onClick={() => st.setMulti(false)} aria-label="Quitter la sélection multiple" className="rounded-full bg-cream p-2"><X size={16} /></button>
      </div>
      {zones.length > 0 && (<>
        <p className="mb-1 mt-2 text-[11px] font-bold uppercase tracking-wide text-slate-500">Par zone</p>
        <div className="no-scrollbar flex gap-1.5 overflow-x-auto">{zones.map((z) => { const on = z.ids.every((i) => sel.includes(i)); return (
          <button key={z.id} onClick={() => toggleZone(z.ids)} className={`shrink-0 rounded-full px-3 py-1.5 text-sm font-bold ${on ? 'bg-brand text-white' : 'bg-cream'}`}>{on ? '✓ ' : ''}{z.name} ({z.ids.length})</button>); })}</div>
      </>)}
      <div className="mt-2 grid grid-cols-2 gap-2 text-sm font-bold">
        <button onClick={() => st.archivePlants(sel, 'termine')} disabled={!sel.length} className="rounded-full bg-lime-200 py-2.5 text-leaf-900 disabled:opacity-40">🧺 Fin de culture</button>
        <button onClick={() => st.archivePlants(sel, 'echec')} disabled={!sel.length} className="rounded-full bg-[#f3ecd2] py-2.5 text-[#6b5115] disabled:opacity-40">🌱 Échec de levée</button>
      </div>
      <div className="mt-2 grid grid-cols-3 gap-2 text-sm font-bold">
        <button onClick={() => st.setMultiSel(inV.map((p) => p.id))} disabled={!total} className="rounded-full bg-cream py-2.5 disabled:opacity-40">Tout ({total})</button>
        <button onClick={() => st.setMultiSel([])} disabled={!sel.length} className="rounded-full bg-cream py-2.5 disabled:opacity-40">Aucune</button>
        <button onClick={del} disabled={!sel.length} className="flex items-center justify-center gap-1 rounded-full bg-rust py-2.5 text-white disabled:opacity-40"><Trash2 size={15} />Supprimer</button>
      </div>
    </div>);
}
