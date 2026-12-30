import { useEffect, useState, type ReactNode } from 'react';
import { Minus, Plus, X } from 'lucide-react';

export function IconBtn({ active, onClick, label, children, className = '' }: { active?: boolean; onClick: () => void; label: string; children: ReactNode; className?: string }) {
  return (
    <button aria-label={label} title={label} onClick={onClick}
      className={`flex h-10 w-9 shrink-0 items-center justify-center rounded-full transition-colors active:scale-95 ${active ? 'bg-brand text-white' : 'bg-cream text-leaf-900'} ${className}`}>
      {children}
    </button>
  );
}

export function NumField({ label, value, onChange, min = -1e6, max = 1e6, step = 0.1, unit = 'm', decimals = 2 }:
  { label: string; value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number; unit?: string; decimals?: number }) {
  const fmt = (v: number) => String(+v.toFixed(decimals));
  const [txt, setTxt] = useState(fmt(value));
  useEffect(() => setTxt(fmt(value)), [value]); // eslint-disable-line react-hooks/exhaustive-deps
  const commit = (v: number) => { if (isFinite(v)) onChange(Math.min(max, Math.max(min, +v.toFixed(decimals)))); };
  return (
    <label className="block min-w-0">
      <span className="mb-0.5 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label} {unit && <span className="normal-case">({unit})</span>}</span>
      <span className="flex items-stretch overflow-hidden rounded-lg border border-slate-300 bg-white">
        <button type="button" className="w-8 shrink-0 bg-cream active:bg-slate-200" onClick={() => commit(value - step)} aria-label="moins"><Minus size={14} className="mx-auto" /></button>
        <input inputMode="decimal" value={txt} onChange={(e) => setTxt(e.target.value)} onBlur={() => commit(parseFloat(txt.replace(',', '.')))}
          onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} className="h-9 w-full min-w-0 text-center font-semibold outline-none" />
        <button type="button" className="w-8 shrink-0 bg-cream active:bg-slate-200" onClick={() => commit(value + step)} aria-label="plus"><Plus size={14} className="mx-auto" /></button>
      </span>
    </label>
  );
}

export function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" onClick={() => onChange(!checked)} className="flex w-full items-center justify-between rounded-lg px-1 py-2 text-left">
      <span className="font-medium">{label}</span>
      <span className={`h-6 w-11 rounded-full p-0.5 transition-colors ${checked ? 'bg-brand' : 'bg-slate-300'}`}>
        <span className={`block h-5 w-5 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-5' : ''}`} />
      </span>
    </button>
  );
}

export function Seg<T extends string | number>({ value, options, onChange }: { value: T; options: Array<{ v: T; l: string }>; onChange: (v: T) => void }) {
  return (
    <div className="flex overflow-hidden rounded-lg border border-slate-300 bg-cream text-sm font-semibold">
      {options.map((o) => (
        <button key={String(o.v)} type="button" onClick={() => onChange(o.v)} className={`flex-1 px-2 py-2 ${o.v === value ? 'bg-brand text-white' : ''}`}>{o.l}</button>
      ))}
    </div>
  );
}

export function Sheet({ title, onClose, children, tall }: { title: string; onClose: () => void; children: ReactNode; tall?: boolean }) {
  return (
    <div className="pointer-events-auto fixed inset-0 z-40 flex flex-col justify-end" onClick={onClose}>
      <div className={`${tall ? "h-[90dvh]" : "max-h-[78dvh]"} overflow-y-auto overscroll-contain rounded-t-[32px] bg-white p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] text-leaf-900 shadow-2xl md:mx-auto md:w-full md:max-w-lg`}
        onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-bold">{title}</h2>
          <button onClick={onClose} aria-label="Fermer" className="rounded-full bg-cream p-2"><X size={18} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}
