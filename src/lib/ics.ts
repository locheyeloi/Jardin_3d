import type { Garden } from '../types';
import { getSpec } from '../config/catalog';
import { addDays } from '../agro/dates';

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const ymd = (iso: string) => iso.replace(/-/g, '');
/** Plie une ligne à 75 octets maximum (RFC 5545 §3.1). */
function fold(line: string): string {
  const enc = new TextEncoder(); if (enc.encode(line).length <= 75) return line;
  const out: string[] = []; let cur = '', n = 0;
  for (const ch of line) { const b = enc.encode(ch).length; if (n + b > (out.length ? 74 : 75)) { out.push(cur); cur = ''; n = 0; } cur += ch; n += b; }
  out.push(cur); return out.join('\r\n ');
}
const hash = (s: string) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };

export interface IcsInput { garden: Garden; today: string; etas: Array<{ type: string; zoneId: string; date: string; count: number }> }
/** Calendrier iCalendar (.ics) : planning de semis / plantations + récoltes estimées. Événements sur la journée, sans heure. */
export function buildIcs({ garden, today, etas }: IcsInput): { text: string; count: number } {
  const zn = (id: string) => (id === 'ground' ? 'Pleine terre' : id === 'verger' ? 'Verger' : garden.structures.find((s) => s.id === id)?.name ?? 'Jardin');
  const ev: Array<{ uid: string; date: string; title: string; desc: string }> = [];
  for (const p of garden.plan ?? []) {
    if (p.date < today) continue;
    ev.push({ uid: `plan-${p.id}`, date: p.date, title: `${p.kind === 'semis-abri' ? 'Semis sous abri' : 'Plantation'} : ${getSpec(p.type).name} ×${p.count}`, desc: `${zn(p.zoneId)}${p.note ? ' · ' + p.note : ''}` });
  }
  for (const e of etas) {
    if (e.date < today) continue;
    ev.push({ uid: `eta-${e.type}-${e.zoneId}`, date: e.date, title: `Récolte estimée : ${getSpec(e.type).name}`, desc: `${zn(e.zoneId)} · ${e.count} plant${e.count > 1 ? 's' : ''} · estimation par degrés-jours, à confirmer sur place` });
  }
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Jardin 3D//FR', 'CALSCALE:GREGORIAN', `X-WR-CALNAME:${esc(garden.name || 'Jardin 3D')}`];
  for (const e of ev) L.push('BEGIN:VEVENT', `UID:${hash(e.uid)}-${ymd(e.date)}@jardin3d`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${ymd(e.date)}`, `DTEND;VALUE=DATE:${ymd(addDays(e.date, 1))}`, `SUMMARY:${esc(e.title)}`, `DESCRIPTION:${esc(e.desc)}`, 'TRANSP:TRANSPARENT', 'END:VEVENT');
  L.push('END:VCALENDAR');
  return { text: L.map(fold).join('\r\n') + '\r\n', count: ev.length };
}
