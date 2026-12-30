import { useState } from 'react';
import { useStore } from '../../store';
import { CATALOG, getSpec } from '../../config/catalog';
import { todayIso } from '../../agro/dates';
import { NumField, Sheet } from '../widgets';
import { Primary } from './ui';
import { CropGrid } from './CropPicker';

export function AddCulture({ close }: { close: () => void }) {
  const s = useStore(), pre = s.sheetArg || '';
  const [type, setType] = useState(pre || ''), [zone, setZone] = useState(s.view === 'verger' && s.garden.verger ? 'verger' : 'ground'), [n, setN] = useState(6), [date, setDate] = useState(todayIso());
  const zones = [{ id: 'ground', name: 'Pleine terre' }, ...s.garden.structures.map((x) => ({ id: x.id, name: `↳ ${x.name}` })), ...(s.garden.verger ? [{ id: 'verger', name: '🍎 Verger' }] : [])];
  const trees = zone === 'verger', list = CATALOG.filter((p) => (p.category === 'arbre') === trees), cur = list.some((p) => p.id === type) ? type : '';
  const go = () => {
    if (!cur) return;
    const k = s.addCulture(cur, zone, n, date);
    s.showToast(k === 0 ? 'Pas de place libre dans cette zone' : k < n ? `${k} plants ajoutés (zone pleine)` : `${k} × ${getSpec(type).name} ajoutés`);
    if (k) close();
  };
  const inp = 'h-11 w-full rounded-xl border border-slate-300 bg-white px-3';
  return (
    <Sheet title={trees ? "Ajouter un arbre" : "Ajouter une culture"} onClose={close}>
      <CropGrid list={list} value={cur} onPick={setType} />
      <div className="mt-4 grid grid-cols-2 gap-3">
        <label className="block"><span className="text-xs font-semibold uppercase text-slate-500">Zone</span><select className={inp} value={zone} onChange={(e) => setZone(e.target.value)}>{zones.map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}</select></label>
        <label className="block"><span className="text-xs font-semibold uppercase text-slate-500">Plantation / semis</span><input type="date" className={inp} value={date} onChange={(e) => setDate(e.target.value)} /></label>
        <NumField label="Nombre de plants" unit="" value={n} min={1} max={200} step={1} decimals={0} onChange={setN} />
      </div>
      <Primary className="mt-4 w-full disabled:opacity-40" onClick={go}>{cur ? `Ajouter ${n} × ${getSpec(cur).name}` : trees ? 'Choisissez un arbre' : 'Choisissez une culture'}</Primary>
      <p className="mt-2 text-xs text-slate-500">Les plants sont répartis automatiquement selon leur écartement ; vous pouvez les déplacer ensuite dans l'éditeur 3D. Le stade évolue selon la météo à partir de la date.</p>
    </Sheet>);
}
