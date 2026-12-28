import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Bell, Check, ChefHat, CircleCheckBig, MapPin, PackageCheck, Receipt, RefreshCw, Send, Truck, XCircle } from 'lucide-react';
import type { OrderStatus, OrderView, PaymentMethod } from '@albatros/shared';
import { ONLINE_PAYMENT_METHODS, ORDER_STATUS_LABEL, PAYMENT_METHOD_LABEL } from '@albatros/shared';
import { api, post, ApiError } from '../lib/api';
import { useCustomer } from './context';
import { useCart } from './cartStore';
import { Button } from '../components/ui/Button';
import { OrderStatusBadge, PaymentStatusBadge } from '../components/ui/Badge';
import { Sheet } from '../components/ui/Sheet';
import { FullPageSpinner } from '../components/ui/Spinner';
import { useToast } from '../components/ui/Toast';
import { fmtTime, formatRON } from '../lib/format';
import { cn } from '../components/ui/cn';
import { ServiceSheet } from './ServiceSheet';
import { PaymentSimulator } from './PaymentSimulator';

const STEPS: { status: OrderStatus; icon: React.ReactNode; at: (o: OrderView) => string | null }[] = [
  { status: 'PLACED', icon: <Send size={16} />, at: (o) => o.placedAt },
  { status: 'CONFIRMED', icon: <Check size={16} />, at: (o) => o.confirmedAt },
  { status: 'PREPARING', icon: <ChefHat size={16} />, at: (o) => o.preparingAt },
  { status: 'READY', icon: <PackageCheck size={16} />, at: (o) => o.readyAt },
  { status: 'DELIVERING', icon: <Truck size={16} />, at: (o) => o.deliveringAt },
  { status: 'DELIVERED', icon: <CircleCheckBig size={16} />, at: (o) => o.deliveredAt },
];
const ORDER_INDEX: Record<OrderStatus, number> = { PLACED: 0, CONFIRMED: 1, PREPARING: 2, READY: 3, DELIVERING: 4, DELIVERED: 5, CANCELLED: -1 };

export default function OrderTrackingPage() {
  const { orderId = '' } = useParams();
  const { menu, scope, productsById, connected } = useCustomer();
  const nav = useNavigate();
  const toast = useToast();
  const add = useCart((s) => s.add);
  const [service, setService] = useState(false);
  const [retry, setRetry] = useState(false);
  const [paying, setPaying] = useState<OrderView | null>(null);
  const [busy, setBusy] = useState(false);

  const q = useQuery<{ order: OrderView }, ApiError>({ queryKey: ['order', orderId], queryFn: () => api(`/api/public/orders/${orderId}`), refetchInterval: connected ? false : 8000 });
  if (q.isLoading) return <FullPageSpinner label="Încărcăm comanda…" />;
  if (!q.data) return <div className="p-6 text-center"><p className="font-semibold">Comanda nu a fost găsită.</p><Link to="../.." relative="path" className="text-sea-700 font-semibold">Înapoi la meniu</Link></div>;
  const o = q.data.order;
  const idx = ORDER_INDEX[o.status];
  const cancelled = o.status === 'CANCELLED';
  const awaitingPayment = o.paymentStatus === 'PENDING' || o.paymentStatus === 'FAILED';
  const waitingStaff = o.status === 'PLACED' && !awaitingPayment;

  const retryWith = async (m: PaymentMethod) => {
    setBusy(true);
    try {
      const res = await post<{ order: OrderView }>(`/api/public/orders/${o.id}/retry-payment`, { paymentMethod: m });
      setRetry(false);
      if (res.order.paymentStatus === 'PENDING') setPaying(res.order);
      else toast.push('success', 'Metoda de plată a fost schimbată');
    } catch (e) { toast.push('error', 'Nu s-a putut relua plata', e instanceof ApiError ? e.message : undefined); } finally { setBusy(false); }
  };
  const cancel = async () => {
    if (!confirm('Sigur anulezi această comandă?')) return;
    setBusy(true);
    try { await post(`/api/public/orders/${o.id}/cancel`); toast.push('info', 'Comanda a fost anulată'); } catch (e) { toast.push('error', 'Nu s-a putut anula', e instanceof ApiError ? e.message : undefined); } finally { setBusy(false); }
  };
  const reorder = () => {
    let n = 0;
    for (const it of o.items) {
      if (!it.productId) continue;
      const p = productsById.get(it.productId);
      if (!p || !p.available) continue;
      const optIds = it.modifiers.map((m) => p.modifierGroups.flatMap((g) => g.options).find((op) => op.name === m.optionName)?.id).filter((x): x is string => !!x);
      add(scope, { productId: it.productId, quantity: it.quantity, modifierOptionIds: optIds, note: it.note ?? undefined });
      n++;
    }
    toast.push(n ? 'success' : 'info', n ? `${n} produse adăugate în coș` : 'Produsele nu mai sunt disponibile');
    nav('../../cart', { relative: 'path' });
  };

  return (
    <div className="pb-28 min-h-dvh">
      <header className="sticky top-0 z-30 bg-sand-50/95 backdrop-blur px-4 h-14 flex items-center gap-3 border-b border-navy-900/5">
        <Link to="../.." relative="path" className="size-10 grid place-items-center rounded-full hover:bg-navy-900/5" aria-label="Înapoi la meniu"><ArrowLeft size={22} /></Link>
        <h1 className="text-xl font-semibold text-navy-900">Comanda #{o.number}</h1>
        <span className={cn('ml-auto size-2.5 rounded-full', connected ? 'bg-emerald-500' : 'bg-navy-900/20')} title={connected ? 'Actualizare în timp real' : 'Reconectare…'} />
      </header>

      <div className="px-4 pt-4 space-y-4">
        {/* status hero */}
        <div className={cn('rounded-3xl p-5 text-white relative overflow-hidden', cancelled ? 'bg-coral-600' : o.status === 'DELIVERED' ? 'bg-emerald-600' : 'bg-navy-900')}>
          <div className="absolute -right-8 -top-10 size-40 rounded-full bg-white/10 blur-xl" />
          <p className="text-white/70 text-xs font-semibold uppercase tracking-[0.18em]">Stare comandă</p>
          <h2 className="text-[28px] font-semibold leading-tight mt-1">
            {awaitingPayment && !cancelled ? (o.paymentStatus === 'FAILED' ? 'Plata a eșuat' : 'Așteaptă plata') : waitingStaff ? 'Așteaptă confirmarea' : ORDER_STATUS_LABEL[o.status]}
          </h2>
          <p className="text-white/80 mt-1.5 text-sm">
            {cancelled ? (o.cancelReason ?? 'Comanda a fost anulată.') :
              awaitingPayment ? 'Finalizează plata pentru ca bucătăria să înceapă pregătirea.' :
                waitingStaff ? 'Un coleg confirmă comanda în câteva momente.' :
                  o.status === 'DELIVERED' ? 'Poftă bună! Mulțumim că ai comandat la Albatros.' :
                    o.status === 'READY' || o.status === 'DELIVERING' ? 'Comanda vine spre tine chiar acum.' :
                      `Timp estimat ~${menu.zone.estimatedPrepMinutes} min · ${o.location.display}`}
          </p>
          {!cancelled && (
            <div className="mt-4 flex items-center gap-1.5">
              {STEPS.map((s, i) => <span key={s.status} className={cn('h-1.5 flex-1 rounded-full', i <= idx ? 'bg-white' : 'bg-white/25', i === idx && o.status !== 'DELIVERED' && 'pulse-ring')} />)}
            </div>
          )}
        </div>

        {/* payment actions */}
        {awaitingPayment && !cancelled && (
          <div className="bg-white rounded-2xl shadow-card border border-coral-100 p-4">
            <div className="flex items-center justify-between"><p className="font-semibold text-navy-900">Plată {PAYMENT_METHOD_LABEL[o.paymentMethod]}</p><PaymentStatusBadge status={o.paymentStatus} /></div>
            {o.payment?.failureReason && <p className="text-sm text-coral-600 mt-1">{o.payment.failureReason}</p>}
            <div className="mt-3 flex gap-2">
              {o.paymentStatus === 'PENDING' && o.payment && <Button variant="sea" className="grow" onClick={() => setPaying(o)}>Continuă plata</Button>}
              {o.paymentStatus === 'FAILED' && <Button variant="sea" className="grow" onClick={() => setRetry(true)} iconLeft={<RefreshCw size={18} />}>Încearcă din nou</Button>}
              <Button variant="ghost" className="text-coral-600" loading={busy} onClick={cancel}>Anulează</Button>
            </div>
          </div>
        )}

        {/* timeline */}
        {!cancelled && (
          <div className="bg-white rounded-2xl shadow-card border border-navy-900/5 p-4">
            <ol className="space-y-3">
              {STEPS.map((s, i) => {
                const done = i <= idx; const current = i === idx && o.status !== 'DELIVERED'; const at = s.at(o);
                return (
                  <li key={s.status} className="flex items-center gap-3">
                    <span className={cn('size-8 rounded-full grid place-items-center shrink-0', done ? 'bg-sea-600 text-white' : 'bg-navy-900/5 text-navy-900/30', current && 'ring-4 ring-sea-600/20')}>{s.icon}</span>
                    <span className={cn('grow font-medium', done ? 'text-navy-900' : 'text-navy-900/40')}>{ORDER_STATUS_LABEL[s.status]}</span>
                    <span className="text-xs text-navy-900/50 tabular-nums">{at ? fmtTime(at) : ''}</span>
                  </li>
                );
              })}
            </ol>
          </div>
        )}

        {/* items */}
        <div className="bg-white rounded-2xl shadow-card border border-navy-900/5 p-4">
          <div className="flex items-center justify-between mb-2"><h3 className="font-semibold text-navy-900">Produse</h3><OrderStatusBadge status={o.status} /></div>
          <ul className="divide-y divide-navy-900/5">
            {o.items.map((it) => (
              <li key={it.id} className="py-2.5 flex items-start gap-3">
                <span className="font-bold text-navy-900 tabular-nums w-7">{it.quantity}×</span>
                <div className="grow min-w-0">
                  <p className="font-medium text-navy-900">{it.productName}</p>
                  {it.modifiers.length > 0 && <p className="text-xs text-navy-900/60">{it.modifiers.map((m) => m.optionName).join(' · ')}</p>}
                  {it.note && <p className="text-xs text-navy-900/60 italic">„{it.note}”</p>}
                </div>
                <div className="text-right">
                  <p className="font-semibold tabular-nums">{formatRON(it.lineTotalBani)}</p>
                  {!cancelled && it.status === 'READY' && o.status !== 'DELIVERED' && <p className="text-[11px] font-bold text-sea-700">gata</p>}
                </div>
              </li>
            ))}
          </ul>
          {o.note && <p className="text-sm text-navy-900/70 italic mt-2">Observații: „{o.note}”</p>}
          <div className="mt-3 pt-3 border-t border-navy-900/10 space-y-1.5 text-sm">
            <div className="flex justify-between"><span className="text-navy-900/70">Total</span><span className="font-bold text-navy-900 text-base">{formatRON(o.totalBani)}</span></div>
            {o.refundedBani > 0 && <div className="flex justify-between text-coral-600"><span>Rambursat</span><span>−{formatRON(o.refundedBani)}</span></div>}
            <div className="flex justify-between items-center"><span className="text-navy-900/70">Plată · {PAYMENT_METHOD_LABEL[o.paymentMethod]}</span><PaymentStatusBadge status={o.paymentStatus} /></div>
            <div className="flex justify-between items-center"><span className="text-navy-900/70 flex items-center gap-1"><MapPin size={14} /> Locație</span><span className="font-medium">{o.location.display}</span></div>
          </div>
        </div>

        {/* actions */}
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" size="lg" onClick={() => setService(true)} iconLeft={<Bell size={18} className="text-sea-600" />}>Personal</Button>
          <Button variant="secondary" size="lg" onClick={reorder} iconLeft={<RefreshCw size={18} className="text-sea-600" />}>Comandă din nou</Button>
          <Button variant="secondary" size="lg" onClick={() => nav('../..', { relative: 'path' })} iconLeft={<Receipt size={18} className="text-sea-600" />}>Meniu</Button>
          <Button variant="secondary" size="lg" onClick={() => nav('..', { relative: 'path' })} iconLeft={<XCircle size={18} className="text-sea-600 rotate-45" />}>Comenzile mele</Button>
        </div>
      </div>

      <ServiceSheet open={service} onClose={() => setService(false)} />
      <PaymentSimulator order={paying} onDone={() => setPaying(null)} />
      <Sheet open={retry} onClose={() => setRetry(false)} title="Alege metoda de plată">
        <div className="space-y-2 pb-2">
          {menu.zone.paymentMethods.map((m) => (
            <Button key={m} variant={ONLINE_PAYMENT_METHODS.includes(m) ? 'primary' : 'secondary'} size="lg" className="w-full" disabled={busy} onClick={() => retryWith(m)}>{PAYMENT_METHOD_LABEL[m]}</Button>
          ))}
        </div>
      </Sheet>
    </div>
  );
}
