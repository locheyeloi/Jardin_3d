import { useMemo } from 'react';
import { CropIcon } from './CropIcon';
import { CropOptions } from './app/CropPicker';
import { ChevronDown, ChevronUp, Copy, Trash2 } from 'lucide-react';
import { useStore } from '../store';
import { STRUCTURES } from '../config/structures';
import { CATALOG, getSpec } from '../config/catalog';
import { overlappingIds } from '../lib/geometry';
import { NumField, Seg, Toggle } from './widgets';
import { SOILS, IRRIGATION } from '../agro/water';
import { fmtShort } from '../agro/dates';
import type { MetaAgro } from '../types';

const norm = (d: number) => ((Math.round(d) % 360) + 360) % 360;

export function Panel() {
  const sel = useStore((s) => s.selection), garden = useStore((s) => s.garden), collapsed = useStore((s) => s.panelCollapsed);
  const st = useStore.getState();
  const rotSnap = useStore((s) => s.rotSnap);
  const over = useMemo(() => overlappingIds(garden.structures), [garden.structures]);
  const s = sel?.kind === 'structure' ? garden.structures.find((x) => x.id === sel.id) : undefined;
  const p = sel?.kind === 'plant' ? garden.plants.find((x) => x.id === sel.id) : undefined;
  const zone = useStore((x) => x.agro.zones.find((z) => z.id === s?.id)), gInfo = useStore((x) => (p ? x.agro.growth[p.id] : undefined));
  if (!s && !p) return null;
  const spec = p ? getSpec(p.type) : null, ss = s ? STRUCTURES[s.type] : null;
  const parent = p?.parentId ? garden.structures.find((x) => x.id === p.parentId) : null;
  const inOrchard = p?.area === 'verger';
  const setMeta = (patch: Partial<MetaAgro>) => s && st.updateStructure(s.id, { metaAgro: { ...(s.metaAgro ?? {}), ...patch } }, { noHistory: true });
  const inside = s ? garden.plants.filter((x) => x.parentId === s.id).length : 0;

  return (
    <div className="pointer-events-auto mx-2 mb-2 flex max-h-[44dvh] flex-col overflow-hidden rounded-[28px] bg-white text-leaf-900 shadow-2xl md:fixed md:bottom-24 md:right-3 md:top-20 md:z-30 md:mx-0 md:mb-0 md:max-h-none md:w-80">
      <button className="flex items-center justify-between gap-2 bg-cream px-3 py-2 text-left" onClick={() => st.set_({ panelCollapsed: !collapsed })}>
        <span className="truncate font-bold">{s ? `${ss!.emoji} ${s.name}` : <><CropIcon id={spec!.id} /> {p!.name || spec!.name}</>}</span>
        {collapsed ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
      </button>
      {!collapsed && (
        <div className="space-y-3 overflow-y-auto overscroll-contain p-3">
          {s && (
            <>
              <input value={s.name} onChange={(e) => st.updateStructure(s.id, { name: e.target.value }, { noHistory: true })} className="h-10 w-full rounded-lg border border-slate-300 px-2 font-semibold" aria-label="Nom" />
              <div className="grid grid-cols-3 gap-2">
                <NumField label="Larg." value={s.width} min={ss!.limits.width[0]} max={ss!.limits.width[1]} onChange={(v) => st.updateStructure(s.id, { width: v })} />
                <NumField label="Long." value={s.length} min={ss!.limits.length[0]} max={ss!.limits.length[1]} onChange={(v) => st.updateStructure(s.id, { length: v })} />
                <NumField label="Haut." value={s.height} min={ss!.limits.height[0]} max={ss!.limits.height[1]} onChange={(v) => st.updateStructure(s.id, { height: v })} />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <NumField label="Position x" value={s.x} onChange={(v) => st.updateStructure(s.id, { x: v })} />
                <NumField label="Position z" value={s.z} onChange={(v) => st.updateStructure(s.id, { z: v })} />
              </div>
              <div>
                <span className="mb-0.5 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">Rotation : {norm(s.rotation)}°</span>
                <div className="flex items-center gap-2">
                  <button className="h-9 rounded-lg bg-cream px-3 font-bold" onClick={() => st.updateStructure(s.id, { rotation: norm(s.rotation - 90) })}>−90°</button>
                  <input type="range" min={0} max={rotSnap ? 270 : 359} step={rotSnap ? 90 : 1} value={rotSnap ? Math.round(norm(s.rotation) / 90) * 90 : norm(s.rotation)}
                    onChange={(e) => st.updateStructure(s.id, { rotation: +e.target.value }, { noHistory: false })} className="h-9 flex-1 accent-[#2f5a3f]" />
                  <button className="h-9 rounded-lg bg-cream px-3 font-bold" onClick={() => st.updateStructure(s.id, { rotation: norm(s.rotation + 90) })}>+90°</button>
                </div>
              </div>
              {s.type !== 'bed' && (
                <Seg value={s.open ? 'o' : 'c'} onChange={(v) => st.updateStructure(s.id, { open: v === 'o' })}
                  options={[{ v: 'c', l: 'Fermé' }, { v: 'o', l: { tunnel: 'Extrémités ouvertes', glasshouse: 'Aération ouverte', coldframe: 'Châssis entrouvert', bed: '' }[s.type] }]} />
              )}
              <details className="rounded-xl bg-slate-50 p-2">
                <summary className="cursor-pointer text-sm font-bold">🌿 Agronomie de la zone</summary>
                <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
                  <label>Sol<select className="mt-0.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-1" value={s.metaAgro?.typeSol ?? 'limoneux'} onChange={(e) => setMeta({ typeSol: e.target.value as MetaAgro['typeSol'] })}>{Object.entries(SOILS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></label>
                  <label>Exposition<select className="mt-0.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-1" value={s.metaAgro?.exposition ?? 'sud'} onChange={(e) => setMeta({ exposition: e.target.value as MetaAgro['exposition'] })}>{['sud', 'est', 'ouest', 'nord', 'mi-ombre'].map((k) => <option key={k} value={k}>{k}</option>)}</select></label>
                  <label className="col-span-2">Arrosage<select className="mt-0.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-1" value={s.metaAgro?.modeArrosage ?? 'arrosoir'} onChange={(e) => setMeta({ modeArrosage: e.target.value as MetaAgro['modeArrosage'] })}>{Object.entries(IRRIGATION).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></label>
                </div>
                <Toggle label="Sous abri (climat intérieur estimé)" checked={s.metaAgro?.sousAbri ?? s.type !== 'bed'} onChange={(v) => setMeta({ sousAbri: v })} />
                <Toggle label="Voile de protection" checked={!!s.metaAgro?.voileProtection} onChange={(v) => setMeta({ voileProtection: v })} />
                {zone?.water && <p className="text-xs text-slate-600">💧 Réserve {Math.round(zone.water.pct * 100)} % · {zone.water.text}</p>}
                {zone && zone.diseases.filter((r) => r.level > 0).map((r) => <p key={r.id} className="text-xs text-slate-600">🦠 {r.name} : {r.level === 2 ? 'élevé' : 'moyen'}</p>)}
              </details>
              <p className="text-xs text-slate-500">{inside} plant(s) à l'intérieur · surface {(s.width * s.length).toFixed(1)} m²</p>
              {over.has(s.id) && <p className="rounded-lg bg-red-50 p-2 text-sm font-semibold text-red-700">⚠ Cette structure chevauche une autre structure.</p>}
              <div className="grid grid-cols-2 gap-2">
                <button className="flex items-center justify-center gap-1 rounded-xl bg-cream py-2.5 font-bold" onClick={() => st.duplicateStructure(s.id)}><Copy size={16} />Dupliquer</button>
                <button className="flex items-center justify-center gap-1 rounded-xl bg-red-50 py-2.5 font-bold text-red-700" onClick={() => st.deleteStructure(s.id)}><Trash2 size={16} />Supprimer</button>
              </div>
            </>
          )}
          {p && spec && (
            <>
              <div className="grid grid-cols-2 gap-2">
                <select value={p.type} onChange={(e) => st.updatePlant(p.id, { type: e.target.value })} className="h-10 rounded-lg border border-slate-300 bg-white px-2 font-semibold">
                  <CropOptions list={CATALOG} />
                  {!CATALOG.some((c) => c.id === p.type) && <option value={p.type}>{p.type}</option>}
                </select>
                <input value={p.name ?? ''} placeholder="Nom (optionnel)" onChange={(e) => st.updatePlant(p.id, { name: e.target.value }, { noHistory: true })} className="h-10 rounded-lg border border-slate-300 px-2" />
              </div>
              <label className="block">
                <span className="mb-0.5 flex justify-between text-[11px] font-semibold uppercase tracking-wide text-slate-500"><span>Stade de croissance</span><span>{Math.round(p.growth * 100)}%</span></span>
                <input type="range" min={0} max={100} step={5} value={p.growth * 100} onChange={(e) => st.updatePlant(p.id, { growth: +e.target.value / 100 }, { noHistory: true })} className="h-9 w-full accent-[#2f5a3f]" />
                <span className="flex justify-between text-[11px] text-slate-500"><span>Semis</span><span>Maturité</span></span>
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="block text-sm font-semibold">Variété
                  <input value={p.variete ?? ''} maxLength={60} placeholder="ex. Marmande" onChange={(e) => st.updatePlant(p.id, { variete: e.target.value || undefined }, { noHistory: true })} className="mt-0.5 h-10 w-full rounded-lg border border-slate-300 px-2" /></label>
                <label className="block text-sm font-semibold">Précocité
                  <select value={p.precocite ?? ''} onChange={(e) => st.updatePlant(p.id, { precocite: (e.target.value || undefined) as any }, { noHistory: true })} className="mt-0.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-2">
                    <option value="">Mi-saison</option><option value="precoce">Précoce (≈ −15 %)</option><option value="tardive">Tardive (≈ +15 %)</option></select></label>
              </div>
              <label className="block text-sm font-semibold">Date de plantation / semis
                <input type="date" value={p.datePlantation ?? ''} onChange={(e) => st.updatePlant(p.id, { datePlantation: e.target.value || undefined }, { noHistory: true })} className="mt-0.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-2" />
              </label>
              {gInfo?.auto ? <p className="rounded-lg bg-lime-50 p-2 text-xs text-lime-900">🌡️ Stade calculé par degrés-jours : <b>{Math.round(gInfo.value * 100)} %</b> ({gInfo.gdd} °j){gInfo.eta ? ` · maturité estimée vers le ${fmtShort(gInfo.eta)}` : ''}</p>
                : p.datePlantation && <p className="text-xs text-slate-500">Activez « Croissance automatique » (Agro → Réglages) pour piloter le stade par la chaleur cumulée.</p>}
              <div className="grid grid-cols-2 gap-2">
                <NumField label="Position x" value={p.x} onChange={(v) => st.updatePlant(p.id, { x: v })} />
                <NumField label="Position z" value={p.z} onChange={(v) => st.updatePlant(p.id, { z: v })} />
              </div>
              <p className="text-xs text-slate-500">{inOrchard ? 'Dans le verger' : parent ? `Dans : ${parent.name}` : 'En pleine terre'} · espacement conseillé {spec.spacingCm} cm · hauteur adulte {spec.heightM} m</p>
              {!inOrchard && <div className="grid grid-cols-2 gap-2">
                <button className="rounded-xl bg-lime-100 py-2.5 text-sm font-bold" onClick={() => st.archivePlants([p.id], 'termine')}>🧺 Fin de culture</button>
                <button className="rounded-xl bg-[#f3ecd2] py-2.5 text-sm font-bold text-[#6b5115]" onClick={() => st.archivePlants([p.id], 'echec')}>🌱 Échec de levée</button>
              </div>}
              <div className="grid grid-cols-2 gap-2">
                <button className="flex items-center justify-center gap-1 rounded-xl bg-cream py-2.5 font-bold" onClick={() => st.duplicatePlant(p.id)}><Copy size={16} />Dupliquer</button>
                <button className="flex items-center justify-center gap-1 rounded-xl bg-red-50 py-2.5 font-bold text-red-700" onClick={() => st.deletePlant(p.id)}><Trash2 size={16} />Supprimer</button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
