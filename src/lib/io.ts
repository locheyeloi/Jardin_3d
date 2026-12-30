import type { Garden, Structure, Plant, StructureType, MetaAgro, JournalEntry } from '../types';
import { STRUCTURES } from '../config/structures';
import { clamp } from './geometry';

const num = (v: unknown, d: number) => (typeof v === 'number' && isFinite(v) ? v : d);
/** Plafonds : un fichier importé ou altéré ne doit pas pouvoir figer l'application. */
export const LIMITS = { plants: 5000, structures: 200, journal: 20000, plan: 2000, archive: 5000, fileBytes: 5 * 1024 * 1024, text: 200, note: 1000, coord: 2000 };
const str = (v: unknown, max = LIMITS.text) => String(v).slice(0, max);
const RESERVED = new Set(['__proto__', 'constructor', 'prototype', 'toString', 'valueOf', 'hasOwnProperty']);
/** Identifiant sûr : lettres, chiffres, tiret, souligné, point ; jamais un nom réservé d'objet JavaScript. */
const safeId = (v: unknown): string | null => (typeof v === 'string' || typeof v === 'number') && /^[\w.-]{1,64}$/.test(String(v)) && !RESERVED.has(String(v)) ? String(v) : null;
/** Garde la première occurrence de chaque identifiant (clés React uniques) et plafonne la taille. */
function uniqueBy(list: any[], max: number): any[] { const seen = new Set<string>(); const out: any[] = []; for (const x of list) { if (seen.has(x.id)) continue; seen.add(x.id); out.push(x); if (out.length >= max) break; } return out; }
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const validDate = (s: unknown): s is string => typeof s === 'string' && DATE.test(s) && !isNaN(Date.parse(s + 'T00:00:00Z')) && new Date(s + 'T00:00:00Z').toISOString().slice(0, 10) === s;
const JOURNAL_TYPES = new Set(['arrosage', 'semis', 'plantation', 'recolte', 'traitement', 'protection', 'observation', 'sonde', 'note']);
const UNITS = new Set(['L', 'mm', 'kg', '%']);

/** Valide / nettoie un JSON importé ou relu du stockage local. Retourne null si inutilisable. */
const TYPE_ALIAS: Record<string, StructureType> = { serre_tunnel: 'tunnel', serre_verre: 'glasshouse', serre: 'glasshouse', couche: 'coldframe', chassis: 'coldframe', planche: 'bed', carre: 'bed' };
const oneOf = <T extends string>(v: unknown, allowed: readonly T[]): T | undefined => (typeof v === 'string' && (allowed as readonly string[]).includes(v) ? (v as T) : undefined);
const metaOf = (m: any): MetaAgro | undefined => (m && typeof m === 'object' ? {
  typeSol: oneOf(m.typeSol, ['sableux', 'limoneux', 'argileux', 'humifere'] as const), exposition: oneOf(m.exposition, ['sud', 'est', 'ouest', 'nord', 'mi-ombre'] as const),
  sousAbri: typeof m.sousAbri === 'boolean' ? m.sousAbri : undefined, modeArrosage: oneOf(m.modeArrosage, ['aucun', 'arrosoir', 'tuyau', 'goutte_a_goutte'] as const),
  voileProtection: !!m.voileProtection, paillage: oneOf(m.paillage, ['aucun', 'organique', 'plastique'] as const) } : undefined);

/** Version courante du format de sauvegarde. Chaque évolution incompatible ajoute UNE migration vers la version suivante dans MIGRATIONS. */
export const SCHEMA_VERSION = 1;
const MIGRATIONS: Record<number, (g: any) => any> = {
  // 0 → 1 : anciens fichiers sans champ version (même structure ; les clés manquantes sont complétées par sanitizeGarden)
  0: (g) => ({ ...g, version: 1 }),
};
/** Applique les migrations dans l'ordre. Retourne null si le fichier vient d'une version plus récente (on ne le dégrade pas). */
export function migrateRaw(raw: any): any | null {
  if (!raw || typeof raw !== 'object') return null;
  let v = typeof raw.version === 'number' && isFinite(raw.version) ? Math.floor(raw.version) : 0;
  if (v > SCHEMA_VERSION) return null;
  let g = raw;
  while (v < SCHEMA_VERSION) { const m = MIGRATIONS[v]; if (!m) return null; g = m(g); v++; }
  return g;
}

/** Contrôle d'invariants d'un jardin en mémoire (après une action de l'utilisateur). Retourne le problème, ou null si tout va bien.
 *  Sert de garde-fou central : une valeur absurde (champ vidé → NaN, nombre infini) est refusée au lieu de corrompre le jardin et la sauvegarde. */
export function gardenProblem(g: Garden): string | null {
  const f = (v: unknown) => typeof v === 'number' && isFinite(v);
  if (!f(g.terrain.width) || !f(g.terrain.length) || g.terrain.width < 1 || g.terrain.length < 1 || g.terrain.width > 500 || g.terrain.length > 500) return 'Dimensions du terrain invalides (1 à 500 m).';
  if (g.verger && (!f(g.verger.width) || !f(g.verger.length) || g.verger.width < 2 || g.verger.length < 2 || g.verger.width > 500 || g.verger.length > 500)) return 'Dimensions du verger invalides (2 à 500 m).';
  const L = g.terrain.localisation; if (L && (!f(L.lat) || !f(L.lon) || Math.abs(L.lat) > 90 || Math.abs(L.lon) > 180)) return 'Coordonnées GPS invalides.';
  if (g.structures.length > LIMITS.structures) return `Limite de ${LIMITS.structures} structures atteinte.`;
  if (g.plants.length > LIMITS.plants) return `Limite de ${LIMITS.plants} plantes atteinte.`;
  for (const s of g.structures) if (![s.x, s.z, s.rotation].every(f) || !f(s.width) || !f(s.length) || !f(s.height) || s.width <= 0 || s.length <= 0 || s.height <= 0 || s.width > 100 || s.length > 100 || s.height > 10) return 'Dimension ou position de structure invalide.';
  for (const p of g.plants) if (![p.x, p.z, p.growth].every(f) || Math.abs(p.x) > LIMITS.coord || Math.abs(p.z) > LIMITS.coord) return 'Position ou stade de plante invalide.';
  return null;
}

export function sanitizeGarden(raw0: any): Garden | null {
  const raw = migrateRaw(raw0);
  if (!raw || typeof raw !== 'object' || !raw.terrain || typeof raw.terrain !== 'object') return null;
  const t = { ...raw.terrain, width: raw.terrain.width ?? raw.terrain.largeur, length: raw.terrain.length ?? raw.terrain.longueur };
  const width = clamp(num(t.width, 10), 1, 500), length = clamp(num(t.length, 6), 1, 500);
  const pos = (v: unknown, d: number) => clamp(num(v, d), -LIMITS.coord, LIMITS.coord);
  const ids = new Set<string>();
  const structures: Structure[] = uniqueBy((Array.isArray(raw.structures) ? raw.structures : [])
    .map((s: any) => (s && typeof s === 'object' && typeof s.type === 'string' && Object.prototype.hasOwnProperty.call(TYPE_ALIAS, s.type) ? { ...s, type: TYPE_ALIAS[s.type], width: s.width ?? s.largeur, length: s.length ?? s.longueur, height: s.height ?? s.hauteur } : s))
    .filter((s: any) => s && typeof s === 'object' && safeId(s.id) && typeof s.type === 'string' && Object.prototype.hasOwnProperty.call(STRUCTURES, s.type))
    .map((s: any): Structure => {
      const sp = STRUCTURES[s.type as StructureType];
      return { id: safeId(s.id)!, type: s.type, name: str(s.name ?? sp.label, 80), x: pos(s.x, width / 2), z: pos(s.z, length / 2),
        rotation: num(s.rotation, 0) % 360, width: clamp(num(s.width, sp.defaults.width), 0.1, 100),
        length: clamp(num(s.length, sp.defaults.length), 0.1, 100), height: clamp(num(s.height, sp.defaults.height), 0.05, 10), open: !!s.open, metaAgro: metaOf(s.metaAgro) };
    }), LIMITS.structures);
  structures.forEach((s) => ids.add(s.id));
  const plants: Plant[] = uniqueBy((Array.isArray(raw.plants) ? raw.plants : [])
    .map((p: any) => (p && typeof p === 'object' ? { ...p, type: p.type ?? p.espece, growth: p.growth ?? p.stade, parentId: p.parentId ?? p.zoneId } : p))
    .filter((p: any) => p && typeof p === 'object' && safeId(p.id) && safeId(p.type))
    .map((p: any): Plant => ({ id: safeId(p.id)!, type: safeId(p.type)!, x: pos(p.x, 0), z: pos(p.z, 0), growth: clamp(num(p.growth, 1), 0, 1),
      parentId: p.parentId != null && ids.has(String(p.parentId)) ? String(p.parentId) : null, name: p.name ? str(p.name, 80) : undefined,
      datePlantation: validDate(p.datePlantation) ? p.datePlantation : undefined, ...(p.area === 'verger' ? { area: 'verger' as const } : {}),
      ...(p.precocite === 'precoce' || p.precocite === 'tardive' ? { precocite: p.precocite } : {}), ...(typeof p.variete === 'string' && p.variete.trim() ? { variete: p.variete.trim().slice(0, 60) } : {}) }))
    .map((p: Plant) => (p.area === 'verger' ? { ...p, parentId: null } : p)), LIMITS.plants);
  const journal: JournalEntry[] = uniqueBy((Array.isArray(raw.journal) ? raw.journal : []).filter((j: any) => j && typeof j === 'object' && safeId(j.id) && validDate(j.date) && JOURNAL_TYPES.has(j.type))
    .map((j: any): JournalEntry => ({ id: safeId(j.id)!, date: j.date, type: j.type, zoneId: safeId(j.zoneId), plantType: safeId(j.plantType) ?? undefined,
      quantity: typeof j.quantity === 'number' && isFinite(j.quantity) ? clamp(j.quantity, -1e6, 1e6) : undefined, unit: UNITS.has(j.unit) ? j.unit : undefined, note: j.note ? str(j.note, LIMITS.note) : undefined })), LIMITS.journal);
  const terrain: Garden['terrain'] = { width, length };
  if (Array.isArray(t.vertices) && t.vertices.length >= 3 && t.vertices.length <= 500 && t.vertices.every((v: any) => Array.isArray(v))) terrain.vertices = t.vertices.map((v: any) => [pos(v[0], 0), pos(v[1], 0)]);
  const loc = t.localisation;
  if (loc && typeof loc === 'object' && typeof loc.lat === 'number' && typeof loc.lon === 'number' && isFinite(loc.lat) && isFinite(loc.lon)) terrain.localisation = { lat: clamp(loc.lat, -90, 90), lon: clamp(loc.lon, -180, 180), nom: loc.nom ? str(loc.nom, 120) : undefined };
  if (t.metaAgro) terrain.metaAgro = metaOf(t.metaAgro);
  const plan = uniqueBy((Array.isArray(raw.plan) ? raw.plan : []).filter((x: any) => x && typeof x === 'object' && safeId(x.id) && safeId(x.type) && validDate(x.date) && (x.kind === 'semis-abri' || x.kind === 'plantation'))
    .map((x: any) => ({ id: safeId(x.id)!, type: safeId(x.type)!, zoneId: safeId(x.zoneId) ?? 'ground', date: x.date, count: clamp(Math.round(num(x.count, 1)), 1, 500), kind: x.kind, note: x.note ? str(x.note, LIMITS.note) : undefined })), LIMITS.plan);
  const v = raw.verger;
  const verger = v && typeof v === 'object' && typeof v.width === 'number' && typeof v.length === 'number' && isFinite(v.width) && isFinite(v.length) ? { width: clamp(v.width, 2, 500), length: clamp(v.length, 2, 500), ...(v.metaAgro ? { metaAgro: metaOf(v.metaAgro) } : {}) } : undefined;
  const archive = uniqueBy((Array.isArray(raw.archive) ? raw.archive : []).filter((a: any) => a && typeof a === 'object' && safeId(a.type) && validDate(a.dateFin) && (a.statut === 'termine' || a.statut === 'echec'))
    .map((a: any) => ({ id: safeId(a.id) ?? Math.random().toString(36).slice(2), type: safeId(a.type)!, name: typeof a.name === 'string' ? str(a.name, 80) : undefined, zoneId: safeId(a.zoneId) ?? 'ground', datePlantation: validDate(a.datePlantation) ? a.datePlantation : undefined, dateFin: a.dateFin, statut: a.statut })), LIMITS.archive);
  return { version: SCHEMA_VERSION as 1, name: str(raw.name ?? 'Mon jardin', 80), terrain, structures, plants: verger ? plants : plants.map((p) => (p.area === 'verger' ? { ...p, area: undefined } : p)), journal, ...(plan.length ? { plan } : {}), ...(archive.length ? { archive } : {}), ...(verger ? { verger } : {}) };
}

export async function exportGardenJson(g: Garden): Promise<void> {
  await shareFile(new File([JSON.stringify(g, null, 2)], `jardin-${new Date().toISOString().slice(0, 10)}.json`, { type: 'application/json' }), g.name);
}

/** Feuille de partage iOS (Fichiers, iCloud Drive, Calendrier…) ou téléchargement classique ailleurs. */
export async function shareFile(file: File, title: string): Promise<void> {
  const fname = file.name;
  const nav = navigator as any;
  if (/iPhone|iPad|iPod/.test(navigator.userAgent) && nav.canShare?.({ files: [file] })) {
    try { await nav.share({ files: [file], title }); return; } catch (e: any) { if (e?.name === 'AbortError') return; }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a'); a.href = url; a.download = fname; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export async function readGardenFile(f: File): Promise<Garden> {
  if (f.size > LIMITS.fileBytes) throw new Error(`fichier trop volumineux (${(f.size / 1048576).toFixed(1)} Mo, maximum ${LIMITS.fileBytes / 1048576} Mo)`);
  let raw: any;
  try { raw = JSON.parse(await f.text()); } catch { throw new Error("ce fichier n'est pas un JSON valide"); }
  if (raw && typeof raw.version === 'number' && raw.version > SCHEMA_VERSION) throw new Error('fichier créé par une version plus récente de l\'application');
  const g = sanitizeGarden(raw);
  if (!g) throw new Error('Fichier JSON de jardin invalide');
  return g;
}
