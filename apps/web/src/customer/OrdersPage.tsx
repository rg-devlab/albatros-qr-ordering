import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ChevronRight, ClipboardList } from 'lucide-react';
import type { OrderView } from '@albatros/shared';
import { api, getSessionToken } from '../lib/api';
import { OrderStatusBadge, PaymentStatusBadge } from '../components/ui/Badge';
import { EmptyState } from '../components/ui/Misc';
import { Button } from '../components/ui/Button';
import { fmtTime, formatRON } from '../lib/format';
import { useCustomer } from './context';

export default function OrdersPage() {
  const { connected } = useCustomer();
  const q = useQuery<{ orders: OrderView[] }>({ queryKey: ['orders', getSessionToken()], queryFn: () => api('/api/public/orders'), refetchInterval: connected ? false : 10000 });
  const orders = q.data?.orders ?? [];
  const total = orders.filter((o) => o.status !== 'CANCELLED').reduce((s, o) => s + o.totalBani - o.refundedBani, 0);
  return (
    <div className="min-h-dvh pb-10">
      <header className="sticky top-0 z-30 bg-sand-50/95 backdrop-blur px-4 h-14 flex items-center gap-3 border-b border-navy-900/5">
        <Link to=".." relative="path" className="size-10 grid place-items-center rounded-full hover:bg-navy-900/5" aria-label="Înapoi"><ArrowLeft size={22} /></Link>
        <h1 className="text-xl font-semibold text-navy-900">Comenzile mele</h1>
      </header>
      {orders.length === 0 ? (
        <EmptyState icon={<ClipboardList />} title="Nicio comandă încă" body="Comenzile tale de la această locație apar aici." action={<Link to=".." relative="path"><Button>Vezi meniul</Button></Link>} />
      ) : (
        <div className="px-4 pt-4 space-y-3">
          {orders.map((o) => (
            <Link key={o.id} to={o.id} className="block bg-white rounded-2xl shadow-card border border-navy-900/5 p-4 active:scale-[0.99]">
              <div className="flex items-center justify-between">
                <p className="font-semibold text-navy-900">Comanda #{o.number} <span className="text-navy-900/50 font-normal text-sm ml-1">{fmtTime(o.placedAt)}</span></p>
                <ChevronRight size={18} className="text-navy-900/40" />
              </div>
              <p className="text-sm text-navy-900/70 mt-1 line-clamp-1">{o.items.map((i) => `${i.quantity}× ${i.productName}`).join(', ')}</p>
              <div className="mt-2 flex items-center gap-2 flex-wrap"><OrderStatusBadge status={o.status} /><PaymentStatusBadge status={o.paymentStatus} /><span className="ml-auto font-bold">{formatRON(o.totalBani)}</span></div>
            </Link>
          ))}
          <div className="bg-navy-900 text-white rounded-2xl p-4 flex items-center justify-between"><span className="text-white/70">Total sesiune</span><span className="text-xl font-bold">{formatRON(total)}</span></div>
        </div>
      )}
    </div>
  );
}
