import { config } from '../config.js';

const fmt = new Intl.DateTimeFormat('en-CA', {
  timeZone: config.timezone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false,
});

export function localParts(d: Date): { date: string; hour: number; minute: number; weekday: number } {
  const parts = fmt.formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '00';
  const date = `${get('year')}-${get('month')}-${get('day')}`;
  const hour = Number(get('hour')) % 24;
  const minute = Number(get('minute'));
  // weekday in business timezone
  const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
  return { date, hour, minute, weekday };
}

/** Start of the local (Europe/Bucharest) day containing `d`, as a UTC Date. */
export function startOfLocalDay(d: Date): Date {
  const { date } = localParts(d);
  // find the UTC instant where local time is 00:00 of that date: try offsets +2/+3
  for (const off of [2, 3]) {
    const candidate = new Date(`${date}T00:00:00+0${off}:00`);
    if (localParts(candidate).date === date && localParts(candidate).hour === 0) return candidate;
  }
  return new Date(`${date}T00:00:00+02:00`);
}

export function monthKey(d: Date): string {
  return localParts(d).date.slice(0, 7);
}

/** UTC instant for a wall-clock time (hour:minute) on a local (Europe/Bucharest) calendar date `YYYY-MM-DD`. */
export function localToUtc(date: string, hour: number, minute: number): Date {
  const hh = String(hour).padStart(2, '0');
  const mm = String(minute).padStart(2, '0');
  for (const off of ['+02:00', '+03:00']) {
    const candidate = new Date(`${date}T${hh}:${mm}:00${off}`);
    const p = localParts(candidate);
    if (p.date === date && p.hour === hour) return candidate;
  }
  return new Date(`${date}T${hh}:${mm}:00+02:00`);
}
