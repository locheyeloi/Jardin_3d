import type { ReactNode } from 'react';
import { Cloud, CloudRain, CloudSun, Snowflake, Sun } from 'lucide-react';
import type { Day } from '../../agro/weather';

export const Card = ({ children, className = '' }: { children: ReactNode; className?: string }) => <section className={`rounded-[28px] bg-white p-4 shadow-[0_2px_14px_rgba(35,58,47,0.07)] md:p-5 ${className}`}>{children}</section>;
export const Title = ({ children, right }: { children: ReactNode; right?: ReactNode }) => <div className="mb-2 flex items-center justify-between gap-2"><h2 className="text-xl font-extrabold text-leaf-900">{children}</h2>{right}</div>;
export const Pill = ({ children, onClick, className = '' }: { children: ReactNode; onClick?: () => void; className?: string }) => <button onClick={onClick} className={`inline-flex items-center gap-1.5 rounded-full bg-cream px-3 py-1.5 text-sm font-bold text-leaf-900 active:scale-95 ${className}`}>{children}</button>;
export const Primary = ({ children, onClick, className = '' }: { children: ReactNode; onClick?: () => void; className?: string }) => <button onClick={onClick} className={`inline-flex items-center justify-center gap-2 rounded-full bg-brand px-5 py-3 font-bold text-white active:scale-95 ${className}`}>{children}</button>;
export function PageHead({ title, sub, badge, right }: { title: string; sub: string; badge?: number; right?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3 pb-3">
      <div>
        <h1 className="flex items-center gap-2 font-serif text-3xl font-black text-leaf-900">{title}{!!badge && <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-rust px-1.5 font-sans text-xs font-bold text-white">{badge}</span>}</h1>
        <p className="text-sm text-slate-600">{sub}</p>
      </div>{right}
    </header>);
}
export function wxIcon(d: Day, size = 24) {
  if (d.snow > 0.2) return <Snowflake size={size} />;
  if (d.precip >= 1) return <CloudRain size={size} />;
  if (d.rhMean < 65 && d.et0 > 1.5) return <Sun size={size} />;
  if (d.rhMean < 80) return <CloudSun size={size} />;
  return <Cloud size={size} />;
}
export const wxLabel = (d: Day) => (d.snow > 0.2 ? 'Neige' : d.precip >= 5 ? 'Pluvieux' : d.precip >= 1 ? 'Averses' : d.rhMean < 65 ? 'Ensoleillé' : d.rhMean < 80 ? 'Éclaircies' : 'Nuageux');
export function Ring({ value, size = 96 }: { value: number; size?: number }) {
  const r = size / 2 - 8, c = 2 * Math.PI * r;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90"><circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#ecece4" strokeWidth="8" /><circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#a8532f" strokeWidth="8" strokeLinecap="round" strokeDasharray={`${(c * value) / 100} ${c}`} /></svg>
      <span className="absolute inset-0 flex items-center justify-center text-3xl font-black text-leaf-900">{value}</span>
    </div>);
}
export const riskPct = (l: number) => (l === 2 ? 90 : l === 1 ? 55 : 15);
export const riskBar = (l: number) => (l === 2 ? 'bg-[#d9a98a]' : l === 1 ? 'bg-[#e3d59a]' : 'bg-[#a9cf9a]');
