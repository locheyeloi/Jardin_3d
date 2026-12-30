// Position du soleil (NOAA / Meeus), rayonnement extraterrestre et estimation de Rs (FAO-56). Fonctions pures.
const D = Math.PI / 180;
export const doyOf = (iso: string) => Math.round((Date.parse(iso.slice(0, 10)) - Date.parse(iso.slice(0, 4) + '-01-01')) / 864e5) + 1;

/** Déclinaison solaire (rad), approximation de Fourier de la NOAA (γ = fraction d'année en radians). */
export function declination(doy: number): number {
  const g = (2 * Math.PI / 365) * (doy - 1);
  return 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
}
/** Élévation (rad) et azimut (rad, depuis le nord vers l'est) du soleil à l'heure solaire vraie `h` (12 = midi solaire). */
export function sunAt(latDeg: number, doy: number, h: number): { elev: number; az: number } {
  const phi = latDeg * D, dec = declination(doy), ha = 15 * (h - 12) * D;
  const sinE = Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(ha);
  const elev = Math.asin(Math.max(-1, Math.min(1, sinE)));
  const az = (Math.atan2(Math.sin(ha), Math.cos(ha) * Math.sin(phi) - Math.tan(dec) * Math.cos(phi)) + Math.PI + 2 * Math.PI) % (2 * Math.PI);
  return { elev, az };
}
/** Lever et coucher du soleil en heure solaire vraie (angle horaire au coucher, FAO-56 éq. 25). */
export function dayLength(latDeg: number, doy: number): { rise: number; set: number; hours: number } {
  const x = -Math.tan(latDeg * D) * Math.tan(declination(doy)), ws = Math.acos(Math.max(-1, Math.min(1, x)));
  const hrs = (ws / D) / 15;
  return { rise: 12 - hrs, set: 12 + hrs, hours: 2 * hrs };
}
/** Rayonnement extraterrestre journalier Ra (MJ m⁻² j⁻¹), FAO-56 éq. 21. */
export function extraterrestrial(latDeg: number, doy: number): number {
  const phi = latDeg * D, dr = 1 + 0.033 * Math.cos((2 * Math.PI * doy) / 365), dec = 0.409 * Math.sin((2 * Math.PI * doy) / 365 - 1.39);
  const ws = Math.acos(Math.max(-1, Math.min(1, -Math.tan(phi) * Math.tan(dec))));
  return ((24 * 60) / Math.PI) * 0.082 * dr * (ws * Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.sin(ws));
}
/** Rs estimé par Hargreaves (FAO-56 éq. 50) : krs 0,16 à l'intérieur des terres, 0,19 près des côtes ; borné par Rso ≈ 0,75 Ra. */
export function hargreavesRs(ra: number, tmin: number, tmax: number, krs = 0.17): number {
  return Math.max(0, Math.min(0.75 * ra, krs * Math.sqrt(Math.max(0, tmax - tmin)) * ra));
}
/** Répartition horaire du rayonnement journalier (poids ∝ sinus de l'élévation), 24 valeurs qui somment à 1. */
export function hourlyWeights(latDeg: number, doy: number): number[] {
  const w = Array.from({ length: 24 }, (_, h) => Math.max(0, Math.sin(sunAt(latDeg, doy, h + 0.5).elev)));
  const s = w.reduce((a, b) => a + b, 0) || 1; return w.map((x) => x / s);
}
