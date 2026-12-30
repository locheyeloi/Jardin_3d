import { RefreshCw } from 'lucide-react';
import { useStore } from '../../store';
import { fmtDow, fmtShort } from '../../agro/dates';
import { initRefresh } from './refresh';
import { Card, H } from './bits';

export function WeatherTab() {
  const { agro, wx, wxStatus, wxError } = useStore();
  const loc = useStore((s) => s.garden.terrain.localisation);
  if (!loc) return <Card className="text-sm">Choisissez d'abord l'emplacement du jardin (onglet Réglages).</Card>;
  const label = wxStatus === 'loading' ? 'Chargement…' : wxStatus === 'ok' ? 'À jour' : wxStatus === 'offline' ? 'Hors ligne (dernières données)' : wxStatus === 'error' ? 'Indisponible' : '—';
  return (
    <div>
      <Card className="flex items-center justify-between gap-2 text-sm">
        <div><b>{loc.nom ?? `${loc.lat.toFixed(3)}, ${loc.lon.toFixed(3)}`}</b><p className="text-xs text-slate-500">{label}{wx ? ` · relevé du ${new Date(wx.fetchedAt).toLocaleString('fr-FR')}` : ''}</p>{wxError && <p className="text-xs text-red-600">{wxError}</p>}</div>
        <button onClick={() => initRefresh(true)} className="rounded-xl bg-slate-100 p-2.5" aria-label="Actualiser"><RefreshCw size={18} className={wxStatus === 'loading' ? 'animate-spin' : ''} /></button>
      </Card>
      {agro.forecast.length > 0 && (<>
        <H>Prévisions à 7 jours</H>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[420px] text-sm"><thead className="text-left text-[11px] uppercase text-slate-500"><tr><th className="p-2">Jour</th><th>Min</th><th>Max</th><th>Pluie</th><th>Vent</th><th>ET₀</th></tr></thead>
            <tbody>{agro.forecast.map((d) => (
              <tr key={d.date} className="border-t border-slate-100"><td className="p-2 font-semibold">{fmtDow(d.date)} {fmtShort(d.date)}</td>
                <td className={d.tmin <= 0 ? 'font-bold text-sky-700' : ''}>{d.tmin.toFixed(0)}°</td><td className={d.tmax >= 32 ? 'font-bold text-red-600' : ''}>{d.tmax.toFixed(0)}°</td>
                <td>{d.precip >= 0.5 ? `${d.precip.toFixed(1)} mm` : '—'}</td><td>{d.wind.toFixed(0)} km/h</td><td>{d.et0.toFixed(1)}</td></tr>))}</tbody></table>
        </Card>
        <p className="mt-2 text-xs text-slate-500">Données Open-Meteo{wx?.source === 'meteofrance' ? ' (4 premiers jours : modèle Météo-France AROME/ARPEGE ; au-delà, modèle global)' : ' (modèle global, grille la plus proche de votre jardin)'}. Rayonnement solaire : valeurs du modèle, utilisées pour le climat sous abri. ET₀ : évapotranspiration de référence FAO-56 en mm/jour, utilisée pour le bilan hydrique. Sous serre, la pluie est supprimée et le climat intérieur est estimé (+2 à +6 °C selon l'abri).</p>
      </>)}
    </div>
  );
}
