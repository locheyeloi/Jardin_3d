import { useState } from 'react';
import { CropIcon } from '../CropIcon';
import { groupCatalog, matchCrop } from '../../config/catalog';
import type { PlantSpec } from '../../types';

/** <option> groupées par rubrique, à placer dans un <select>. */
export function CropOptions({ list }: { list: PlantSpec[] }) {
  return <>{groupCatalog(list).map((g) => <optgroup key={g.group} label={g.group}>{g.items.map((c) => <option key={c.id} value={c.id}>{c.emoji} {c.name}</option>)}</optgroup>)}</>;
}

/** Grille de choix avec recherche et rubriques. */
export function CropGrid({ list, value, onPick, cols = 3, sub }: { list: PlantSpec[]; value: string; onPick: (id: string) => void; cols?: 2 | 3; sub?: (p: PlantSpec) => string }) {
  const [q, setQ] = useState('');
  const groups = groupCatalog(list.filter((p) => matchCrop(p, q)));
  return (
    <div>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Rechercher parmi ${list.length} cultures…`} className="mb-3 h-11 w-full rounded-xl border border-slate-300 bg-white px-3" />
      {groups.length === 0 && <p className="py-6 text-center text-sm text-slate-500">Aucune culture ne correspond.</p>}
      {groups.map((g) => (
        <div key={g.group} className="mb-3">
          <h4 className="mb-1 text-xs font-bold uppercase tracking-wide text-slate-500">{g.group}</h4>
          <div className={`grid gap-2 ${cols === 2 ? 'grid-cols-2' : 'grid-cols-3'}`}>
            {g.items.map((p) => cols === 2
              ? <button key={p.id} onClick={() => onPick(p.id)} className={`flex items-center gap-2 rounded-2xl p-3 text-left active:bg-[#dbe6cf] ${value === p.id ? 'bg-[#cfe0bf]' : 'bg-cream'}`}><span className="text-2xl"><CropIcon id={p.id} /></span><span className="min-w-0"><b className="block truncate text-sm">{p.name}</b><span className="text-xs text-slate-600">{sub ? sub(p) : ''}</span></span></button>
              : <button key={p.id} onClick={() => onPick(p.id)} className={`flex flex-col items-center rounded-2xl p-2 text-center ${value === p.id ? 'bg-lime-300' : 'bg-slate-100'}`}><span className="text-2xl"><CropIcon id={p.id} /></span><b className="text-xs">{p.name}</b></button>)}
          </div>
        </div>))}
    </div>
  );
}
