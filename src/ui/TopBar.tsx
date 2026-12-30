import { useMemo } from 'react';
import { Box, Download, Eye, EyeOff, Grid3x3, LocateFixed, Map as MapIcon, MoreHorizontal, Scan, Tag, Circle, Upload } from 'lucide-react';
import { useStore } from '../store';
import { overlappingIds } from '../lib/geometry';
import { IconBtn } from './widgets';
import { ViewSwitch } from './ViewSwitch';
import { doExport, doImport } from './actions';

export function TopBar() {
  const s = useStore();
  const over = useMemo(() => overlappingIds(s.garden.structures).size, [s.garden.structures]);
  const nextCover = { normal: 'xray', xray: 'hidden', hidden: 'normal' } as const;
  const coverLabel = { normal: 'Bâches : normales', xray: 'Bâches : rayons X', hidden: 'Bâches : masquées' }[s.cover];
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-20 pt-[env(safe-area-inset-top)]">
      <div className="pointer-events-auto mx-2 mt-2 flex items-center gap-0.5 overflow-x-auto rounded-full bg-white/95 p-1 shadow-lg backdrop-blur no-scrollbar">
        <button onClick={() => s.setPref('mode', s.mode === '3d' ? '2d' : '3d')} aria-label="Basculer 2D / 3D"
          className="flex h-10 shrink-0 items-center gap-1 rounded-full bg-brand px-3 text-sm font-extrabold text-white active:scale-95">
          {s.mode === '3d' ? <Box size={18} /> : <MapIcon size={18} />}{s.mode === '3d' ? '3D' : '2D'}
        </button>
        <IconBtn label={coverLabel} active={s.cover !== 'normal'} onClick={() => s.setPref('cover', nextCover[s.cover])}>
          {s.cover === 'normal' ? <Eye size={20} /> : s.cover === 'xray' ? <Scan size={20} /> : <EyeOff size={20} />}
        </IconBtn>
        <IconBtn label="Grille" active={s.showGrid} onClick={() => s.setPref('showGrid', !s.showGrid)}><Grid3x3 size={20} /></IconBtn>
        <IconBtn label="Étiquettes et cotes" active={s.showLabels} onClick={() => s.setPref('showLabels', !s.showLabels)}><Tag size={20} /></IconBtn>
        <IconBtn label="Disques d'encombrement" active={s.showDiscs} onClick={() => s.setPref('showDiscs', !s.showDiscs)}><Circle size={20} /></IconBtn>
        <IconBtn label="Recentrer" onClick={s.recenter}><LocateFixed size={20} /></IconBtn>
        <IconBtn label="Exporter JSON" onClick={doExport}><Download size={20} /></IconBtn>
        <IconBtn label="Importer JSON" onClick={doImport}><Upload size={20} /></IconBtn>
        <IconBtn label="Menu" onClick={() => s.openSheet('menu')}><MoreHorizontal size={20} /></IconBtn>
      </div>
      <div className="pointer-events-auto mx-2 mt-1"><ViewSwitch /></div>
      <div className="pointer-events-auto mx-2 mt-1 flex w-fit gap-0.5 rounded-full bg-white/95 p-0.5 text-[11px] font-bold text-leaf-900 shadow">
        {([['none', 'Calque'], ['eau', '💧 Eau'], ['risques', '⚠ Risques']] as const).map(([v, l]) => (
          <button key={v} onClick={() => s.setPref('overlay', v)} className={`rounded-full px-2.5 py-1 ${s.overlay === v ? 'bg-brand text-white' : ''}`}>{l}</button>))}
      </div>
      {s.cover !== 'normal' && <div className="mx-auto mt-1 w-fit rounded-full bg-white/95 px-3 py-1 text-xs font-bold text-leaf-900 shadow">{coverLabel}</div>}
      {over > 0 && <div className="mx-auto mt-1 w-fit rounded-full bg-rust px-3 py-1 text-xs font-bold text-white shadow">⚠ {over} structures se chevauchent</div>}
    </div>
  );
}
