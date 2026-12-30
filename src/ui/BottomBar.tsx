import { Check, Home, ListChecks, MousePointer2, Ruler, Sprout } from 'lucide-react';
import { useStore } from '../store';

export function BottomBar() {
  const view = useStore((s) => s.view), multi = useStore((s) => s.multi), tool = useStore((s) => s.tool), sheet = useStore((s) => s.sheet), setTool = useStore((s) => s.setTool), open = useStore((s) => s.openSheet);
  const Btn = ({ active, onClick, icon, label }: { active: boolean; onClick: () => void; icon: React.ReactNode; label: string }) => (
    <button onClick={onClick} className={`flex flex-1 flex-col items-center gap-0.5 rounded-2xl py-2 text-[11px] font-bold active:scale-95 ${active ? 'bg-white/15 text-white ring-1 ring-white/20' : 'text-white/85'}`}>
      {icon}{label}
    </button>
  );
  return (
    <div className="pointer-events-auto bg-side px-2 pb-[calc(0.4rem+env(safe-area-inset-bottom))] pt-1.5 backdrop-blur">
      <div className="mx-auto flex max-w-xl gap-1">
        <Btn active={tool === 'select' && !sheet && !multi} onClick={() => { setTool('select'); useStore.getState().setMulti(false); open(null); }} icon={<MousePointer2 size={22} />} label="Sélection" />
        <Btn active={multi} onClick={() => { open(null); useStore.getState().setMulti(!multi); }} icon={<ListChecks size={22} />} label="Multi" />
        {view === 'jardin' && <Btn active={sheet === 'structures'} onClick={() => open('structures')} icon={<Home size={22} />} label="Structure" />}
        <Btn active={tool !== 'select' || sheet === 'plants'} onClick={() => open('plants')} icon={<Sprout size={22} />} label="Plante / rangée" />
        <Btn active={false} onClick={() => { const st = useStore.getState(); st.setTool('select'); st.setMulti(false); st.set_({ editing: false, selection: null, sheet: null }); }} icon={<Check size={22} />} label="Terminé" />
        <Btn active={sheet === 'terrain'} onClick={() => open('terrain')} icon={<Ruler size={22} />} label="Terrain" />
      </div>
    </div>
  );
}
