import { X } from 'lucide-react';
import { CropIcon } from './CropIcon';
import { useStore } from '../store';
import { getSpec } from '../config/catalog';
import { NumField, Seg } from './widgets';

export function PlantToolBar() {
  const s = useStore();
  if (s.tool === 'select' || !s.plantType) return null;
  const spec = getSpec(s.plantType);
  const hint = s.tool === 'plant' ? 'Touchez le sol / une structure pour planter' : s.rowStart ? 'Touchez le point d\'arrivée de la rangée' : 'Touchez le point de départ de la rangée';
  return (
    <div className="pointer-events-auto mx-2 mb-2 rounded-[28px] bg-white p-3 text-leaf-900 shadow-2xl md:mx-auto md:w-full md:max-w-xl">
      <div className="mb-2 flex items-center justify-between gap-2">
        <button onClick={() => s.openSheet('plants')} className="truncate rounded-lg bg-cream px-2 py-1 text-sm font-bold"><CropIcon id={spec.id} /> {spec.name} ▾</button>
        <div className="w-40"><Seg value={s.tool} options={[{ v: 'plant', l: 'Unité' }, { v: 'row', l: 'Rangée' }]} onChange={(v) => s.setTool(v)} /></div>
        <button onClick={() => s.setTool('select')} aria-label="Terminer" className="rounded-full bg-cream p-2"><X size={16} /></button>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <label className="block">
          <span className="mb-0.5 block text-[11px] font-semibold uppercase text-slate-500">Stade {Math.round(s.plantGrowth * 100)}%</span>
          <input type="range" min={0} max={100} step={5} value={s.plantGrowth * 100} onChange={(e) => s.set_({ plantGrowth: +e.target.value / 100 })} className="h-9 w-full accent-[#2f5a3f]" />
        </label>
        {s.tool === 'row' ? (
          <>
            <NumField label="Espace" unit="cm" value={s.rowSpacingCm} min={1} max={500} step={1} decimals={0} onChange={(v) => s.set_({ rowSpacingCm: v })} />
            <NumField label="Nb (0=auto)" unit="" value={s.rowCount} min={0} max={500} step={1} decimals={0} onChange={(v) => s.set_({ rowCount: v })} />
          </>
        ) : <div className="col-span-2 flex items-end pb-1 text-xs text-slate-500">Espacement conseillé : {spec.spacingCm} cm</div>}
      </div>
      <p className="mt-1.5 text-center text-xs font-semibold text-rust">{hint}</p>
    </div>
  );
}
