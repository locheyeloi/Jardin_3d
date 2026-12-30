import { Bell, ChevronRight, MapPin, Pencil, Radio, Settings, Users } from 'lucide-react';
import { useStore } from '../../store';
import { STRUCTURES } from '../../config/structures';
import { SOILS, IRRIGATION } from '../../agro/water';
import type { Exposure, Irrigation, SoilType } from '../../types';
import { Card, PageHead, Pill, Primary, Ring, Title } from './ui';
import { longDate } from './TodayPage';
import { BackupStatus } from './ExportReminder';
import { doExport, doIcs } from '../actions';

export function useMissing() {
  const g = useStore((s) => s.garden);
  const list: string[] = [];
  if (!g.terrain.localisation) list.push('Emplacement du jardin');
  if (!g.terrain.metaAgro?.typeSol && g.plants.some((p) => !p.parentId && p.area !== 'verger')) list.push('Type de sol — Pleine terre');
  if (!g.verger?.metaAgro?.typeSol && g.plants.some((p) => p.area === 'verger')) list.push('Type de sol — Verger');
  for (const x of g.structures) if (!x.metaAgro?.typeSol && g.plants.some((p) => p.parentId === x.id)) list.push(`Type de sol — ${x.name}`);
  if (g.plants.some((p) => !p.datePlantation)) list.push('Dates de plantation');
  return list;
}
const SOIL_OPT = Object.entries(SOILS).map(([v, o]) => ({ v: v as SoilType, l: o.label }));
const MULCH_OPT = [{ v: 'aucun', l: 'Aucun' }, { v: 'organique', l: 'Organique (paille, BRF)' }, { v: 'plastique', l: 'Plastique' }] as const;
const IRR_OPT = Object.entries(IRRIGATION).map(([v, o]) => ({ v: v as Irrigation, l: o.label }));
const EXPO: Array<{ v: Exposure; l: string }> = [{ v: 'sud', l: 'Sud (ensoleillé)' }, { v: 'est', l: 'Est' }, { v: 'ouest', l: 'Ouest' }, { v: 'nord', l: 'Nord (ombragé)' }, { v: 'mi_ombre', l: 'Mi-ombre' }] as any;

export function JardinPage() {
  const s = useStore(), g = s.garden, loc = g.terrain.localisation, cfg = s.agroSettings, missing = useMissing();
  const score = Math.max(0, Math.round(100 - missing.length * 22 - (g.plants.length === 0 ? 10 : 0)));
  const zones = [{ id: 'ground', name: 'Hors structures', emoji: '🌳', meta: g.terrain.metaAgro, sel: null as string | null }, ...g.structures.map((x) => ({ id: x.id, name: x.name, emoji: STRUCTURES[x.type].emoji, meta: x.metaAgro, sel: x.id as string | null }))];
  const probes = (id: string) => (g.journal ?? []).filter((j) => j.type === 'sonde' && (j.zoneId ?? 'ground') === id).length;
  const edit = (sel: string | null) => { s.setView('jardin'); s.set_({ editing: true, tool: 'select', selection: sel ? { kind: 'structure', id: sel } : null }); };
  const editOrchard = () => { s.setView('verger'); s.set_({ editing: true, tool: 'select' }); };
  const showOrchard = () => { s.setView('verger'); s.set_({ page: 'today' }); };
  const vm = g.verger?.metaAgro ?? {};
  const Sel = ({ value, opts, onChange, ph }: { value?: string; opts: Array<{ v: string; l: string }>; onChange: (v: string) => void; ph: string }) => (
    <select value={value ?? ''} onChange={(e) => onChange(e.target.value)} className={`max-w-[55%] rounded-full px-3 py-1.5 text-sm font-bold ${value ? 'bg-cream' : 'bg-[#f3ecd2] text-[#8a6a1f]'}`}>{!value && <option value="">{ph}</option>}{opts.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}</select>);
  const alertsOn = [['🌡️ Gel', `≤ ${cfg.frost}°`], ['🔥 Chaleur', `≥ ${cfg.heat}°`], ['🌧️ Pluie', `≥ ${cfg.rain} mm`], ['💨 Vent', `≥ ${cfg.wind} km/h`], ...(cfg.snow ? [['🌨️ Neige', 'oui']] : [])];
  return (
    <div>
      <PageHead title={g.name || 'Mon Jardin'} sub={`${longDate()} · ${zones.length} zone${zones.length > 1 ? 's' : ''}`} />
      <Card className="mb-4 grid gap-4 md:grid-cols-[auto_1fr_auto] md:items-center">
        <button onClick={() => s.openSheet('settings')} className="flex h-28 w-full items-center justify-center rounded-3xl bg-side text-white md:w-44"><MapPin size={36} /></button>
        <div><p className="text-2xl font-extrabold">{loc?.nom ?? 'Emplacement à définir'}</p><p className="text-slate-600">{g.terrain.width} × {g.terrain.length} m · {zones.length} zone{zones.length > 1 ? 's' : ''} · {g.plants.length} plants</p>
          <div className="mt-2 flex gap-2"><Pill onClick={() => edit(null)}><Pencil size={15} />Éditer le plan 3D</Pill><Pill onClick={() => s.openSheet('terrain')} className="px-3"><Settings size={16} /></Pill></div></div>
        <div className="flex items-center gap-4 border-slate-200 md:border-l md:pl-5"><Ring value={score} /><div><p className="text-lg font-extrabold">Fiabilité des conseils</p><p className="text-sm text-slate-600">{missing.length ? `${missing.length} information${missing.length > 1 ? 's' : ''} à donner pour l'augmenter` : 'Tout est renseigné'}</p>
          {missing.length > 0 && <ul className="mt-1 text-xs text-slate-500">{missing.slice(0, 3).map((m) => <li key={m}>• {m}</li>)}</ul>}</div></div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)]">
        <div className="space-y-4">
        <Card><Title>🌱 Pleine terre</Title>
          <p className="-mt-1 mb-3 text-sm text-slate-600">Le terrain et ses sous-zones : planches, tunnels, serres et châssis que vous avez créés.</p>
          <div className="space-y-3">{zones.map((z) => {
            const m = z.meta ?? {}, st = g.structures.find((x) => x.id === z.id);
            const set = (p: object) => s.setZoneMeta(z.id, p);
            return (
              <div key={z.id} className="rounded-3xl bg-[#f6f6ef] p-3">
                <div className="mb-2 flex items-center gap-3"><span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-2xl">{z.emoji}</span><b className="flex-1 text-lg">{z.name}</b>
                  <Pill className="bg-white" onClick={() => edit(z.sel)}><Pencil size={14} />Dessiner</Pill></div>
                <div className="space-y-1.5">
                  <Row l="Arrosage"><Sel value={m.modeArrosage} opts={IRR_OPT} ph="À indiquer" onChange={(v) => set({ modeArrosage: v })} /></Row>
                  <Row l="Capteurs"><button onClick={() => s.openSheet('declarer')} className="rounded-full bg-cream px-3 py-1.5 text-sm font-bold">{probes(z.id) ? `${probes(z.id)} mesure(s) manuelle(s)` : 'Aucun'}</button></Row>
                  <Row l="Type de sol"><Sel value={m.typeSol} opts={SOIL_OPT} ph="À indiquer" onChange={(v) => set({ typeSol: v })} /></Row>
                  <Row l="Paillage"><Sel value={m.paillage} opts={MULCH_OPT as any} ph="Aucun" onChange={(v) => set({ paillage: v })} /></Row>
                  <Row l="Environnement"><Sel value={m.exposition} opts={EXPO} ph="Exposition" onChange={(v) => set({ exposition: v })} /></Row>
                  {st && <Row l="Voile d'hivernage"><button onClick={() => set({ voileProtection: !m.voileProtection })} className={`rounded-full px-3 py-1.5 text-sm font-bold ${m.voileProtection ? 'bg-lime-300' : 'bg-cream'}`}>{m.voileProtection ? 'Posé' : 'Non'}</button></Row>}
                </div>
              </div>); })}</div>
        </Card>
        <Card><Title>✨ Optimiser le jardin</Title><p className="mb-3 text-slate-600">Répartit vos cultures dans vos structures selon leurs contraintes (écartements, abris, voisinages, rotation) et peut réorganiser les structures dans le terrain.</p><Primary onClick={() => { s.setOptWish({}); s.openSheet('optimiser'); }}>Lancer l'optimisation</Primary></Card>
        <Card><Title>🍎 Verger</Title>
          {!g.verger ? (<><p className="mb-3 text-slate-600">Le verger regroupe vos arbres fruitiers dans une zone séparée, visible dans la même vue 3D.</p><Primary onClick={() => { s.addVerger(); s.set_({ page: 'today' }); }}>+ Ajouter un verger</Primary></>) : (
            <div className="rounded-3xl bg-[#f6f6ef] p-3">
              <div className="mb-2 flex items-center gap-3"><span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-2xl">🍎</span><div className="flex-1"><b className="text-lg">Verger</b><p className="text-xs text-slate-500">{g.verger.width} × {g.verger.length} m · {g.plants.filter((p) => p.area === 'verger').length} arbre(s)</p></div>
                <Pill className="bg-white" onClick={editOrchard}><Pencil size={14} />Dessiner</Pill></div>
              <div className="space-y-1.5">
                <Row l="Arrosage"><Sel value={vm.modeArrosage} opts={IRR_OPT} ph="À indiquer" onChange={(v) => s.setZoneMeta('verger', { modeArrosage: v as Irrigation })} /></Row>
                <Row l="Type de sol"><Sel value={vm.typeSol} opts={SOIL_OPT} ph="À indiquer" onChange={(v) => s.setZoneMeta('verger', { typeSol: v as SoilType })} /></Row>
                <Row l="Paillage"><Sel value={vm.paillage} opts={MULCH_OPT as any} ph="Aucun" onChange={(v) => s.setZoneMeta('verger', { paillage: v as any })} /></Row>
                <Row l="Environnement"><Sel value={vm.exposition} opts={EXPO} ph="Exposition" onChange={(v) => s.setZoneMeta('verger', { exposition: v as Exposure })} /></Row>
              </div>
              <div className="mt-3 flex gap-2"><Pill className="bg-white" onClick={showOrchard}>Voir en 3D</Pill><Pill className="bg-white text-rust" onClick={() => { if (confirm('Supprimer le verger et ses arbres ?')) s.removeVerger(); }}>Supprimer</Pill></div>
            </div>)}
        </Card>
        </div>

        <div className="space-y-4">
          <Card><Title right={<ChevronRight size={20} className="text-slate-400" />}><span className="flex items-center gap-2"><Radio size={20} className="text-sky-700" />Objets connectés</span></Title>
            <p className="mb-2 text-slate-600">Sonde, station météo ou vanne</p><button onClick={() => s.openSheet('connect')} className="w-full rounded-2xl border-2 border-dashed border-slate-300 py-3 font-bold text-brand">+ Relier un compte</button></Card>
          <div className="grid grid-cols-2 gap-4">
            <button onClick={() => s.openSheet('settings')} className="rounded-[28px] bg-white p-4 text-left shadow-sm"><span className="flex h-11 w-11 items-center justify-center rounded-full bg-orange-100 text-rust"><Bell size={20} /></span><p className="mt-6 text-lg font-extrabold">Alertes</p><p className="text-sm text-slate-600">{alertsOn.length} actives</p></button>
            <button onClick={() => s.openSheet('members')} className="rounded-[28px] bg-white p-4 text-left shadow-sm"><span className="flex h-11 w-11 items-center justify-center rounded-full bg-lime-100 text-brand"><Users size={20} /></span><p className="mt-6 text-lg font-extrabold">Partage</p><p className="text-sm text-slate-600">Export / import</p></button>
          </div>
          <Card><Title>Alertes météo</Title><ul className="space-y-1.5 text-sm">{alertsOn.map(([a, b]) => <li key={a} className="flex justify-between rounded-xl bg-cream px-3 py-2"><span>{a}</span><b>{b}</b></li>)}</ul><Pill className="mt-3" onClick={() => s.openSheet('settings')}>Modifier les seuils</Pill></Card>
          <Card><Title>Données</Title><BackupStatus /><div className="flex flex-wrap gap-2"><Pill onClick={() => void doExport()}>⬇ Exporter</Pill><Pill onClick={() => void doIcs()}>📅 Calendrier (.ics)</Pill><Pill onClick={() => s.openSheet('menu')}>⚙ Menu du jardin</Pill><Pill onClick={() => s.openSheet('declarer')}>📓 Carnet</Pill></div></Card>
        </div>
      </div>
    </div>
  );
}
const Row = ({ l, children }: { l: string; children: React.ReactNode }) => <div className="flex items-center justify-between gap-2 rounded-2xl bg-white px-3 py-2"><span className="text-sm text-slate-600">{l}</span>{children}</div>;
void Primary;
