import { useState } from 'react';
import { Bell, Bug, CalendarRange, Droplets, Shield, Wind, Droplet } from 'lucide-react';
import { useStore } from '../../store';
import { fmtDow } from '../../agro/dates';
import { Card, PageHead, Pill, Title, riskBar, riskPct, wxIcon, wxLabel } from './ui';
import { longDate } from './TodayPage';
import { SoilSowing } from './SoilSowing';
import { riskLabel, waterColor } from '../agro/bits';

export function SuiviPage() {
  const s = useStore(), { agro } = s, zones = agro.zones, loc = s.garden.terrain.localisation;
  const [zid, setZid] = useState<string | null>(null);
  const z = zones.find((x) => x.id === zid) ?? zones.find((x) => x.plantIds.length) ?? zones[0];
  const fc = agro.forecast, d0 = fc[0];
  const pct = z?.water ? Math.round(z.water.pct * 100) : null;
  const open = (k: string) => s.openSheetArg('detail', k);
  const items: Array<[string, string, string, string, React.ReactNode]> = [
    ['eau', 'Irrigation', 'Quand arroser et combien', 'Bilan hydrique FAO-56', <Droplets size={22} />],
    ['maladies', 'Maladies', 'Quand intervenir', 'Modèles épidémiologiques', <Shield size={22} />],
    ['ravageurs', 'Ravageurs', 'Quand observer ou protéger', 'Vols et éclosions en degrés-jours', <Bug size={22} />],
  ];
  const diseaseRows = z ? [...z.diseases].sort((a, b) => b.level - a.level).slice(0, 3) : [], pestRows = z ? [...z.pests].sort((a, b) => Number(b.imminent) - Number(a.imminent)).slice(0, 2) : [];
  const W = 320, H = 110;
  const ser = z?.water?.series ?? [];
  const pts = ser.map((p, i) => { const taw = z!.water!.taw || 1; return [8 + (i * (W - 16)) / Math.max(1, ser.length - 1), 8 + (H - 16) * (p.dr / taw)] as const; });
  const thr = z?.water ? 8 + (H - 16) * (z.water.raw / (z.water.taw || 1)) : H / 2;
  return (
    <div>
      <PageHead title={s.garden.name || 'Mon Jardin'} sub={`${longDate()} · ${zones.length} zone${zones.length > 1 ? 's' : ''}`} />
      {zones.length > 1 && <div className="no-scrollbar mb-3 flex gap-1.5 overflow-x-auto">{zones.map((x) => <button key={x.id} onClick={() => setZid(x.id)} className={`shrink-0 rounded-full px-4 py-2 text-sm font-bold ${x.id === z?.id ? 'bg-brand text-white' : 'bg-white'}`}>{x.name}</button>)}</div>}
      <Card className="grid gap-4 md:grid-cols-[1fr_1.2fr_1.2fr_1.2fr]">
        <div className="self-center"><p className="text-2xl font-extrabold">{z?.name ?? '—'}</p><p className="text-slate-600">{z?.plantIds.length ? `${z.plantIds.length} plant${z.plantIds.length > 1 ? 's' : ''} · ${z.species.length} espèce${z.species.length > 1 ? 's' : ''}` : 'Aucune plante en terre'}{z?.sheltered ? ' · sous abri' : ''}</p></div>
        <div className="rounded-3xl bg-[#dfe7f1] p-4">
          <p className="text-slate-600">Météo</p>
          {d0 ? <><p className="mt-1 flex items-center gap-2 text-3xl font-black"><span className="flex h-11 w-11 items-center justify-center rounded-full bg-white">{wxIcon(d0, 24)}</span>{Math.round((d0.tmin + d0.tmax) / 2)} °C</p>
            <p className="font-semibold">{wxLabel(d0)}</p><p className="mt-2 flex gap-3 text-sm text-slate-700"><span>{Math.round(d0.tmin)}° / {Math.round(d0.tmax)}°</span><span className="flex items-center gap-1"><Droplet size={14} />{d0.precip.toFixed(1)} mm</span><span className="flex items-center gap-1"><Wind size={14} />{Math.round(d0.wind)} km/h</span></p></>
            : <p className="mt-2 text-sm text-slate-600">{loc ? 'Chargement…' : 'Emplacement à indiquer'}</p>}
        </div>
        <div className="rounded-3xl bg-[#f6f6ef] p-4"><p className="text-slate-600">Humidité du sol</p>
          <p className="mt-1 text-3xl font-black">{pct != null ? `${pct} %` : '— %'}</p>
          <div className="mt-3 h-2.5 rounded-full bg-slate-200"><div className={`h-full rounded-full ${z?.water ? waterColor(z.water.status) : 'bg-slate-300'}`} style={{ width: `${pct ?? 0}%` }} /></div>
          <p className="mt-2 text-xs text-slate-600">{z?.water ? z.water.text : 'Plantez quelque chose pour suivre l\'eau.'}</p></div>
        <div className="rounded-3xl bg-[#f6f6ef] p-4"><p className="mb-2 text-slate-600">Maladies et ravageurs</p>
          {[...diseaseRows.map((r) => ({ k: r.id, n: r.name, l: r.level })), ...pestRows.map((p) => ({ k: p.id, n: p.name, l: (p.imminent ? 2 : p.next ? 1 : 0) as number }))].slice(0, 4).map((r) => (
            <div key={r.k} className="mb-1.5"><div className="flex justify-between text-xs"><span className="truncate pr-2">{r.n}</span><b>{riskLabel(r.l)}</b></div><div className="h-1.5 rounded-full bg-slate-200"><div className={`h-full rounded-full ${riskBar(r.l)}`} style={{ width: `${riskPct(r.l)}%` }} /></div></div>))}
          {!diseaseRows.length && !pestRows.length && <p className="text-xs text-slate-500">Rien à signaler.</p>}</div>
      </Card>

      <div className="mt-4 grid gap-4 md:grid-cols-3">
        <Card>
          <Title right={<Pill onClick={() => s.openSheet('settings')}><Bell size={14} />Alertes →</Pill>}>Météo</Title>
          <p className="mb-3 text-slate-600">{agro.alerts.length ? `${agro.alerts.length} alerte(s) sur 7 jours` : 'Aucune alerte sur 7 jours'}</p>
          {fc.length > 0 && <>
            <div className="flex justify-between text-center text-xs">{fc.slice(0, 7).map((d, i) => <div key={d.date} className="flex flex-col items-center gap-0.5"><b>{i === 0 ? 'Auj.' : fmtDow(d.date)}</b>{wxIcon(d, 20)}<span className="text-[11px] text-sky-700">{d.precip >= 0.5 ? `${d.precip.toFixed(0)} mm` : '\u00a0'}</span></div>)}</div>
            <Curve days={fc.slice(0, 7)} />
            <p className="mt-1 text-xs text-slate-500">{fc.slice(0, 7).reduce((a, d) => a + d.precip, 0).toFixed(0)} mm de pluie sur 7 jours</p></>}
          {!fc.length && <p className="text-sm text-slate-500">Indiquez l'emplacement dans Jardin pour la météo locale.</p>}
        </Card>
        <Card>
          <Title>Humidité du sol</Title>
          <p className="mb-2 text-slate-600">Le niveau d'eau de chaque zone et les jours où arroser</p>
          {z?.water && pts.length > 1 ? (<svg viewBox={`0 0 ${W} ${H + 16}`} className="w-full">
            <path d={`M${pts.map((p) => p.join(',')).join(' L')} L${W - 8},${H} L8,${H} Z`} fill="#dfe7f1" opacity=".7" />
            <path d={`M${pts.map((p) => p.join(',')).join(' L')}`} fill="none" stroke="#7f9fc4" strokeWidth="2.5" />
            <line x1="0" x2={W} y1={thr} y2={thr} stroke="#888" strokeDasharray="4 4" /><text x="8" y={thr - 4} fontSize="10" fill="#555">seuil d'arrosage (0 = plein)</text>
            <text x="8" y={H + 12} fontSize="10" fill="#666">aujourd'hui</text><text x={W - 8} y={H + 12} fontSize="10" fill="#666" textAnchor="end">+7 jours, sans arroser</text></svg>)
            : <p className="text-sm text-slate-500">Pas de plantes dans cette zone.</p>}
        </Card>
        <Card>
          <Title>Maladies et ravageurs</Title>
          <p className="mb-2 text-slate-600">Les risques calculés chaque nuit pour vos plantes</p>
          <ul className="space-y-2.5">{[...(z?.diseases ?? []).map((r) => ({ k: r.id, n: r.name, l: r.level as number, ic: <Shield size={16} /> })), ...(z?.pests ?? []).slice(0, 3).map((p) => ({ k: p.id, n: p.name, l: (p.imminent ? 2 : p.next ? 1 : 0) as number, ic: <Bug size={16} /> }))].slice(0, 6).map((r) => (
            <li key={r.k}><div className="flex items-center justify-between text-sm"><span className="flex items-center gap-2 truncate">{r.ic}{r.n}</span><b className="text-xs">{riskLabel(r.l)}</b></div><div className="mt-1 h-1.5 rounded-full bg-slate-200"><div className={`h-full rounded-full ${riskBar(r.l)}`} style={{ width: `${riskPct(r.l)}%` }} /></div></li>))}</ul>
        </Card>
      </div>

      <SoilSowing />
      <Card className="mt-4">
        <Title>Aide à la décision</Title>
        <p className="mb-3 text-sm text-slate-600">{agro.hasWeather ? `Dernier calcul à ${new Date().toTimeString().slice(0, 5)}` : 'En attente de la météo'}</p>
        <div className="grid gap-3 md:grid-cols-2">
          {items.map(([k, t, d, sub, ic]) => (<button key={k} onClick={() => open(k)} className="flex items-center gap-3 rounded-2xl p-2 text-left active:bg-cream"><span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#f3ecd2] text-[#8a6a1f]">{ic}</span><span><b className="block text-lg">{t}</b><span className="block">{d}</span><span className="text-xs text-slate-500">{sub}</span></span></button>))}
          <button onClick={() => s.openSheet('calendar')} className="flex items-center gap-3 rounded-2xl p-2 text-left active:bg-cream"><span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#f3ecd2] text-[#8a6a1f]"><CalendarRange size={22} /></span><span><b className="block text-lg">Calendrier cultural <span className="ml-1 rounded-full bg-violet-100 px-2 py-0.5 align-middle text-[11px] text-violet-700">Expérimental</span></b><span className="block">Quand semer, planter et récolter</span><span className="text-xs text-slate-500">Modèle phénologique et saison réelle</span></span></button>
        </div>
        <div className="mt-3 flex gap-2"><Pill onClick={() => s.openSheet('bilans')}>📊 Bilans</Pill></div>
      </Card>
    </div>
  );
}

function Curve({ days }: { days: Array<{ tmin: number; tmax: number }> }) {
  const W = 320, H = 90, all = days.flatMap((d) => [d.tmin, d.tmax]), lo = Math.min(...all), hi = Math.max(...all), y = (t: number) => 12 + (H - 30) * (1 - (t - lo) / Math.max(1, hi - lo)), x = (i: number) => 18 + (i * (W - 36)) / Math.max(1, days.length - 1);
  const line = (k: 'tmin' | 'tmax') => days.map((d, i) => `${i ? 'L' : 'M'}${x(i)},${y(d[k])}`).join(' ');
  return (<svg viewBox={`0 0 ${W} ${H}`} className="mt-1 w-full"><path d={line('tmax')} fill="none" stroke="#e3c26a" strokeWidth="2.5" /><path d={line('tmin')} fill="none" stroke="#5b86b8" strokeWidth="2.5" />
    {days.map((d, i) => <g key={i} fontSize="10" fontWeight="700" textAnchor="middle"><text x={x(i)} y={y(d.tmax) - 5}>{Math.round(d.tmax)}°</text><text x={x(i)} y={y(d.tmin) + 13}>{Math.round(d.tmin)}°</text></g>)}</svg>);
}
