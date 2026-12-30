import { useState } from 'react';
import { CropOptions } from '../app/CropPicker';
import { Trash2 } from 'lucide-react';
import { useStore } from '../../store';
import { CATALOG, getSpec } from '../../config/catalog';
import type { JournalType } from '../../types';
import { fmtShort, todayIso } from '../../agro/dates';
import { Card } from './bits';
import { HAND_TEST, handToTheta } from '../../agro/hand';
import { SOILS } from '../../agro/water';

const TYPES: Array<{ v: JournalType; l: string; unit?: 'L' | 'kg' | '%' | 'mm' }> = [
  { v: 'arrosage', l: '💧 Arrosage', unit: 'L' }, { v: 'semis', l: '🌱 Semis' }, { v: 'plantation', l: '🪴 Plantation' }, { v: 'recolte', l: '🧺 Récolte', unit: 'kg' },
  { v: 'traitement', l: '🧴 Traitement' }, { v: 'protection', l: '🛡️ Protection' }, { v: 'observation', l: '🔍 Observation' }, { v: 'sonde', l: '📟 Mesure d\'humidité du sol', unit: '%' }, { v: 'note', l: '📝 Note' },
];
export function JournalTab() {
  const garden = useStore((s) => s.garden), st = useStore.getState();
  const [type, setType] = useState<JournalType>('arrosage'), [zone, setZone] = useState('ground'), [plant, setPlant] = useState(''), [qty, setQty] = useState(''), [note, setNote] = useState(''), [date, setDate] = useState(todayIso());
  const t = TYPES.find((x) => x.v === type)!;
  const names: Record<string, string> = { ground: 'Pleine terre', ...Object.fromEntries(garden.structures.map((s) => [s.id, s.name])), ...(garden.verger ? { verger: 'Verger' } : {}) };
  const zoneSoil = zone === 'ground' ? garden.terrain.metaAgro?.typeSol : zone === 'verger' ? garden.verger?.metaAgro?.typeSol : garden.structures.find((x) => x.id === zone)?.metaAgro?.typeSol;
  const hand = (id: string) => { setQty(String(handToTheta(id, zoneSoil))); setNote((n) => n || `Test de la poignée : ${HAND_TEST.find((x) => x.id === id)!.label.toLowerCase()}`); };
  const add = () => {
    st.addJournal({ date, type, zoneId: zone, plantType: plant || undefined, quantity: qty ? parseFloat(qty.replace(',', '.')) : undefined, unit: t.unit, note: note || undefined });
    setQty(''); setNote(''); st.showToast('Ajouté au carnet');
  };
  const list = [...(garden.journal ?? [])].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 60);
  const inp = 'h-10 w-full rounded-lg border border-slate-300 bg-white px-2';
  return (
    <div>
      <Card className="space-y-2">
        <div className="grid grid-cols-2 gap-2">
          <select className={inp} value={type} onChange={(e) => setType(e.target.value as JournalType)}>{TYPES.map((x) => <option key={x.v} value={x.v}>{x.l}</option>)}</select>
          <input type="date" className={inp} value={date} onChange={(e) => setDate(e.target.value)} />
          <select className={inp} value={zone} onChange={(e) => setZone(e.target.value)}>{Object.entries(names).map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select>
          <select className={inp} value={plant} onChange={(e) => setPlant(e.target.value)}><option value="">Plante (facultatif)</option><CropOptions list={CATALOG} /></select>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {t.unit && <input className={inp} inputMode="decimal" placeholder={`Quantité (${t.unit})`} value={qty} onChange={(e) => setQty(e.target.value)} />}
          <input className={`${inp} ${t.unit ? '' : 'col-span-2'}`} placeholder="Note" value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
        {type === 'sonde' && (
          <div>
            <p className="mb-1 text-xs font-semibold text-slate-600">Pas de sonde ? Test de la poignée (terre prise à 10-15 cm, pressée dans la main) :</p>
            <div className="flex flex-wrap gap-1.5">{HAND_TEST.map((h) => <button key={h.id} type="button" title={h.hint} onClick={() => hand(h.id)} className="rounded-full bg-cream px-3 py-1.5 text-xs font-bold">{h.label}</button>)}</div>
            <p className="mt-1 text-[11px] text-slate-500">Converti en % d'humidité du sol selon le type de sol de la zone ({zoneSoil ? SOILS[zoneSoil].label : 'non renseigné : limoneux par défaut'}). Précision : ± une classe (méthode USDA NRCS).</p>
          </div>)}
        {type === 'sonde' && <p className="text-xs text-slate-500">Humidité volumique mesurée (%) : recalibre le bilan hydrique de la zone, comme le ferait une sonde.</p>}
        {type === 'traitement' && <p className="text-xs text-slate-500">Remet à zéro le cumul de sévérité TOMCAST de la zone.</p>}
        <button onClick={add} className="w-full rounded-xl bg-leaf-800 py-2.5 font-bold text-white">Ajouter au carnet</button>
      </Card>
      <ul className="mt-3 space-y-1.5">
        {list.length === 0 && <li className="text-sm text-slate-500">Carnet vide. Les tâches cochées dans « Aujourd'hui » s'y ajoutent automatiquement.</li>}
        {list.map((j) => (
          <li key={j.id} className="flex items-start justify-between gap-2 rounded-xl bg-slate-50 p-2 text-sm">
            <div><b>{fmtShort(j.date)}</b> · {TYPES.find((x) => x.v === j.type)?.l ?? j.type} · {names[j.zoneId ?? 'ground'] ?? '—'}{j.plantType ? ` · ${getSpec(j.plantType).name}` : ''}{j.quantity != null ? ` · ${j.quantity} ${j.unit ?? ''}` : ''}{j.note ? <span className="block text-slate-500">{j.note}</span> : null}</div>
            <button onClick={() => st.removeJournal(j.id)} aria-label="Supprimer" className="shrink-0 p-1 text-slate-400"><Trash2 size={16} /></button>
          </li>))}
      </ul>
    </div>
  );
}
