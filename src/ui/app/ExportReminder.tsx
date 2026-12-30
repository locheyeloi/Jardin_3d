import { useEffect, useState } from 'react';
import { useStore } from '../../store';
import { ageDays, isPersisted } from '../../lib/storage';
import { doExport } from '../actions';

const DAY = 864e5;
/** Faut-il rappeler la sauvegarde ? Jardin non vide ET (jamais exporté, ou dernier export > 14 jours) ET rappel non reporté. */
export function useExportDue(): boolean {
  const g = useStore((s) => s.garden), last = useStore((s) => s.lastExport), snooze = useStore((s) => s.exportSnooze);
  const filled = g.plants.length >= 3 || g.structures.length >= 2;
  const age = ageDays(last);
  return filled && (age == null || age > 14) && !(snooze && Date.now() - snooze < 7 * DAY);
}

/** Bandeau de rappel : les données ne sont que sur cet appareil, le JSON exporté est la seule vraie sauvegarde. */
export function ExportReminder() {
  const due = useExportDue(), last = useStore((s) => s.lastExport), st = useStore.getState();
  if (!due) return null;
  const age = ageDays(last);
  return (
    <div className="mb-3 flex flex-wrap items-center gap-2 rounded-2xl bg-[#f3ecd2] px-4 py-3 text-sm text-[#6b5115]">
      <span className="flex-1">💾 {age == null ? 'Aucune sauvegarde exportée.' : `Dernière sauvegarde il y a ${age} jours.`} Vos données ne sont que sur cet appareil.</span>
      <button onClick={() => void doExport()} className="rounded-full bg-brand px-3 py-1.5 font-bold text-white">Exporter</button>
      <button onClick={() => st.setPref('exportSnooze', Date.now())} className="rounded-full bg-white/70 px-3 py-1.5 font-bold">Plus tard</button>
    </div>);
}

/** Ligne d'état de la sauvegarde (carte « Données » de l'onglet Jardin). */
export function BackupStatus() {
  const last = useStore((s) => s.lastExport), [pers, setPers] = useState<boolean | null>(null);
  useEffect(() => { void isPersisted().then(setPers); }, []);
  const age = ageDays(last);
  return (
    <ul className="mb-3 space-y-1 text-sm text-slate-600">
      <li>📦 Dernier export : <b>{age == null ? 'jamais' : age === 0 ? "aujourd'hui" : `il y a ${age} j`}</b></li>
      <li>🔒 Stockage protégé du navigateur : <b>{pers == null ? 'non pris en charge' : pers ? 'oui' : 'non accordé (iOS peut purger les données d\'un site peu utilisé)'}</b></li>
    </ul>);
}
