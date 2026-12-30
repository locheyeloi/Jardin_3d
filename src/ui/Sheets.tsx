import { useStore } from '../store';
import { CropGrid } from './app/CropPicker';
import { CATALOG } from '../config/catalog';
import { STRUCTURES, STRUCTURE_TYPES } from '../config/structures';
import { NumField, Seg, Sheet, Toggle } from './widgets';
import { doExport, doImport, doUsdz } from './actions';
import { AgroSheet } from './agro/AgroSheet';
import { Sheets2 } from './app/Sheets2';

export function Sheets() {
  const sheet = useStore((s) => s.sheet), close = () => useStore.getState().openSheet(null);
  if (sheet === 'structures') return <StructurePicker close={close} />;
  if (sheet === 'plants') return <PlantPicker close={close} />;
  if (sheet === 'terrain') return <TerrainSheet close={close} />;
  if (sheet === 'menu') return <MenuSheet close={close} />;
  if (sheet === 'agro') return <AgroSheet close={close} />;
  if (sheet) return <Sheets2 sheet={sheet} close={close} />;
  return null;
}

function StructurePicker({ close }: { close: () => void }) {
  return (
    <Sheet title="Ajouter une structure" onClose={close}>
      <div className="grid gap-2">
        {STRUCTURE_TYPES.map((t) => (
          <button key={t} onClick={() => { useStore.getState().addStructure(t); close(); }} className="flex items-center gap-3 rounded-2xl bg-cream p-3 text-left active:bg-[#dbe6cf]">
            <span className="text-3xl">{STRUCTURES[t].emoji}</span>
            <span><b className="block">{STRUCTURES[t].label}</b><span className="text-sm text-slate-600">{STRUCTURES[t].desc}</span></span>
          </button>
        ))}
      </div>
      <p className="mt-3 text-xs text-slate-500">La structure apparaît au centre du terrain : faites-la glisser (déjà sélectionnée) ou réglez ses cotes dans le panneau.</p>
    </Sheet>
  );
}

function PlantPicker({ close }: { close: () => void }) {
  const cur = useStore((s) => s.plantType), view = useStore((s) => s.view);
  return (
    <Sheet title={view === 'verger' ? 'Choisir un arbre' : 'Choisir une plante'} onClose={close}>
      <CropGrid cols={2} list={CATALOG.filter((p) => (p.category === 'arbre') === (view === 'verger'))} value={cur ?? ''} sub={(p) => `${p.spacingCm} cm · ${p.heightM} m`}
        onPick={(id) => { const st = useStore.getState(); st.setPlantType(id); st.setTool(st.tool === 'row' ? 'row' : 'plant'); close(); }} />
      <p className="mt-3 text-xs text-slate-500">Ajoutez vos propres plantes dans <code>src/config/catalog.json</code>.</p>
    </Sheet>
  );
}

function TerrainSheet({ close }: { close: () => void }) {
  const s = useStore();
  const t = s.garden.terrain;
  return (
    <Sheet title="Terrain & réglages" onClose={close}>
      <label className="mb-3 block"><span className="text-xs font-semibold uppercase text-slate-500">Nom du jardin</span>
        <input value={s.garden.name} onChange={(e) => s.setName(e.target.value)} className="mt-0.5 h-10 w-full rounded-lg border border-slate-300 px-2 font-semibold" /></label>
      <div className="grid grid-cols-2 gap-3">
        <NumField label="Largeur (x)" value={t.width} min={1} max={500} step={0.5} onChange={(v) => s.setTerrain(v, t.length)} />
        <NumField label="Longueur (z)" value={t.length} min={1} max={500} step={0.5} onChange={(v) => s.setTerrain(t.width, v)} />
      </div>
      {s.garden.verger && (<>
        <p className="mb-1 mt-4 text-xs font-semibold uppercase text-slate-500">🍎 Verger</p>
        <div className="grid grid-cols-2 gap-3">
          <NumField label="Largeur (x)" value={s.garden.verger.width} min={2} max={500} step={0.5} onChange={(v) => s.setVergerSize(v, s.garden.verger!.length)} />
          <NumField label="Longueur (z)" value={s.garden.verger.length} min={2} max={500} step={0.5} onChange={(v) => s.setVergerSize(s.garden.verger!.width, v)} />
        </div></>)}
      <div className="mt-4 divide-y divide-slate-100">
        <Toggle label="Grille fine (0,1 m)" checked={s.fineGrid} onChange={(v) => s.setPref('fineGrid', v)} />
        <Toggle label="Aimantation à la grille" checked={s.snap} onChange={(v) => s.setPref('snap', v)} />
        {s.snap && <div className="py-2"><Seg value={s.snapStep} options={[{ v: 0.05, l: '5 cm' }, { v: 0.1, l: '10 cm' }, { v: 0.25, l: '25 cm' }, { v: 0.5, l: '50 cm' }, { v: 1, l: '1 m' }]} onChange={(v) => s.setPref('snapStep', v)} /></div>}
        <Toggle label="Rotation par pas de 90°" checked={s.rotSnap} onChange={(v) => s.setPref('rotSnap', v)} />
        <Toggle label="Ombres (plus gourmand)" checked={s.shadows} onChange={(v) => s.setPref('shadows', v)} />
      </div>
    </Sheet>
  );
}

function MenuSheet({ close }: { close: () => void }) {
  const s = useStore();
  const B = ({ onClick, children, danger, disabled }: { onClick: () => void; children: React.ReactNode; danger?: boolean; disabled?: boolean }) => (
    <button disabled={disabled} onClick={() => { onClick(); }} className={`rounded-xl px-3 py-3 text-left font-semibold disabled:opacity-40 ${danger ? 'bg-red-50 text-red-700' : 'bg-cream'}`}>{children}</button>
  );
  return (
    <Sheet title="Menu" onClose={close}>
      <div className="grid gap-2">
        <div className="grid grid-cols-2 gap-2">
          <B disabled={!s.past.length} onClick={s.undo}>↶ Annuler</B>
          <B disabled={!s.future.length} onClick={s.redo}>↷ Rétablir</B>
        </div>
        <B onClick={() => { doExport(); close(); }}>⬇ Exporter le jardin (JSON)</B>
        <B onClick={() => { close(); doImport(); }}>⬆ Importer un jardin (JSON)</B>
        <B onClick={() => { close(); doUsdz(); }}>📱 Export AR .usdz (Quick Look 1:1)</B>
        <B onClick={() => { if (confirm('Remplacer le jardin actuel par l\'exemple ?')) { s.resetExample(); close(); } }}>🌱 Recharger le jardin d'exemple</B>
        <B danger onClick={() => { if (confirm('Supprimer toutes les structures et plantes ?')) { s.clearGarden(); close(); } }}>🗑 Vider le jardin</B>
      </div>
      <div className="mt-4 rounded-xl bg-slate-50 p-3 text-sm text-slate-600">
        <b>Gestes</b> — 3D : 1 doigt = tourner, 2 doigts = zoom / déplacer. 2D : 1 doigt = déplacer. Touchez un élément pour le sélectionner, puis faites-le glisser pour le déplacer. Sauvegarde automatique sur l'appareil.
      </div>
    </Sheet>
  );
}
