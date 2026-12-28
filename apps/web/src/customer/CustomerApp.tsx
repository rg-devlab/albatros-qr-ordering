import { useCallback, useEffect, useMemo, useState } from 'react';
import { Route, Routes, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { MenuResponse, OrderView, StaffEvent } from '@albatros/shared';
import { ApiError, post, setSessionToken } from '../lib/api';
import { useOnline, useRealtime } from '../lib/socket';
import { FullPageSpinner } from '../components/ui/Spinner';
import { OfflineBanner, Wordmark } from '../components/ui/Misc';
import { Button } from '../components/ui/Button';
import { CustomerContext } from './context';
import MenuPage from './MenuPage';
import CartPage from './CartPage';
import CheckoutPage from './CheckoutPage';
import OrderTrackingPage from './OrderTrackingPage';
import OrdersPage from './OrdersPage';

const sessKey = (token: string) => `albatros-session:${token}`;

export default function CustomerApp() {
  const { slug = '', token = '' } = useParams();
  const qc = useQueryClient();
  const online = useOnline();
  const [sessionToken, setTok] = useState<string | null>(() => localStorage.getItem(sessKey(token)));

  const menuQ = useQuery<MenuResponse, ApiError>({
    queryKey: ['menu', slug, token],
    queryFn: async () => {
      const m = await post<MenuResponse>(`/api/public/${slug}/locations/${token}/session`, { existingSessionToken: sessionToken ?? undefined });
      localStorage.setItem(sessKey(token), m.session.token);
      setSessionToken(m.session.token);
      setTok(m.session.token);
      return m;
    },
    retry: (count, err) => err.status !== 404 && count < 2,
    staleTime: 60_000,
  });
  useEffect(() => { if (menuQ.data) setSessionToken(menuQ.data.session.token); }, [menuQ.data]);

  const onEvent = useCallback((e: StaffEvent) => {
    if (e.type === 'order.created' || e.type === 'order.updated') {
      qc.setQueryData<{ order: OrderView }>(['order', e.order.id], { order: e.order });
      qc.setQueryData<{ orders: OrderView[] }>(['orders', sessionToken], (prev) => {
        const list = prev?.orders ?? [];
        const idx = list.findIndex((o) => o.id === e.order.id);
        return { orders: idx >= 0 ? list.map((o) => (o.id === e.order.id ? e.order : o)) : [e.order, ...list] };
      });
    } else if (e.type === 'menu.updated' || e.type === 'settings.updated') {
      qc.invalidateQueries({ queryKey: ['menu', slug, token] });
    }
  }, [qc, sessionToken, slug, token]);
  const connected = useRealtime(sessionToken ? { sessionToken } : null, onEvent);

  const value = useMemo(() => {
    if (!menuQ.data) return null;
    return {
      menu: menuQ.data, slug, token, scope: token, productsById: new Map(menuQ.data.products.map((p) => [p.id, p])),
      refreshMenu: () => qc.invalidateQueries({ queryKey: ['menu', slug, token] }), connected,
    };
  }, [menuQ.data, slug, token, qc, connected]);

  if (menuQ.isLoading) return <FullPageSpinner label="Deschidem meniul…" />;
  if (menuQ.error || !value) {
    const notFound = menuQ.error?.status === 404;
    return (
      <div className="min-h-dvh grid place-items-center bg-navy-900 text-white p-6">
        <div className="text-center max-w-sm">
          <div className="mx-auto mb-6 w-fit"><Wordmark light size="lg" /></div>
          <h1 className="text-2xl font-semibold">{notFound ? 'Cod QR invalid' : 'Nu am putut deschide meniul'}</h1>
          <p className="text-white/70 mt-2">{notFound ? 'Acest cod nu mai este activ. Vă rugăm cereți ajutorul personalului.' : menuQ.error?.message ?? 'Încercați din nou.'}</p>
          {!notFound && <Button variant="sea" className="mt-6" onClick={() => menuQ.refetch()}>Încearcă din nou</Button>}
        </div>
      </div>
    );
  }

  return (
    <CustomerContext.Provider value={value}>
      <OfflineBanner online={online} />
      <div className="min-h-dvh bg-sand-50 max-w-lg mx-auto sm:shadow-float sm:min-h-screen relative">
        <Routes>
          <Route index element={<MenuPage />} />
          <Route path="cart" element={<CartPage />} />
          <Route path="checkout" element={<CheckoutPage />} />
          <Route path="orders" element={<OrdersPage />} />
          <Route path="orders/:orderId" element={<OrderTrackingPage />} />
        </Routes>
      </div>
    </CustomerContext.Provider>
  );
}
