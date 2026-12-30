import { Plus } from 'lucide-react';
import { useStore } from '../store';

/** Bascule entre le jardin (pleine terre + structures) et le verger, dans la même vue 3D. */
export function ViewSwitch({ className = '' }: { className?: string }) {
  const view = useStore((s) => s.view), has = useStore((s) => !!s.garden.verger), st = useStore.getState();
  const B = ({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) => (
    <button onClick={onClick} className={`rounded-full px-3 py-1.5 ${on ? 'bg-brand text-white' : ''}`}>{children}</button>);
  return (
    <div className={`flex w-fit gap-0.5 rounded-full bg-white/95 p-0.5 text-xs font-bold text-leaf-900 shadow ${className}`}>
      <B on={view === 'jardin'} onClick={() => st.setView('jardin')}>🥕 Jardin</B>
      {has ? <B on={view === 'verger'} onClick={() => st.setView('verger')}>🍎 Verger</B>
        : <button onClick={() => st.addVerger()} className="flex items-center gap-1 rounded-full px-3 py-1.5 text-brand"><Plus size={14} />Verger</button>}
    </div>);
}
