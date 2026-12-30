import { useStore } from '../store';
import { exportGardenJson, readGardenFile, shareFile } from '../lib/io';
import { buildIcs } from '../lib/ics';
import { zoneOf } from '../lib/geometry';

export const doExport = () => exportGardenJson(useStore.getState().garden).then(() => { const st = useStore.getState(); st.setPref('lastExport', Date.now()); st.showToast('Jardin exporté (JSON)'); });

export function doImport() {
  const i = document.createElement('input');
  i.type = 'file'; i.accept = 'application/json,.json';
  i.onchange = async () => {
    const f = i.files?.[0]; if (!f) return;
    try { useStore.getState().importGarden(await readGardenFile(f)); useStore.getState().showToast('Jardin importé ✔'); }
    catch (e: any) { useStore.getState().showToast('Import impossible : ' + (e?.message ?? 'fichier invalide')); }
  };
  i.click();
}

export async function doUsdz() {
  const st = useStore.getState();
  st.showToast('Génération du modèle AR…');
  try { const { exportUsdz } = await import('../lib/exportUsdz'); await exportUsdz(st.garden); st.showToast('Modèle .usdz prêt'); }
  catch (e: any) { st.showToast('Export USDZ impossible : ' + (e?.message ?? e)); }
}

/** Exporte le planning et les récoltes estimées au format calendrier (.ics) : s'ouvre dans l'app Calendrier d'iOS. */
export async function doIcs() {
  const st = useStore.getState(), g = st.garden, groups = new Map<string, { type: string; zoneId: string; date: string; count: number }>();
  for (const p of g.plants) {
    const eta = st.agro.growth[p.id]?.eta; if (!eta) continue;
    const k = p.type + '|' + zoneOf(p), cur = groups.get(k);
    if (!cur) groups.set(k, { type: p.type, zoneId: zoneOf(p), date: eta, count: 1 }); else { cur.count++; if (eta < cur.date) cur.date = eta; }
  }
  const { text, count } = buildIcs({ garden: g, today: st.agro.today, etas: [...groups.values()] });
  if (!count) { st.showToast('Rien à exporter : ajoutez des lignes au planning ou des dates de plantation'); return; }
  await shareFile(new File([text], 'jardin-calendrier.ics', { type: 'text/calendar' }), g.name);
  st.showToast(`${count} événement${count > 1 ? 's' : ''} exporté${count > 1 ? 's' : ''} (.ics)`);
}
