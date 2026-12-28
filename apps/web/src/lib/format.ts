export { formatRON } from '@albatros/shared';

const tf = new Intl.DateTimeFormat('ro-RO', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Bucharest' });
const df = new Intl.DateTimeFormat('ro-RO', { day: '2-digit', month: 'short', timeZone: 'Europe/Bucharest' });
const dtf = new Intl.DateTimeFormat('ro-RO', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Bucharest' });

export const fmtTime = (iso: string | null | undefined) => (iso ? tf.format(new Date(iso)) : '–');
export const fmtDate = (iso: string | null | undefined) => (iso ? df.format(new Date(iso)) : '–');
export const fmtDateTime = (iso: string | null | undefined) => (iso ? dtf.format(new Date(iso)) : '–');

export function elapsed(iso: string, now = Date.now()): string {
  const s = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 1000));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  return `${h}h ${m % 60}m`;
}

export function minutesLabel(seconds: number | null | undefined): string {
  if (!seconds) return '–';
  const m = Math.round(seconds / 60);
  return m < 1 ? '< 1 min' : `${m} min`;
}

export function orderNo(n: number) { return `#${n}`; }

export function pct(bps: number) { return `${(bps / 100).toLocaleString('ro-RO', { maximumFractionDigits: 2 })}%`; }

export function slugify(s: string) {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}
