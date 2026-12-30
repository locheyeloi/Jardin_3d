import { useStore, type AgroTab } from '../../store';
import { Sheet } from '../widgets';
import { Today } from './Today';
import { WeatherTab } from './Weather';
import { CalendarTab } from './Calendar';
import { JournalTab } from './Journal';
import { BilansTab } from './Bilans';
import { AgroSettingsTab } from './AgroSettings';

const TABS: Array<{ v: AgroTab; l: string }> = [{ v: 'today', l: "Aujourd'hui" }, { v: 'meteo', l: 'Météo' }, { v: 'calendrier', l: 'Calendrier' }, { v: 'carnet', l: 'Carnet' }, { v: 'bilans', l: 'Bilans' }, { v: 'reglages', l: 'Réglages' }];
export function AgroSheet({ close }: { close: () => void }) {
  const tab = useStore((s) => s.agroTab);
  return (
    <Sheet title="Agronomie" onClose={close} tall>
      <div className="no-scrollbar sticky -top-4 z-10 -mx-4 mb-3 flex gap-1 overflow-x-auto bg-white px-4 pb-2 pt-1">
        {TABS.map((t) => <button key={t.v} onClick={() => useStore.setState({ agroTab: t.v })} className={`shrink-0 rounded-full px-3 py-1.5 text-sm font-bold ${tab === t.v ? 'bg-leaf-800 text-white' : 'bg-slate-100'}`}>{t.l}</button>)}
      </div>
      {tab === 'today' && <Today />}{tab === 'meteo' && <WeatherTab />}{tab === 'calendrier' && <CalendarTab />}
      {tab === 'carnet' && <JournalTab />}{tab === 'bilans' && <BilansTab />}{tab === 'reglages' && <AgroSettingsTab />}
    </Sheet>
  );
}
