/** Demande au navigateur de ne pas purger les données du site (utile surtout pour une PWA installée sur iPhone). */
export async function requestPersistence(): Promise<boolean> {
  try {
    const s = navigator.storage;
    if (!s?.persist) return false;
    if (await s.persisted?.()) return true;
    return await s.persist();
  } catch { return false; }
}
export async function isPersisted(): Promise<boolean | null> {
  try { const s = navigator.storage; return s?.persisted ? await s.persisted() : null; } catch { return null; }
}
/** Âge en jours d'une date en ms (null si jamais). */
export const ageDays = (t: number | null) => (t == null ? null : Math.floor((Date.now() - t) / 864e5));
