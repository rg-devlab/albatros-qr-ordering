import { io, type Socket } from 'socket.io-client';
import { useEffect, useRef, useState } from 'react';
import type { StaffEvent } from '@albatros/shared';

export function createSocket(auth: { sessionToken?: string } | Record<string, never>): Socket {
  return io({ path: '/socket.io', auth, transports: ['websocket', 'polling'], withCredentials: true, reconnectionDelay: 800, reconnectionDelayMax: 5000 });
}

/** Subscribes to server events; `onEvent` always sees the latest closure. Returns connection state. */
export function useRealtime(auth: { sessionToken?: string } | null, onEvent: (e: StaffEvent) => void, deps: unknown[] = []) {
  const cb = useRef(onEvent);
  cb.current = onEvent;
  const [connected, setConnected] = useState(false);
  useEffect(() => {
    if (!auth) return;
    const s = createSocket(auth);
    s.on('connect', () => setConnected(true));
    s.on('disconnect', () => setConnected(false));
    s.on('connect_error', () => setConnected(false));
    s.on('event', (e: StaffEvent) => cb.current(e));
    return () => { s.close(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auth?.sessionToken, ...deps]);
  return connected;
}

export function useOnline() {
  const [online, setOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true); const off = () => setOnline(false);
    window.addEventListener('online', on); window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, []);
  return online;
}
