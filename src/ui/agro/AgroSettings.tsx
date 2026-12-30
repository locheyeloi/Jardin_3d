import { useState } from 'react';
import { SOURCES } from '../../agronomy/sources';
import { useStore } from '../../store';
import { geocode } from '../../agro/weather';
import { JOURS } from '../../agro/dates';
import { DISEASES, PESTS } from '../../agro/models';
import { NumField, Seg, Toggle } from '../widgets';
import { Card, H, Tag } from './bits';

export function AgroSettingsTab() {
  const st = useStore.getState(), loc = useStore((s) => s.garden.terrain.localisation), cfg = useStore((s) => s.agroSettings), overlay = useStore((s) => s.overlay);
  const [q, setQ] = useState(''), [res, setRes] = useState<Array<{ nom: string; lat: number; lon: number }>>([]), [msg, setMsg] = useState('');
  const search = async () => { setMsg('Recherche…'); try { const r = await geocode(q); setRes(r); setMsg(r.length ? '' : 'Aucun résultat'); } catch { setMsg('Recherche impossible (réseau ?). Saisissez les coordonnées à la main.'); } };
  const here = () => navigator.geolocation?.getCurrentPosition((p) => { st.setLocalisation({ lat: +p.coords.latitude.toFixed(4), lon: +p.coords.longitude.toFixed(4), nom: 'Ma position' }); setMsg(''); }, () => setMsg('Position refusée ou indisponible.'), { timeout: 10000 });
  const inp = 'h-10 w-full rounded-lg border border-slate-300 bg-white px-2';
  return (
    <div>
      <H>Emplacement du jardin</H>
      <Card className="space-y-2">
        {loc && <p className="text-sm font-bold">📍 {loc.nom ?? 'Position'} ({loc.lat.toFixed(3)}, {loc.lon.toFixed(3)})</p>}
        <div className="flex gap-2"><input className={inp} placeholder="Ville ou adresse" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && search()} /><button className="rounded-lg bg-leaf-800 px-3 font-bold text-white" onClick={search}>OK</button></div>
        {res.map((r) => <button key={r.nom + r.lat} className="block w-full rounded-lg bg-slate-100 p-2 text-left text-sm" onClick={() => { st.setLocalisation({ lat: +r.lat.toFixed(4), lon: +r.lon.toFixed(4), nom: r.nom }); setRes([]); setQ(''); }}>{r.nom}</button>)}
        <button className="w-full rounded-lg bg-slate-100 py-2 font-semibold" onClick={here}>📡 Utiliser ma position</button>
        <div className="grid grid-cols-2 gap-2"><NumField label="Latitude" unit="°" value={loc?.lat ?? 0} min={-90} max={90} step={0.01} decimals={4} onChange={(v) => st.setLocalisation({ lat: v, lon: loc?.lon ?? 0, nom: loc?.nom })} /><NumField label="Longitude" unit="°" value={loc?.lon ?? 0} min={-180} max={180} step={0.01} decimals={4} onChange={(v) => st.setLocalisation({ lat: loc?.lat ?? 0, lon: v, nom: loc?.nom })} /></div>
        {loc && <button className="text-sm font-semibold text-red-600" onClick={() => st.setLocalisation(undefined)}>Retirer la localisation</button>}
        {msg && <p className="text-xs text-amber-700">{msg}</p>}
      </Card>
      <H>Affichage 3D</H>
      <Card><Seg value={overlay} options={[{ v: 'none', l: 'Aucun calque' }, { v: 'eau', l: '💧 Eau' }, { v: 'risques', l: '⚠ Risques' }]} onChange={(v) => st.setPref('overlay', v)} />
        <Toggle label="Croissance automatique (degrés-jours)" checked={cfg.autoGrowth} onChange={(v) => st.setAgroSettings({ autoGrowth: v })} />
        <p className="text-xs text-slate-500">Pilote le stade des plants qui ont une date de plantation. Les autres gardent leur stade manuel.</p></Card>
      <H>Seuils d'alerte météo</H>
      <Card><div className="grid grid-cols-2 gap-2">
        <NumField label="Gel ≤" unit="°C" value={cfg.frost} min={-15} max={10} step={1} decimals={0} onChange={(v) => st.setAgroSettings({ frost: v })} />
        <NumField label="Chaleur ≥" unit="°C" value={cfg.heat} min={20} max={45} step={1} decimals={0} onChange={(v) => st.setAgroSettings({ heat: v })} />
        <NumField label="Pluie ≥" unit="mm/j" value={cfg.rain} min={2} max={100} step={5} decimals={0} onChange={(v) => st.setAgroSettings({ rain: v })} />
        <NumField label="Vent ≥" unit="km/h" value={cfg.wind} min={20} max={120} step={5} decimals={0} onChange={(v) => st.setAgroSettings({ wind: v })} /></div>
        <Toggle label="Alerte neige" checked={cfg.snow} onChange={(v) => st.setAgroSettings({ snow: v })} /></Card>
      <H>Jours où je peux jardiner</H>
      <Card><div className="flex gap-1">{JOURS.map((j, i) => <button key={j} onClick={() => st.setAgroSettings({ availableDays: cfg.availableDays.map((x, k) => (k === i ? !x : x)) })} className={`flex-1 rounded-lg py-2 text-xs font-bold ${cfg.availableDays[i] ? 'bg-lime-400 text-leaf-900' : 'bg-slate-200 text-slate-500'}`}>{j.slice(0, 3)}</button>)}</div>
        <p className="mt-1 text-xs text-slate-500">Les tâches non urgentes sont reportées au prochain jour disponible.</p></Card>
      <H>Modèles utilisés</H>
      <Card className="space-y-2 text-xs">
        <p><b>Eau</b> : bilan hydrique FAO-56 (ET₀ Open-Meteo, coefficient cultural, réserve utile du sol), sans capteur ; recalibrable par une mesure d'humidité saisie au carnet.</p>
        {DISEASES.map((d) => <p key={d.id}><Tag className={d.published ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}>{d.published ? 'publié' : 'simplifié'}</Tag> <b>{d.model}</b> — {d.ref}</p>)}
        <p><b>Ravageurs</b> : degrés-jours cumulés depuis le début de saison, {PESTS.length} espèces (seuils de l'Université du Wisconsin ; « indicatif » = ordre de grandeur).</p>
        <p><b>Croissance &amp; calendrier</b> : degrés-jours par culture et 10 ans d'archive météo locale.</p>
        <p><b>Microclimat</b> : double coefficient cultural Kcb + Ke et paillage (FAO-56), degrés-jours plafonnés, position du soleil et ombrage par lancer de rayons (NOAA), bilan thermique à un nœud des abris, alerte d'asphyxie racinaire.</p>
        <p className="text-slate-500">Valeurs agronomiques indicatives et modifiables dans <code>src/config/catalog.json</code> ; ces calculs aident à décider mais ne remplacent pas l'observation.</p>
      </Card>
      <H>Sources</H>
      <Card className="space-y-1.5 text-xs">{SOURCES.map((s) => <p key={s.id}><a href={s.url} target="_blank" rel="noreferrer" className="font-bold text-brand underline">{s.title}</a><br /><span className="text-slate-500">{s.usedFor}</span></p>)}</Card>
    </div>
  );
}
