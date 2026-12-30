import type { ReactNode } from 'react';

export const Card = ({ children, className = '' }: { children: ReactNode; className?: string }) => <div className={`rounded-2xl border border-slate-200 bg-white p-3 ${className}`}>{children}</div>;
export const H = ({ children }: { children: ReactNode }) => <h3 className="mb-1.5 mt-4 text-xs font-extrabold uppercase tracking-wide text-slate-500 first:mt-0">{children}</h3>;
export function Bar({ value, color = 'bg-lime-500' }: { value: number; color?: string }) {
  return <div className="h-2 overflow-hidden rounded-full bg-slate-200"><div className={`h-full rounded-full ${color}`} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} /></div>;
}
export const levelColor = (n: number) => (n >= 75 ? 'bg-lime-500' : n >= 50 ? 'bg-yellow-400' : n >= 25 ? 'bg-orange-500' : 'bg-red-500');
export const riskTag = (l: number) => (l === 2 ? 'bg-red-100 text-red-700' : l === 1 ? 'bg-amber-100 text-amber-800' : 'bg-emerald-50 text-emerald-700');
export const riskLabel = (l: number) => (l === 2 ? 'Élevé' : l === 1 ? 'Moyen' : 'Faible');
export const Tag = ({ children, className = '' }: { children: ReactNode; className?: string }) => <span className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-bold ${className}`}>{children}</span>;
import type { ZoneAgro } from '../../agro/engine';
import { getSpec } from '../../config/catalog';
import { sunClass } from '../../agronomy/shade';
/** Microclimat d'une zone : ensoleillement direct, température sous abri, excès d'eau (modèles de src/agronomy/). */
export function Micro({ z }: { z: ZoneAgro }) {
  const w = z.water;
  return (<>
    {z.sun && <p>☀️ Soleil direct : <b>{z.sun.today.toFixed(1)} h</b> aujourd'hui, <b>{z.sun.summer.toFixed(1)} h</b> au 21 juin ({sunClass(z.sun.summer)}).{z.sun.short && z.sun.species.length > 0 ? <span className="text-amber-800"> Insuffisant pour {z.sun.species.slice(0, 3).map((s) => getSpec(s).name).join(', ')} (≥ {z.sun.need} h conseillées).</span> : ''}</p>}
    {z.thermal && <p>🌡️ Sous abri, 3 prochains jours : {z.thermal.tmin.toFixed(0)} à {z.thermal.tmax.toFixed(0)} °C{z.thermal.tmaxOpen != null ? ` (≈ ${z.thermal.tmaxOpen.toFixed(0)} °C au plus chaud si ouvert)` : ''}. <span className="text-slate-500">Estimation sans capteur.</span></p>}
    {w && <p className="text-slate-500">Évaporation du sol Ke = {w.ke.toFixed(2)} (transpiration Kcb = {w.kcb.toFixed(2)}){z.meta.paillage && z.meta.paillage !== 'aucun' ? ` · paillage ${z.meta.paillage}` : ''}.</p>}
    {w && w.hypoxia > 0 && <p className="text-amber-800">💦 Excès d'eau depuis {w.satDays} jours : risque d'asphyxie racinaire{w.hypoxia === 2 ? ' élevé' : ''}.</p>}
  </>);
}
export const waterColor = (status: string) => (status === 'critique' ? 'bg-red-500' : status === 'arroser' ? 'bg-orange-500' : status === 'surveiller' ? 'bg-yellow-400' : 'bg-sky-500');
export const ALERT_ICON: Record<string, string> = { gel: '❄️', chaleur: '🔥', pluie: '🌧️', vent: '💨', neige: '🌨️' };
export const ACTION: Record<string, { label: string; icon: string }> = { arroser: { label: 'Arroser', icon: '💧' }, proteger: { label: 'Protéger', icon: '🛡️' }, surveiller: { label: 'Surveiller / traiter', icon: '🔍' }, recolter: { label: 'Récolter', icon: '🧺' }, semer: { label: 'Semer / planter', icon: '🌱' } };

/** Badge de fiabilité d'un modèle : publié (référence scientifique) ou indicatif (règle simplifiée / ordre de grandeur). */
export const Conf = ({ published }: { published: boolean }) => (
  <Tag className={published ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}>{published ? 'Modèle publié' : 'Indicatif'}</Tag>);
