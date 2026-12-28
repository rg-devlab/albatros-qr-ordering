import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Beer, Bell, BellOff, ChefHat, ClipboardList, LayoutDashboard, LogOut, Truck, Volume2, VolumeX, Wifi, WifiOff } from 'lucide-react';
import type { OrderView } from '@albatros/shared';
import { ROLE_LABEL } from '@albatros/shared';
import { useLogout, useMe } from '../lib/auth';
import { FullPageSpinner } from '../components/ui/Spinner';
import { Wordmark } from '../components/ui/Misc';
import { cn } from '../components/ui/cn';
import { useNow } from '../lib/useNow';
import { StaffLogin } from './StaffLogin';
import { useStaffData } from './useStaffData';
import { OrderDetail } from './OrderDetail';
import { BoardView, DeliveryView, RequestsPanel, StationView } from './views';

type View = 'board' | 'bar' | 'kitchen' | 'delivery' | 'requests';
const VIEWS: { key: View; label: string; icon: React.ReactNode }[] = [
  { key: 'board', label: 'Comenzi', icon: <ClipboardList size={18} /> },
  { key: 'bar', label: 'Bar', icon: <Beer size={18} /> },
  { key: 'kitchen', label: 'Bucătărie', icon: <ChefHat size={18} /> },
  { key: 'delivery', label: 'Livrări', icon: <Truck size={18} /> },
  { key: 'requests', label: 'Solicitări', icon: <Bell size={18} /> },
];
const DEFAULT_VIEW: Record<string, View> = { BARTENDER: 'bar', KITCHEN: 'kitchen', RUNNER: 'delivery', WAITER: 'board', MANAGER: 'board', OWNER: 'board', PLATFORM_ADMIN: 'board' };
const ALLOWED: Record<string, View[]> = {
  BARTENDER: ['bar', 'requests'], KITCHEN: ['kitchen'], RUNNER: ['delivery', 'board', 'requests'],
  WAITER: ['board', 'requests', 'delivery', 'bar', 'kitchen'], MANAGER: ['board', 'bar', 'kitchen', 'delivery', 'requests'], OWNER: ['board', 'bar', 'kitchen', 'delivery', 'requests'],
};

export default function StaffApp() {
  const me = useMe();
  if (me.isLoading) return <FullPageSpinner />;
  if (!me.data?.user || !me.data.user.tenantId) return <StaffLogin />;
  return <StaffShell user={me.data.user} tenantName={me.data.tenant?.name ?? ''} />;
}

function StaffShell({ user, tenantName }: { user: NonNullable<ReturnType<typeof useMe>['data']>['user']; tenantName: string }) {
  const logout = useLogout();
  const now = useNow(5000);
  const data = useStaffData(true);
  const allowed = ALLOWED[user.role] ?? ['board'];
  const [view, setView] = useState<View>(DEFAULT_VIEW[user.role] ?? 'board');
  const [openId, setOpenId] = useState<string | null>(null);
  const openOrder = useMemo(() => data.orders.find((o) => o.id === openId) ?? null, [data.orders, openId]);
  const openRequests = data.requests.filter((r) => r.status !== 'RESOLVED').length;
  const newOrders = data.orders.filter((o) => o.status === 'PLACED').length;
  const isAdmin = user.role === 'OWNER' || user.role === 'MANAGER';

  const counts: Partial<Record<View, number>> = {
    board: newOrders, requests: openRequests,
    bar: data.orders.filter((o) => ['CONFIRMED', 'PREPARING'].includes(o.status) && o.tasks.some((t) => t.stationKind === 'BAR' && t.status !== 'READY')).length,
    kitchen: data.orders.filter((o) => ['CONFIRMED', 'PREPARING'].includes(o.status) && o.tasks.some((t) => t.stationKind !== 'BAR' && t.status !== 'READY')).length,
    delivery: data.orders.filter((o) => o.status === 'READY' || o.status === 'DELIVERING').length,
  };

  return (
    <div className="min-h-dvh bg-sand-50" onClickCapture={data.chime.unlock}>
      <header className="sticky top-0 z-30 bg-navy-900 text-white">
        <div className="px-4 h-14 flex items-center gap-3">
          <Wordmark light size="sm" text={tenantName || 'Albatros'} />
          <span className="hidden sm:inline text-white/50 text-sm">· Personal</span>
          <nav className="ml-4 hidden md:flex items-center gap-1">
            {VIEWS.filter((v) => allowed.includes(v.key)).map((v) => (
              <button key={v.key} onClick={() => setView(v.key)} className={cn('relative h-9 px-3 rounded-lg text-sm font-semibold inline-flex items-center gap-1.5 transition-colors', view === v.key ? 'bg-white text-navy-900' : 'text-white/80 hover:bg-white/10')}>
                {v.icon}{v.label}
                {!!counts[v.key] && <span className={cn('ml-1 min-w-5 h-5 px-1 rounded-full text-[11px] font-extrabold grid place-items-center', view === v.key ? 'bg-navy-900 text-white' : 'bg-coral-500 text-white')}>{counts[v.key]}</span>}
              </button>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-1.5">
            <span className={cn('inline-flex items-center gap-1 text-xs font-semibold px-2 h-8 rounded-lg', data.connected ? 'text-emerald-300' : 'text-coral-500 bg-white/10')} title={data.connected ? 'Conectat în timp real' : 'Reconectare…'}>{data.connected ? <Wifi size={16} /> : <WifiOff size={16} />}<span className="hidden sm:inline">{data.connected ? 'Live' : 'Offline'}</span></span>
            <button onClick={data.chime.toggle} className="size-9 grid place-items-center rounded-lg hover:bg-white/10" title={data.chime.enabled ? 'Sunet activ' : 'Sunet oprit'}>{data.chime.enabled ? <Volume2 size={18} /> : <VolumeX size={18} className="text-white/50" />}</button>
            {isAdmin && <Link to="/admin" className="hidden sm:inline-flex h-9 px-3 items-center gap-1.5 rounded-lg text-sm font-semibold bg-sea-600 hover:bg-sea-700"><LayoutDashboard size={16} /> Administrare</Link>}
            <div className="hidden sm:block text-right leading-tight ml-1"><p className="text-sm font-semibold">{user.name}</p><p className="text-[11px] text-white/60">{ROLE_LABEL[user.role]}</p></div>
            <button onClick={() => void logout()} className="size-9 grid place-items-center rounded-lg hover:bg-white/10" title="Ieșire"><LogOut size={18} /></button>
          </div>
        </div>
        <nav className="md:hidden flex gap-1 px-3 pb-2 overflow-x-auto no-scrollbar">
          {VIEWS.filter((v) => allowed.includes(v.key)).map((v) => (
            <button key={v.key} onClick={() => setView(v.key)} className={cn('shrink-0 h-9 px-3 rounded-lg text-sm font-semibold inline-flex items-center gap-1.5', view === v.key ? 'bg-white text-navy-900' : 'text-white/80 bg-white/10')}>
              {v.icon}{v.label}{!!counts[v.key] && <span className="min-w-5 h-5 px-1 rounded-full bg-coral-500 text-white text-[11px] font-extrabold grid place-items-center">{counts[v.key]}</span>}
            </button>
          ))}
        </nav>
      </header>

      <main className="p-4 max-w-[1800px] mx-auto">
        {data.loading ? <FullPageSpinner /> : (
          <>
            {view === 'board' && (
              <div className="space-y-4">
                {openRequests > 0 && <section><h2 className="text-sm font-bold uppercase tracking-wider text-coral-600 mb-2 flex items-center gap-1.5"><Bell size={14} /> Solicitări de la clienți</h2><RequestsPanel requests={data.requests} now={now} /></section>}
                <BoardView orders={data.orders} now={now} onOpen={(o) => setOpenId(o.id)} flash={data.flash} />
              </div>
            )}
            {view === 'bar' && <StationView orders={data.orders} stations={data.stations} kinds={['BAR']} now={now} onOpen={(o) => setOpenId(o.id)} />}
            {view === 'kitchen' && <StationView orders={data.orders} stations={data.stations} kinds={['KITCHEN', 'PIZZA', 'GRILL', 'OTHER']} now={now} onOpen={(o) => setOpenId(o.id)} />}
            {view === 'delivery' && <DeliveryView orders={data.orders} now={now} onOpen={(o) => setOpenId(o.id)} user={user} />}
            {view === 'requests' && <RequestsPanel requests={data.requests} now={now} />}
          </>
        )}
      </main>
      {!data.chime.enabled && <div className="fixed bottom-3 right-3 text-xs text-navy-900/50 flex items-center gap-1"><BellOff size={12} /> sunet oprit</div>}
      <OrderDetail order={openOrder as OrderView | null} user={user} onClose={() => setOpenId(null)} />
    </div>
  );
}
