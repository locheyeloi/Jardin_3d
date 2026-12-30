import { useMemo, useState } from 'react';
import { CropIcon } from '../CropIcon';
import { CropOptions, CropGrid } from './CropPicker';
import { Minus, Plus } from 'lucide-react';
import { useStore } from '../../store';
import { CATALOG, getSpec } from '../../config/catalog';
import { optimize } from '../../plan/optimize';
import { Sheet, Toggle } from '../widgets';
import { Primary } from './ui';

const CROPS = CATALOG.filter((c) => c.category !== 'arbre');
export function Optimizer({ close }: { close: () => void }) {
  const s = useStore(), g = s.garden, year = new Date().getFullYear();
  const initial = useMemo(() => { if (Object.keys(s.optWish).length) return s.optWish; const w: Record<string, number> = {}; g.plants.filter((p) => p.area !== 'verger').forEach((p) => (w[p.type] = (w[p.type] ?? 0) + 1)); return w; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [wish, setWish] = useState<Record<string, number>>(initial), [move, setMove] = useState(false), [orch, setOrch] = useState(false);
  const res = useMemo(() => optimize(g, wish, { moveStructures: move, includeOrchard: orch, year }), [g, wish, move, orch, year]);
  const set = (t: string, v: number) => setWish((w) => { const n = { ...w }; if (v <= 0) delete n[t]; else n[t] = v; return n; });
  const types = Object.keys(wish), total = Object.values(wish).reduce((a, b) => a + b, 0);
  const unplaced = Object.entries(res.unplaced).filter(([t]) => t !== '__arbres');
  const W = g.terrain.width, L = g.terrain.length;
  const apply = () => { s.applyLayout(res.structures, res.plants); s.showToast('Disposition appliquée · ↶ pour annuler'); close(); };
  return (
    <Sheet title="Optimiser le jardin" onClose={close} tall>
      <p className="mb-3 text-sm text-slate-600">L'app répartit vos légumes dans vos structures et en pleine terre en respectant les écartements, la hauteur des abris, les bons et mauvais voisinages, les cultures frileuses et la rotation.</p>

      <h3 className="mb-1 text-sm font-extrabold">Vos cultures ({total} plants)</h3>
      <ul className="divide-y divide-slate-100 rounded-2xl bg-cream px-2">
        {types.length === 0 && <li className="p-3 text-sm text-slate-500">Aucune culture : ajoutez-en ci-dessous.</li>}
        {types.map((t) => (<li key={t} className="flex items-center gap-2 py-2"><span className="text-xl"><CropIcon id={t} /></span><b className="flex-1 text-sm">{getSpec(t).name}</b>
          <button aria-label="moins" onClick={() => set(t, wish[t] - (wish[t] > 20 ? 5 : 1))} className="rounded-full bg-white p-1.5"><Minus size={14} /></button><span className="w-9 text-center font-bold">{wish[t]}</span>
          <button aria-label="plus" onClick={() => set(t, wish[t] + (wish[t] >= 20 ? 5 : 1))} className="rounded-full bg-white p-1.5"><Plus size={14} /></button></li>))}
      </ul>
      <select className="mt-2 h-11 w-full rounded-xl border border-slate-300 bg-white px-2" value="" onChange={(e) => e.target.value && set(e.target.value, (wish[e.target.value] ?? 0) + 6)}>
        <option value="">+ Ajouter une culture…</option><CropOptions list={CROPS} /></select>

      <div className="mt-3 divide-y divide-slate-100">
        <Toggle label="Réorganiser aussi les structures" checked={move} onChange={setMove} />
        {g.verger && <Toggle label="Réorganiser le verger (quinconce)" checked={orch} onChange={setOrch} />}
      </div>
      {move && <p className="text-xs text-slate-500">Les structures sont rangées par hauteur (les plus hautes au nord), grand axe nord-sud, allées de 0,8 m.</p>}

      <h3 className="mb-1 mt-4 text-sm font-extrabold">Aperçu</h3>
      <div className="rounded-2xl bg-[#e8ebdd] p-2">
        <svg viewBox={`-0.3 -0.3 ${W + 0.6} ${L + 0.6}`} className="w-full">
          <rect x="0" y="0" width={W} height={L} fill="#c9a77f" stroke="#2f5a3f" strokeWidth="0.08" rx="0.1" />
          {res.structures.map((st) => (<g key={st.id} transform={`translate(${st.x} ${st.z}) rotate(${st.rotation})`}><rect x={-st.width / 2} y={-st.length / 2} width={st.width} height={st.length} fill={st.type === 'bed' ? '#7a573f' : '#e9f2ea'} fillOpacity={st.type === 'bed' ? 1 : 0.7} stroke={st.type === 'bed' ? '#b98456' : '#2f5a3f'} strokeWidth="0.06" rx="0.08" /></g>))}
          {res.plants.filter((p) => p.area !== 'verger').map((p) => <circle key={p.id} cx={p.x} cy={p.z} r={Math.max(0.04, Math.min(0.2, getSpec(p.type).spacingCm / 100 / 2.4))} fill={getSpec(p.type).color} fillOpacity="0.9" />)}
        </svg>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 text-center">
        <div className="rounded-2xl bg-cream p-3"><p className="text-xs text-slate-500">Score actuel</p><b className="text-2xl">{res.before.score}</b></div>
        <div className="rounded-2xl bg-lime-100 p-3"><p className="text-xs text-slate-500">Après optimisation</p><b className="text-2xl">{res.after.score}</b></div>
      </div>
      {unplaced.length > 0 && <p className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">⚠️ Pas assez de place pour : {unplaced.map(([t, n]) => `${n} × ${getSpec(t).name}`).join(', ')}. Agrandissez le terrain ou réduisez les quantités.</p>}
      {res.unplaced.__arbres ? <p className="mt-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">⚠️ {res.unplaced.__arbres} arbre(s) ne tiennent pas dans le verger : ils restent à leur place.</p> : null}
      {res.notes.map((n, i) => <p key={i} className="mt-2 text-sm text-slate-700">• {n}</p>)}

      <h3 className="mb-1 mt-4 text-sm font-extrabold">Répartition proposée</h3>
      <ul className="space-y-1 text-sm">{res.assignments.map((a, i) => (<li key={i} className="rounded-2xl bg-cream px-3 py-2"><b>{a.count} × {getSpec(a.type).name}</b> → {a.zoneName}{a.why.length ? <span className="block text-xs text-slate-500">{a.why.join(' · ')}</span> : null}</li>))}</ul>
      <p className="mt-3 text-xs text-slate-500">Les plants existants gardent leur date et leur stade. L'application peut être annulée avec ↶ dans le menu. Les associations sont des conseils traditionnels ; les valeurs sont indicatives.</p>
      <Primary className="mt-4 w-full" onClick={apply}>Appliquer cette disposition</Primary>
    </Sheet>);
}
