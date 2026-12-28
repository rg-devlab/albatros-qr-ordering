import { tenantSettingsSchema, type TenantSettings } from '@albatros/shared';
import { localParts } from '../lib/time.js';

export const DEFAULT_HOURS = Array.from({ length: 7 }, (_, day) => ({ day, open: '09:00', close: '23:30', closed: false }));

export function parseSettings(raw: unknown): TenantSettings {
  const r = tenantSettingsSchema.safeParse(raw ?? {});
  const s = r.success ? r.data : tenantSettingsSchema.parse({});
  if (!s.openingHours) s.openingHours = DEFAULT_HOURS;
  return s;
}

/** Returns null when ordering is open, otherwise a Romanian reason. */
export function orderingClosedReason(settings: TenantSettings, now = new Date()): string | null {
  if (settings.orderingPaused) return settings.pausedMessage || 'Preluarea comenzilor este suspendată temporar.';
  if (settings.enforceOpeningHours && settings.openingHours) {
    const { hour, minute, weekday } = localParts(now);
    const today = settings.openingHours.find((h) => h.day === weekday);
    if (!today || today.closed) return 'Astăzi suntem închiși.';
    const cur = hour * 60 + minute;
    const [oh, om] = today.open.split(':').map(Number);
    const [ch, cm] = today.close.split(':').map(Number);
    const open = oh! * 60 + om!;
    const close = ch! * 60 + cm!;
    const within = close > open ? cur >= open && cur < close : cur >= open || cur < close;
    if (!within) return `Program: ${today.open} – ${today.close}.`;
  }
  return null;
}
