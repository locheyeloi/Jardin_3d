import { addDays, fmtShort } from '../../agro/dates';
import { useStore } from '../../store';
import { getSpec } from '../../config/catalog';
import { Sheet } from '../widgets';
import { Micro, Bar, Tag, Conf, riskLabel, riskTag, waterColor } from '../agro/bits';
import { CalendarTab } from '../agro/Calendar';
import { JournalTab } from '../agro/Journal';
import { BilansTab } from '../agro/Bilans';
import { AgroSettingsTab } from '../agro/AgroSettings';
import { doExport, doImport } from '../actions';
import { PESTS } from '../../agro/models';
import { AddCulture } from './AddCulture';
import { Optimizer } from './Optimizer';
import { PlanAdd } from './PlanAdd';

export function Sheets2({ sheet, close }: { sheet: string; close: () => void }) {
  if (sheet === 'settings') return <Sheet title="Emplacement & alertes" onClose={close} tall><AgroSettingsTab /></Sheet>;
  if (sheet === 'declarer') return <Sheet title="Déclarer" onClose={close} tall><JournalTab /></Sheet>;
  if (sheet === 'calendar') return <Sheet title="Calendrier cultural" onClose={close} tall><CalendarTab /></Sheet>;
  if (sheet === 'bilans') return <Sheet title="Bilans" onClose={close} tall><BilansTab /></Sheet>;
  if (sheet === 'optimiser') return <Optimizer close={close} />;
  if (sheet === 'planAdd') return <PlanAdd close={close} />;
  if (sheet === 'addCulture') return <AddCulture close={close} />;
  if (sheet === 'detail') return <Detail close={close} />;
  if (sheet === 'connect') return (
    <Sheet title="Objets connectés" onClose={close}>
      <p className="text-sm text-slate-700">La liaison avec des comptes Gardena ou Netatmo n'est pas disponible dans cette version (elle demande un serveur et une autorisation OAuth).</p>
      <p className="mt-2 text-sm text-slate-700">En attendant, vous pouvez saisir à la main une mesure d'humidité du sol : elle recalibre le bilan hydrique de la zone, comme le ferait une sonde.</p>
      <button className="mt-3 w-full rounded-full bg-brand py-3 font-bold text-white" onClick={() => useStore.getState().openSheet('declarer')}>Saisir une mesure</button>
    </Sheet>);
  if (sheet === 'members') return (
    <Sheet title="Partage" onClose={close}>
      <p className="text-sm text-slate-700">Le jardin est enregistré sur cet appareil. Pour le partager ou le sauvegarder, exportez-le en fichier JSON ; la personne qui le reçoit l'importe dans son application. Le travail à plusieurs en temps réel n'est pas inclus.</p>
      <div className="mt-3 grid gap-2"><button className="rounded-xl bg-slate-100 p-3 text-left font-semibold" onClick={doExport}>⬇ Exporter le jardin (JSON)</button><button className="rounded-xl bg-slate-100 p-3 text-left font-semibold" onClick={() => { close(); doImport(); }}>⬆ Importer un jardin (JSON)</button></div>
    </Sheet>);
  return null;
}

function Detail({ close }: { close: () => void }) {
  const s = useStore(), kind = s.sheetArg ?? 'eau', zones = s.agro.zones.filter((z) => z.plantIds.length), today = s.agro.today;
  const title = kind === 'eau' ? 'Irrigation' : kind === 'maladies' ? 'Maladies' : 'Ravageurs';
  return (
    <Sheet title={title} onClose={close} tall>
      {zones.length === 0 && <p className="text-sm text-slate-600">Ajoutez des cultures pour obtenir ces conseils.</p>}
      <div className="space-y-3">{zones.map((z) => (
        <div key={z.id} className="rounded-2xl bg-slate-50 p-3 text-sm">
          <b className="text-base">{z.name}</b>
          {kind === 'eau' && z.water && <div className="mt-1.5"><div className="mb-0.5 flex justify-between text-xs font-semibold"><span>💧 Réserve en eau</span><span>{Math.round(z.water.pct * 100)} %</span></div><Bar value={z.water.pct * 100} color={waterColor(z.water.status)} />
            <p className="mt-1.5">{z.water.text} {z.water.waterInDays != null && z.water.waterInDays > 0 ? `Prochain arrosage vers ${fmtShort(addDays(today, z.water.waterInDays))}.` : ''}</p>
            <p className="text-xs text-slate-500">{Math.round(z.water.dr)} mm d'épuisement / {Math.round(z.water.raw)} mm facilement utilisables · environ {Math.round(z.water.litres)} L pour remplir.</p></div>}
          {kind === 'eau' && <div className="mt-1.5 space-y-1 text-xs"><Micro z={z} /></div>}
          {kind === 'eau' && z.frost && <p className="mt-1">❄️ Gel possible le {fmtShort(z.frost.date)} ({z.frost.tmin.toFixed(0)} °C) : {z.frost.species.map((x) => getSpec(x).name).join(', ')}.</p>}
          {kind === 'maladies' && z.diseases.map((r) => <div key={r.id} className="mt-2"><p><Tag className={riskTag(r.level)}>{riskLabel(r.level)}</Tag> <b>{r.name}</b> <Conf published={r.published} /> <span className="text-[11px] text-slate-500">{r.model}</span></p><p className="text-slate-600">{r.detail}</p></div>)}
          {kind === 'ravageurs' && z.pests.map((p) => <div key={p.id} className="mt-2"><p>🐛 <b>{p.name}</b> <Conf published={!p.indicative} /> — {p.dd} °j{p.next ? ` · ${p.next.label}${p.next.inDays != null ? ` dans ≈ ${p.next.inDays} j` : ''}` : ' · tous les stades passés'}</p><Biofix id={p.id} first={PESTS.find((x) => x.id === p.id)?.events[0].label ?? ''} /></div>)}
        </div>))}</div>
    </Sheet>);
}

/** Saisie du biofix : date de la 1re capture / observation de l'insecte, qui recale le cumul de degrés-jours. */
function Biofix({ id, first }: { id: string; first: string }) {
  const bf = useStore((s) => s.agroSettings.biofix?.[id]), set = useStore((s) => s.setAgroSettings), all = useStore((s) => s.agroSettings.biofix);
  const put = (v: string) => { const n = { ...(all ?? {}) }; if (v) n[id] = v; else delete n[id]; set({ biofix: n }); };
  return (
    <label className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-600">
      <span>Biofix : 1re observation ou capture</span>
      <input type="date" value={bf ?? ''} max={new Date().toISOString().slice(0, 10)} onChange={(e) => put(e.target.value)} className="h-8 rounded-lg border border-slate-300 bg-white px-2" />
      {bf && <button type="button" onClick={() => put('')} className="rounded-full bg-slate-200 px-2 py-0.5 font-bold">Effacer</button>}
      <span className="basis-full text-[11px] text-slate-500">Recale le cumul sur le stade « {first} ». Utile si vous piégez ou observez l'insecte chez vous.</span>
    </label>);
}
