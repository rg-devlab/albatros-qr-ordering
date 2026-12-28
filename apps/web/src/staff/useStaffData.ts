import { useCallback, useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { OrderView, ServiceRequestView, StaffEvent } from '@albatros/shared';
import { api } from '../lib/api';
import { useRealtime } from '../lib/socket';

export interface Station { id: string; name: string; kind: string }

/** Short two-tone chime via WebAudio (no asset download). Requires a prior user gesture to unlock audio. */
export function useChime() {
  const ctxRef = useRef<AudioContext | null>(null);
  const [enabled, setEnabled] = useState(() => localStorage.getItem('albatros-sound') !== 'off');
  const unlock = useCallback(() => {
    if (!ctxRef.current) ctxRef.current = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    void ctxRef.current.resume();
  }, []);
  const play = useCallback((kind: 'order' | 'request' = 'order') => {
    if (!enabled) return;
    try {
      unlock();
      const ctx = ctxRef.current!;
      const notes = kind === 'order' ? [880, 1174.66] : [659.25, 659.25];
      notes.forEach((f, i) => {
        const o = ctx.createOscillator(); const g = ctx.createGain();
        o.type = 'sine'; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, ctx.currentTime + i * 0.18);
        g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + i * 0.18 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + i * 0.18 + 0.35);
        o.connect(g).connect(ctx.destination); o.start(ctx.currentTime + i * 0.18); o.stop(ctx.currentTime + i * 0.18 + 0.4);
      });
    } catch { /* audio blocked */ }
  }, [enabled, unlock]);
  const toggle = useCallback(() => {
    setEnabled((v) => { const n = !v; localStorage.setItem('albatros-sound', n ? 'on' : 'off'); if (n) unlock(); return n; });
  }, [unlock]);
  return { enabled, toggle, play, unlock };
}

export function useStaffData(enabled: boolean) {
  const qc = useQueryClient();
  const chime = useChime();
  const [flash, setFlash] = useState<string | null>(null);

  const ordersQ = useQuery<{ orders: OrderView[] }>({ queryKey: ['staff', 'orders'], queryFn: () => api('/api/staff/orders'), enabled, refetchInterval: 30_000 });
  const reqQ = useQuery<{ requests: ServiceRequestView[] }>({ queryKey: ['staff', 'requests'], queryFn: () => api('/api/staff/service-requests'), enabled, refetchInterval: 30_000 });
  const stationsQ = useQuery<{ stations: Station[] }>({ queryKey: ['staff', 'stations'], queryFn: () => api('/api/staff/stations'), enabled, staleTime: 300_000 });

  const onEvent = useCallback((e: StaffEvent) => {
    if (e.type === 'order.created' || e.type === 'order.updated') {
      qc.setQueryData<{ orders: OrderView[] }>(['staff', 'orders'], (prev) => {
        const list = prev?.orders ?? [];
        const idx = list.findIndex((o) => o.id === e.order.id);
        return { orders: idx >= 0 ? list.map((o) => (o.id === e.order.id ? e.order : o)) : [...list, e.order] };
      });
      if (e.type === 'order.created' || (e.type === 'order.updated' && e.order.status === 'CONFIRMED' && e.order.paymentStatus === 'PAID' && e.order.confirmedAt && Date.now() - new Date(e.order.confirmedAt).getTime() < 5000)) {
        chime.play('order'); setFlash(e.order.id); setTimeout(() => setFlash(null), 4000);
      }
      qc.invalidateQueries({ queryKey: ['admin'] });
    } else if (e.type === 'service_request.created' || e.type === 'service_request.updated') {
      qc.setQueryData<{ requests: ServiceRequestView[] }>(['staff', 'requests'], (prev) => {
        const list = prev?.requests ?? [];
        const idx = list.findIndex((r) => r.id === e.request.id);
        return { requests: idx >= 0 ? list.map((r) => (r.id === e.request.id ? e.request : r)) : [...list, e.request] };
      });
      if (e.type === 'service_request.created') chime.play('request');
    } else if (e.type === 'menu.updated' || e.type === 'settings.updated') {
      qc.invalidateQueries({ queryKey: ['admin'] });
    }
  }, [qc, chime]);
  const connected = useRealtime(enabled ? {} : null, onEvent);
  useEffect(() => { if (connected) { ordersQ.refetch(); reqQ.refetch(); } /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [connected]);

  return { orders: ordersQ.data?.orders ?? [], requests: reqQ.data?.requests ?? [], stations: stationsQ.data?.stations ?? [], connected, chime, flash, loading: ordersQ.isLoading };
}
