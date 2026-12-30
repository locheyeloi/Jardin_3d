import { useState } from 'react';
import { CropIcon } from '../CropIcon';
import { useStore } from '../../store';
import { getSpec } from '../../config/catalog';
import { GERM_MIN_C, sowVerdict, type SowVerdict } from '../../agronomy/germination';
import { Card, Title } from './ui';

const V: Record<SowVerdict, { label: string; cls: string }> = {
  favorable: { label: 'Semis possible', cls: 'bg-emerald-100 text-emerald-800' },
  limite: { label: 'Limite', cls: 'bg-amber-100 text-amber-800' },
  froid: { label: 'Trop froid', cls: 'bg-rose-100 text-rose-800' },
};

/** « Puis-je semer en direct maintenant ? » : température du sol à 10 cm (estimée) comparée au minimum de germination de chaque culture. */
export function SoilSowing() {
  const { agro, garden } = useStore(), [all, setAll] = useState(false);
  if (agro.soilT == null) return null;
  const mine = new Set([...garden.plants.map((p) => p.type), ...(garden.plan ?? []).map((p) => p.type)]);
  const rows = Object.entries(GERM_MIN_C).map(([id, min]) => ({ id, min, now: sowVerdict(agro.soilT!, min), in7: agro.soilT7 != null ? sowVerdict(agro.soilT7, min) : null, mine: mine.has(id) }));
  const shown = (all ? rows : rows.filter((r) => r.mine)).sort((a, b) => a.min - b.min);
  const rising = agro.soilT7 != null && agro.soilT7 - agro.soilT > 0.4 ? '↗' : agro.soilT7 != null && agro.soilT7 - agro.soilT < -0.4 ? '↘' : '→';
  return (
    <Card className="mt-4">
      <Title right={<b>{agro.soilT.toFixed(1)} °C</b>}>Semis direct : le sol est-il assez chaud ?</Title>
      <p className="mb-2 text-sm text-slate-600">Sol à 10 cm (estimé par la moyenne de l'air sur 11 jours) : <b>{agro.soilT.toFixed(1)} °C</b> aujourd'hui, {rising} <b>{agro.soilT7?.toFixed(1)} °C</b> dans 7 jours. Valable en pleine terre ; sous abri, le sol est plus chaud.</p>
      {shown.length === 0 && <p className="text-sm text-slate-500">Aucune de vos cultures n'a de seuil de germination documenté. Affichez toutes les cultures ci-dessous.</p>}
      <ul className="divide-y divide-slate-100">
        {shown.map((r) => (
          <li key={r.id} className="flex items-center justify-between gap-2 py-2 text-sm">
            <span><CropIcon id={r.id} /> <b>{getSpec(r.id).name}</b> <span className="text-slate-500">· minimum {r.min} °C</span></span>
            <span className="flex gap-1"><span className={`rounded-full px-2 py-0.5 text-xs font-bold ${V[r.now].cls}`}>{V[r.now].label}</span>{r.in7 && r.in7 !== r.now && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-600">→ {V[r.in7].label.toLowerCase()} à 7 j</span>}</span>
          </li>))}
      </ul>
      <button onClick={() => setAll(!all)} className="mt-2 rounded-full bg-cream px-3 py-1.5 text-xs font-bold">{all ? 'Seulement mes cultures' : 'Toutes les cultures documentées'}</button>
      <p className="mt-2 text-[11px] text-slate-500">Seuils : tables d'extension universitaire (UF/IFAS, Oregon State, Auburn). Température du sol estimée, non mesurée : un thermomètre de sol reste plus fiable. Avec 3 °C ou plus au-dessus du minimum, la levée est régulière ; entre le minimum et +3 °C elle est lente et irrégulière.</p>
    </Card>);
}
