import { Activity, Map as MapIcon, Plus, Sprout, Sun } from 'lucide-react';
import { useStore, type Page } from '../../store';
import { TodayPage } from './TodayPage';
import { SuiviPage } from './SuiviPage';
import { CulturesPage } from './CulturesPage';
import { JardinPage, useMissing } from './JardinPage';

export function Shell() {
  const page = useStore((s) => s.page), set = useStore((s) => s.set_), n = useStore((s) => s.agro.tasks.filter((t) => t.due <= s.agro.today).length), miss = useMissing().length;
  const items: Array<[Page, string, React.ReactNode, number]> = [['today', "Aujourd'hui", <Sun size={24} />, n], ['suivi', 'Suivi', <Activity size={24} />, 0], ['cultures', 'Cultures', <Sprout size={24} />, 0], ['jardin', 'Jardin', <MapIcon size={24} />, miss]];
  return (
    <div className="fixed inset-0 flex flex-col bg-cream text-leaf-900 md:flex-row">
      <nav className="order-2 flex shrink-0 justify-around bg-side px-2 pb-[calc(0.4rem+env(safe-area-inset-bottom))] pt-1.5 md:order-1 md:w-28 md:flex-col md:items-stretch md:justify-start md:gap-3 md:px-3 md:py-6">
        {items.map(([p, l, ic, b]) => (
          <button key={p} onClick={() => set({ page: p })} aria-label={l} className={`relative flex flex-1 flex-col items-center gap-0.5 rounded-2xl px-1 py-2 text-[11px] font-bold md:flex-none md:py-3.5 ${page === p ? 'bg-white/15 text-white ring-1 ring-white/20' : 'text-white/85'}`}>
            <span className="relative">{ic}{b > 0 && <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rust px-1 text-[10px] text-white">{b}</span>}</span>{l}
          </button>))}
      </nav>
      <main className="relative order-1 min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-28 pt-[calc(1rem+env(safe-area-inset-top))] md:order-2 md:px-8 md:pt-6">
        <div className="mx-auto max-w-6xl">
          {page === 'today' && <TodayPage />}{page === 'suivi' && <SuiviPage />}{page === 'cultures' && <CulturesPage />}{page === 'jardin' && <JardinPage />}
        </div>
        <button onClick={() => useStore.getState().openSheet('declarer')} className="fixed bottom-24 right-4 z-30 flex items-center gap-2 rounded-full bg-brand px-5 py-3.5 text-lg font-bold text-white shadow-xl active:scale-95 md:bottom-6 md:right-8"><Plus size={22} />Déclarer</button>
      </main>
    </div>);
}
