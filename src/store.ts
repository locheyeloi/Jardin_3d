import { create } from 'zustand';
import type { CoverMode, Garden, Plant, Structure, StructureType } from './types';
import { STRUCTURES } from './config/structures';
import { getSpec } from './config/catalog';
import { exampleGarden, emptyGarden } from './data/exampleGarden';
import { sanitizeGarden, gardenProblem } from './lib/io';
import { DEG, clamp, findParent, round, uid, zoneOf, type View } from './lib/geometry';
import { todayIso } from './agro/dates';
import { DEFAULT_SETTINGS, type AgroResult, type AgroSettings, type Task } from './agro/engine';
import type { Weather } from './agro/weather';
import type { Climate, CalendarResult } from './agro/climate';
import type { JournalEntry, Localisation, MetaAgro, PlanItem, Structure as Struct, Plant as PlantT } from './types';
import { autoPlace } from './lib/autoplace';

const GARDEN_KEY = 'jardin3d:garden:v1';
const UI_KEY = 'jardin3d:ui:v1';

export type Tool = 'select' | 'plant' | 'row';
export type Sheet = null | 'optimiser' | 'planAdd' | 'structures' | 'plants' | 'terrain' | 'menu' | 'agro' | 'settings' | 'declarer' | 'calendar' | 'bilans' | 'addCulture' | 'connect' | 'members' | 'detail';
export type Page = 'today' | 'suivi' | 'cultures' | 'jardin';
export type Overlay = 'none' | 'eau' | 'risques';
export type AgroTab = 'today' | 'meteo' | 'calendrier' | 'carnet' | 'bilans' | 'reglages';
export type Selection = null | { kind: 'structure' | 'plant'; id: string };

interface UIPrefs {
  mode: '2d' | '3d'; cover: CoverMode; showGrid: boolean; fineGrid: boolean; showLabels: boolean; showDiscs: boolean;
  snap: boolean; snapStep: number; rotSnap: boolean; shadows: boolean;
  overlay: Overlay; agroSettings: AgroSettings;
  lastExport: number | null; exportSnooze: number | null;   // rappel de sauvegarde (horodatages en ms)
}
const defaultPrefs: UIPrefs = { mode: '3d', cover: 'normal', showGrid: true, fineGrid: false, showLabels: true, showDiscs: false,
  snap: true, snapStep: 0.1, rotSnap: true, shadows: false, overlay: 'none', agroSettings: DEFAULT_SETTINGS, lastExport: null, exportSnooze: null };
const PREF_KEYS = ['mode', 'cover', 'showGrid', 'fineGrid', 'showLabels', 'showDiscs', 'snap', 'snapStep', 'rotSnap', 'shadows', 'overlay', 'agroSettings', 'lastExport', 'exportSnooze'] as const;

/** Réglages relus du stockage : chaque champ est revalidé (type, plage), les valeurs invalides retombent sur les valeurs par défaut. */
function cleanSettings(s: any): AgroSettings {
  const d = DEFAULT_SETTINGS, o: any = s && typeof s === 'object' ? s : {};
  const n = (v: unknown, def: number, lo: number, hi: number) => (typeof v === 'number' && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : def);
  const biofix: Record<string, string> = {};
  if (o.biofix && typeof o.biofix === 'object') for (const k of Object.keys(o.biofix)) if (/^[\w-]{1,40}$/.test(k) && k !== '__proto__' && /^\d{4}-\d{2}-\d{2}$/.test(String(o.biofix[k]))) biofix[k] = String(o.biofix[k]);
  return { ...d, frost: n(o.frost, d.frost, -30, 15), heat: n(o.heat, d.heat, 20, 55), rain: n(o.rain, d.rain, 1, 300), wind: n(o.wind, d.wind, 10, 200), snow: typeof o.snow === 'boolean' ? o.snow : d.snow,
    availableDays: Array.isArray(o.availableDays) && o.availableDays.length === 7 ? o.availableDays.map((x: unknown) => x !== false) : d.availableDays, autoGrowth: typeof o.autoGrowth === 'boolean' ? o.autoGrowth : d.autoGrowth, biofix };
}
function cleanPrefs(p: any): UIPrefs {
  const d = defaultPrefs, o: any = p && typeof p === 'object' ? p : {}, b = (v: unknown, def: boolean) => (typeof v === 'boolean' ? v : def);
  const t = (v: unknown) => (typeof v === 'number' && isFinite(v) && v > 0 && v < 1e14 ? v : null);
  return { mode: o.mode === '2d' || o.mode === '3d' ? o.mode : d.mode, cover: ['normal', 'xray', 'hidden'].includes(o.cover) ? o.cover : d.cover, showGrid: b(o.showGrid, d.showGrid), fineGrid: b(o.fineGrid, d.fineGrid),
    showLabels: b(o.showLabels, d.showLabels), showDiscs: b(o.showDiscs, d.showDiscs), snap: b(o.snap, d.snap), snapStep: typeof o.snapStep === 'number' && o.snapStep >= 0.01 && o.snapStep <= 5 ? o.snapStep : d.snapStep,
    rotSnap: b(o.rotSnap, d.rotSnap), shadows: b(o.shadows, d.shadows), overlay: ['none', 'eau', 'risques'].includes(o.overlay) ? o.overlay : d.overlay, agroSettings: o.agroSettings ?? d.agroSettings, lastExport: t(o.lastExport), exportSnooze: t(o.exportSnooze) };
}
function loadPrefs(): UIPrefs {
  try {
    const p = cleanPrefs(JSON.parse(localStorage.getItem(UI_KEY) || '{}')), agro = cleanSettings(p.agroSettings);
    // Migration unique : les installations existantes avaient la croissance auto désactivée par défaut ; on l'active une fois (désactivable ensuite).
    const MIG = 'jardin3d:mig:autogrowth';
    if (!localStorage.getItem(MIG)) { agro.autoGrowth = true; localStorage.setItem(MIG, '1'); }
    return { ...p, agroSettings: agro };
  } catch { return defaultPrefs; }
}
function loadGarden(): Garden {
  let rawTxt: string | null = null;
  try {
    rawTxt = localStorage.getItem(GARDEN_KEY);
    const g = sanitizeGarden(JSON.parse(rawTxt || 'null')); if (g) return g;
  } catch { /* ignore */ }
  // Données présentes mais illisibles (corruption, version plus récente) : on les met de côté avant que la sauvegarde ne les écrase.
  if (rawTxt && rawTxt !== 'null') { try { localStorage.setItem(GARDEN_KEY + ':backup', rawTxt); } catch { /* quota */ } }
  return emptyGarden();
}

interface Opts { noHistory?: boolean }

interface State extends UIPrefs {
  garden: Garden; past: Garden[]; future: Garden[];
  tool: Tool; plantType: string | null; rowSpacingCm: number; rowCount: number; plantGrowth: number; rowStart: [number, number] | null; rowHover: [number, number] | null;
  selection: Selection; sheet: Sheet; panelCollapsed: boolean; recenterTick: number; toast: { id: number; msg: string } | null;
  // ---- agronomie
  view: View; setView: (v: View) => void; addVerger: () => void; removeVerger: () => void; setVergerSize: (w: number, l: number) => void;
  addPlan: (items: Omit<PlanItem, 'id'>[]) => void; removePlan: (id: string) => void; applyPlan: (id: string, journal?: boolean) => void; applyLayout: (structures: Struct[], plants: PlantT[]) => void;
  optWish: Record<string, number>; setOptWish: (w: Record<string, number>) => void;
  multi: boolean; multiSel: string[]; setMulti: (on: boolean) => void; toggleMulti: (id: string) => void; setMultiSel: (ids: string[]) => void; deletePlants: (ids: string[]) => void; archivePlants: (ids: string[], statut: 'termine' | 'echec') => void;
  page: Page; editing: boolean; sheetArg: string | null; openSheetArg: (s: Sheet, arg?: string | null) => void;
  setZoneMeta: (zoneId: string, patch: Partial<MetaAgro>) => void;
  addCulture: (type: string, zoneId: string, count: number, date: string) => number;
  agroTab: AgroTab; wx: Weather | null; climate: Climate | null; calendars: Record<string, CalendarResult>;
  wxStatus: 'idle' | 'loading' | 'ok' | 'offline' | 'error'; wxError: string; agro: AgroResult;
  setLocalisation: (l: Localisation | undefined) => void;
  addJournal: (e: Omit<JournalEntry, 'id'>) => void; removeJournal: (id: string) => void; completeTask: (t: Task, qty?: number) => void;
  setAgroSettings: (p: Partial<AgroSettings>) => void;

  setPref: <K extends keyof UIPrefs>(k: K, v: UIPrefs[K]) => void;
  setTool: (t: Tool) => void; setPlantType: (id: string | null) => void; set_: (p: Partial<State>) => void;
  select: (s: Selection) => void; openSheet: (s: Sheet) => void; recenter: () => void; showToast: (msg: string) => void;
  beginGesture: () => void;

  setTerrain: (width: number, length: number) => void; setName: (n: string) => void;
  addStructure: (type: StructureType) => string;
  updateStructure: (id: string, patch: Partial<Structure>, o?: Opts) => void;
  duplicateStructure: (id: string) => void; deleteStructure: (id: string) => void;
  addPlant: (type: string, x: number, z: number) => void;
  addRow: (type: string, a: [number, number], b: [number, number]) => void;
  updatePlant: (id: string, patch: Partial<Plant>, o?: Opts) => void;
  duplicatePlant: (id: string) => void; deletePlant: (id: string) => void;
  importGarden: (g: Garden) => void; resetExample: () => void; clearGarden: () => void;
  undo: () => void; redo: () => void;
}

const reparent = (g: Garden): Garden => ({
  ...g, plants: g.plants.map((p) => {
    if (p.area === 'verger') return p;
    const par = findParent(g.structures, p.x, p.z);
    const id = par ? par.id : null;
    return (p.parentId ?? null) === id ? p : { ...p, parentId: id };
  }),
});

export const useStore = create<State>((set, get) => {
  /** Applique une modification ; retourne false si elle est refusée par le garde-fou ou sans effet. */
  const commit = (fn: (g: Garden) => Garden, o?: Opts): boolean => {
    const cur = get().garden, next = fn(cur);
    if (next === cur) return false;
    const problem = gardenProblem(next);
    if (problem) { get().showToast(problem); return false; }   // garde-fou : on refuse la modification plutôt que de corrompre le jardin
    set(o?.noHistory ? { garden: next } : { garden: next, past: [...get().past.slice(-39), cur], future: [] });
    return true;
  };
  return {
    ...loadPrefs(), garden: loadGarden(), past: [], future: [],
    tool: 'select', plantType: null, rowSpacingCm: 30, rowCount: 0, plantGrowth: 0.7, rowStart: null, rowHover: null,
    selection: null, sheet: null, panelCollapsed: false, recenterTick: 0, toast: null,
    optWish: {}, setOptWish: (w) => set({ optWish: w }),
    addPlan: (items) => commit((g) => ({ ...g, plan: [...(g.plan ?? []), ...items.map((i) => ({ ...i, id: uid() }))] }), { noHistory: true }),
    removePlan: (id) => commit((g) => ({ ...g, plan: (g.plan ?? []).filter((x) => x.id !== id) }), { noHistory: true }),
    applyPlan: (id, journal = true) => {
      const it = (get().garden.plan ?? []).find((x) => x.id === id); if (!it) return;
      if (it.kind === 'plantation') get().addCulture(it.type, it.zoneId, it.count, it.date);
      if (journal) get().addJournal({ date: it.date, type: it.kind === 'plantation' ? 'plantation' : 'semis', zoneId: it.zoneId, plantType: it.type, quantity: it.count });
      get().removePlan(id);
    },
    applyLayout: (structures, plants) => { commit((g) => ({ ...g, structures, plants })); set({ selection: null, multiSel: [], recenterTick: get().recenterTick + 1 }); },
    page: 'today', editing: false, sheetArg: null, multi: false, multiSel: [], view: 'jardin',
    setView: (v) => set({ view: v, selection: null, multi: false, multiSel: [], tool: 'select', plantType: null, rowStart: null, rowHover: null, recenterTick: get().recenterTick + 1 }),
    addVerger: () => { commit((g) => (g.verger ? g : { ...g, verger: { width: 12, length: 8 } }), { noHistory: true }); get().setView('verger'); },
    removeVerger: () => { commit((g) => { const { verger, ...rest } = g; void verger; return { ...rest, plants: g.plants.filter((p) => p.area !== 'verger') }; }); get().setView('jardin'); },
    setVergerSize: (w, l) => commit((g) => (g.verger ? { ...g, verger: { ...g.verger, width: clamp(w, 2, 500), length: clamp(l, 2, 500) } } : g)),
    setMulti: (on) => set({ multi: on, multiSel: [], ...(on ? { selection: null, tool: 'select' as Tool, rowStart: null, rowHover: null } : {}) }),
    toggleMulti: (id) => { const cur = get().multiSel; set({ multiSel: cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id] }); },
    setMultiSel: (ids) => set({ multiSel: ids }),
    archivePlants: (ids, statut) => {
      const k = new Set(ids), date = todayIso(), done = get().garden.plants.filter((p) => k.has(p.id));
      if (!done.length) return;
      commit((g) => ({ ...g, plants: g.plants.filter((p) => !k.has(p.id)),
        archive: [...(g.archive ?? []), ...done.map((p) => ({ id: p.id, type: p.type, name: p.name, zoneId: zoneOf(p), datePlantation: p.datePlantation, dateFin: date, statut }))] }));
      const by = new Map<string, number>(); done.forEach((p) => by.set(p.type, (by.get(p.type) ?? 0) + 1));
      for (const [type, n] of by) get().addJournal({ date, type: 'observation', zoneId: zoneOf(done.find((p) => p.type === type)!), plantType: type, note: `${statut === 'echec' ? 'Échec de levée' : 'Fin de culture'} : ${n} plant${n > 1 ? 's' : ''}` });
      set({ multiSel: [], selection: null });
      get().showToast(`${done.length} plante${done.length > 1 ? 's' : ''} ${statut === 'echec' ? 'classée(s) en échec' : 'archivée(s)'} (annulable)`);
    },
    deletePlants: (ids) => { const k = new Set(ids); commit((g) => ({ ...g, plants: g.plants.filter((p) => !k.has(p.id)) })); set({ multiSel: [], selection: null }); get().showToast(`${ids.length} plante${ids.length > 1 ? 's' : ''} supprimée${ids.length > 1 ? 's' : ''}`); },
    agroTab: 'today', wx: null, climate: null, calendars: {}, wxStatus: 'idle', wxError: '',
    agro: { today: '', hasWeather: false, zones: [], alerts: [], tasks: [], health: { score: null, level: '—', parts: { eau: 100, meteo: 100, maladies: 100, diversite: 0 } }, growth: {}, forecast: [] },
    setLocalisation: (l) => commit((g) => ({ ...g, terrain: { ...g.terrain, localisation: l } }), { noHistory: true }),
    addJournal: (e) => commit((g) => ({ ...g, journal: [...(g.journal ?? []), { ...e, id: uid() }] }), { noHistory: true }),
    removeJournal: (id) => commit((g) => ({ ...g, journal: (g.journal ?? []).filter((j) => j.id !== id) }), { noHistory: true }),
    completeTask: (t, qty) => { if (t.planId) get().applyPlan(t.planId, true); else get().addJournal({ ...t.entry, quantity: qty ?? t.entry.quantity }); get().showToast('✔ ' + t.title); },
    setAgroSettings: (p) => set({ agroSettings: { ...get().agroSettings, ...p } }),

    setPref: (k, v) => set({ [k]: v } as any),
    setTool: (t) => set({ tool: t, ...(t !== 'select' ? { multi: false, multiSel: [] } : {}), rowStart: null, rowHover: null, ...(t !== 'select' ? { selection: null } : {}) }),
    setPlantType: (id) => set({ plantType: id, rowSpacingCm: id ? getSpec(id).spacingCm : 30 }),
    set_: (p) => set(p),
    select: (s) => set(get().editing ? { selection: s, panelCollapsed: false } : { selection: null }),
    openSheetArg: (sh, arg = null) => set({ sheet: sh, sheetArg: arg }),
    setZoneMeta: (zoneId, patch) => commit((g) => zoneId === 'verger'
      ? (g.verger ? { ...g, verger: { ...g.verger, metaAgro: { ...(g.verger.metaAgro ?? {}), ...patch } } } : g)
      : zoneId === 'ground'
      ? { ...g, terrain: { ...g.terrain, metaAgro: { ...(g.terrain.metaAgro ?? {}), ...patch } } }
      : { ...g, structures: g.structures.map((x) => (x.id === zoneId ? { ...x, metaAgro: { ...(x.metaAgro ?? {}), ...patch } } : x)) }, { noHistory: true }),
    addCulture: (type, zoneId, count, date) => {
      const pts = autoPlace(get().garden, type, zoneId, count);
      if (!pts.length) return 0;
      const orch = zoneId === 'verger';
      const list: Plant[] = pts.map(([x, z]) => { const par = orch ? null : findParent(get().garden.structures, x, z); return { id: uid(), type, x: round(x), z: round(z), growth: orch ? 0.5 : 0.08, datePlantation: date, parentId: par ? par.id : null, ...(orch ? { area: 'verger' as const } : {}) }; });
      return commit((g) => ({ ...g, plants: [...g.plants, ...list] })) ? list.length : 0;
    },
    openSheet: (s) => set({ sheet: s }),
    recenter: () => set({ recenterTick: get().recenterTick + 1 }),
    showToast: (msg) => set({ toast: { id: Date.now(), msg } }),
    beginGesture: () => set({ past: [...get().past.slice(-39), get().garden], future: [] }),

    setTerrain: (width, length) => commit((g) => ({ ...g, terrain: { ...g.terrain, width: clamp(width, 1, 500), length: clamp(length, 1, 500) } })),
    setName: (n) => commit((g) => ({ ...g, name: String(n).slice(0, 80) }), { noHistory: true }),

    addStructure: (type) => {
      const sp = STRUCTURES[type], g = get().garden;
      const count = g.structures.filter((s) => s.type === type).length;
      const id = uid();
      const s: Structure = { id, type, name: `${sp.label.split(' ')[0] === 'Serre' ? sp.label : sp.label.split(' /')[0]} ${count + 1}`,
        x: round(g.terrain.width / 2 + (count % 5) * 0.4, 1), z: round(g.terrain.length / 2 + (count % 5) * 0.4, 1), rotation: 0, ...sp.defaults };
      commit((gg) => reparent({ ...gg, structures: [...gg.structures, s] }));
      set({ selection: { kind: 'structure', id }, tool: 'select', panelCollapsed: false });
      return id;
    },

    updateStructure: (id, patch, o) => commit((g) => {
      const old = g.structures.find((s) => s.id === id); if (!old) return g;
      const nu = { ...old, ...patch };
      const structures = g.structures.map((s) => (s.id === id ? nu : s));
      let plants = g.plants;
      const moved = nu.x !== old.x || nu.z !== old.z || nu.rotation !== old.rotation;
      if (moved) {
        const c0 = Math.cos(old.rotation * DEG), s0 = Math.sin(old.rotation * DEG), c1 = Math.cos(nu.rotation * DEG), s1 = Math.sin(nu.rotation * DEG);
        plants = g.plants.map((p) => {
          if (p.parentId !== id) return p;
          const ox = p.x - old.x, oz = p.z - old.z;
          const lx = c0 * ox - s0 * oz, lz = s0 * ox + c0 * oz;
          return { ...p, x: round(nu.x + lx * c1 + lz * s1), z: round(nu.z - lx * s1 + lz * c1) };
        });
      }
      const next = { ...g, structures, plants };
      const resized = nu.width !== old.width || nu.length !== old.length;
      return resized ? reparent(next) : next;
    }, o),

    duplicateStructure: (id) => {
      const g = get().garden, s = g.structures.find((x) => x.id === id); if (!s) return;
      const nid = uid(), dx = 0.5, dz = 0.5;
      const copy: Structure = { ...s, id: nid, name: s.name + ' (copie)', x: round(s.x + dx), z: round(s.z + dz) };
      const kids = g.plants.filter((p) => p.parentId === id).map((p): Plant => ({ ...p, id: uid(), x: round(p.x + dx), z: round(p.z + dz), parentId: nid }));
      commit((gg) => ({ ...gg, structures: [...gg.structures, copy], plants: [...gg.plants, ...kids] }));
      set({ selection: { kind: 'structure', id: nid } });
    },
    deleteStructure: (id) => {
      const n = get().garden.plants.filter((p) => p.parentId === id).length;
      commit((g) => ({ ...g, structures: g.structures.filter((s) => s.id !== id), plants: g.plants.map((p) => (p.parentId === id ? { ...p, parentId: null } : p)) }));
      set({ selection: null });
      if (n) get().showToast(`${n} plant(s) conservé(s) en pleine terre`);
    },

    addPlant: (type, x, z) => {
      const orch = get().view === 'verger', par = orch ? null : findParent(get().garden.structures, x, z);
      const p: Plant = { id: uid(), type, x: round(x), z: round(z), growth: get().plantGrowth, parentId: par ? par.id : null, ...(orch ? { area: 'verger' as const } : {}) };
      commit((g) => ({ ...g, plants: [...g.plants, p] }));
    },
    addRow: (type, a, b) => {
      const st = get(), sp = st.rowSpacingCm / 100, len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (!isFinite(len) || !isFinite(sp) || len < 0.01 || sp <= 0) return;
      const count = st.rowCount > 0 ? st.rowCount : Math.floor(len / sp + 1e-6) + 1;
      const dx = (b[0] - a[0]) / len, dz = (b[1] - a[1]) / len;
      const list: Plant[] = [];
      for (let i = 0; i < Math.min(count, 500); i++) {
        const x = a[0] + dx * sp * i, z = a[1] + dz * sp * i, orch = st.view === 'verger', par = orch ? null : findParent(st.garden.structures, x, z);
        list.push({ id: uid(), type, x: round(x), z: round(z), growth: st.plantGrowth, parentId: par ? par.id : null, ...(orch ? { area: 'verger' as const } : {}) });
      }
      if (commit((g) => ({ ...g, plants: [...g.plants, ...list] }))) get().showToast(`${list.length} plants ajoutés`);
    },
    updatePlant: (id, patch, o) => commit((g) => {
      const plants = g.plants.map((p) => {
        if (p.id !== id) return p;
        const nu = { ...p, ...patch };
        if (('x' in patch || 'z' in patch) && nu.area !== 'verger') { const par = findParent(g.structures, nu.x, nu.z); nu.parentId = par ? par.id : null; }
        return nu;
      });
      return { ...g, plants };
    }, o),
    duplicatePlant: (id) => {
      const p = get().garden.plants.find((x) => x.id === id); if (!p) return;
      const nid = uid(), x = p.x + 0.2, z = p.z + 0.2, par = p.area === 'verger' ? null : findParent(get().garden.structures, x, z);
      commit((g) => ({ ...g, plants: [...g.plants, { ...p, id: nid, x: round(x), z: round(z), parentId: par ? par.id : null }] }));
      set({ selection: { kind: 'plant', id: nid } });
    },
    deletePlant: (id) => { commit((g) => ({ ...g, plants: g.plants.filter((p) => p.id !== id) })); set({ selection: null }); },

    importGarden: (g) => { commit(() => g); set({ view: 'jardin', selection: null, recenterTick: get().recenterTick + 1 }); },
    resetExample: () => { commit(() => exampleGarden()); set({ view: 'jardin', selection: null, recenterTick: get().recenterTick + 1 }); },
    clearGarden: () => { commit((g) => ({ ...g, structures: [], plants: [] })); set({ selection: null }); },
    undo: () => { const { past, garden, future } = get(); if (!past.length) return; set({ garden: past[past.length - 1], past: past.slice(0, -1), future: [garden, ...future], selection: null }); },
    redo: () => { const { past, garden, future } = get(); if (!future.length) return; set({ garden: future[0], future: future.slice(1), past: [...past, garden], selection: null }); },
  };
});

// ---- Persistance locale (hors-ligne) : sauvegarde automatique, debounce ----
let t1: number | undefined, t2: number | undefined;
useStore.subscribe((s, prev) => {
  if (s.view === 'verger' && !s.garden.verger) useStore.setState({ view: 'jardin' });
  if (s.garden !== prev.garden) {
    clearTimeout(t1);
    t1 = window.setTimeout(() => { try { localStorage.setItem(GARDEN_KEY, JSON.stringify(s.garden)); } catch { /* quota */ } }, 300);
  }
  if (PREF_KEYS.some((k) => s[k] !== prev[k])) {
    clearTimeout(t2);
    t2 = window.setTimeout(() => {
      const o: Record<string, unknown> = {}; PREF_KEYS.forEach((k) => (o[k] = s[k]));
      try { localStorage.setItem(UI_KEY, JSON.stringify(o)); } catch { /* ignore */ }
    }, 300);
  }
});

/** Dimensions de l'espace affiché (jardin ou verger). */
import { useMemo } from 'react';
export function useArea(): { width: number; length: number; vertices?: Array<[number, number]>; verger: boolean } {
  const view = useStore((s) => s.view), terrain = useStore((s) => s.garden.terrain), verger = useStore((s) => s.garden.verger);
  return useMemo(() => (view === 'verger' && verger ? { width: verger.width, length: verger.length, verger: true } : { width: terrain.width, length: terrain.length, vertices: terrain.vertices, verger: false }), [view, terrain, verger]);
}
