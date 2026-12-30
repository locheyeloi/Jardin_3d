// Dates ISO (YYYY-MM-DD) manipulées en UTC pour éviter les décalages d'heure d'été.
export const todayIso = (): string => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const ms = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
export const addDays = (iso: string, n: number): string => new Date(ms(iso) + n * 86400000).toISOString().slice(0, 10);
export const diffDays = (a: string, b: string): number => Math.round((ms(a) - ms(b)) / 86400000);
export const dayOfYear = (iso: string): number => diffDays(iso, iso.slice(0, 4) + '-01-01');
export const weekday = (iso: string): number => (new Date(ms(iso)).getUTCDay() + 6) % 7; // 0 = lundi
export const month = (iso: string): number => +iso.slice(5, 7);
const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
export const MONTHS_FR = MOIS;
export const JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
export const fmtShort = (iso: string): string => `${+iso.slice(8, 10)} ${MOIS[+iso.slice(5, 7) - 1]}`;
export const fmtDow = (iso: string): string => JOURS[weekday(iso)].slice(0, 3) + '.';
export const dateFromDoy = (year: number, doy: number): string => addDays(`${year}-01-01`, doy);
