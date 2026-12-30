/** Degrés-jours plafonnés : moyenne simple avec coupure horizontale (Tmax bornée à Tcap, Tmin relevée à Tbase).
 *  Évite qu'un pic de chaleur sous abri gonfle le cumul de croissance. */
export function computeGDD(tmin: number, tmax: number, tBase: number, tCap = 99): number {
  return Math.max(0, (Math.min(tmax, tCap) + Math.max(tmin, tBase)) / 2 - tBase);
}
/** Température du sol à 10 cm estimée : moyenne glissante de 11 jours de la température moyenne de l'air. */
export function soilTemp10(tmeans: number[], i: number): number | null {
  if (i < 0 || i >= tmeans.length) return null;
  const from = Math.max(0, i - 10); let s = 0; for (let k = from; k <= i; k++) s += tmeans[k];
  return s / (i - from + 1);
}
