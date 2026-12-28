import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Banknote, CreditCard, Clock, Smartphone, ShieldCheck } from 'lucide-react';
import type { MenuProduct, OrderView, PaymentMethod } from '@albatros/shared';
import { ONLINE_PAYMENT_METHODS, PAYMENT_METHOD_LABEL } from '@albatros/shared';
import { useCustomer, lineTotal } from './context';
import { useCart, EMPTY_LINES } from './cartStore';
import { Button } from '../components/ui/Button';
import { Textarea } from '../components/ui/Field';
import { useToast } from '../components/ui/Toast';
import { ApiError, post } from '../lib/api';
import { formatRON } from '../lib/format';
import { cn } from '../components/ui/cn';
import { PaymentSimulator } from './PaymentSimulator';

const ICON: Record<PaymentMethod, React.ReactNode> = {
  APPLE_PAY: <Smartphone size={22} />, GOOGLE_PAY: <Smartphone size={22} />, CARD_ONLINE: <CreditCard size={22} />,
  CASH_ON_DELIVERY: <Banknote size={22} />, CARD_ON_DELIVERY: <CreditCard size={22} />, PAY_LATER: <Clock size={22} />,
};
const DESC: Record<PaymentMethod, string> = {
  APPLE_PAY: 'Plată rapidă, comanda intră imediat în preparare',
  GOOGLE_PAY: 'Plată rapidă, comanda intră imediat în preparare',
  CARD_ONLINE: 'Card bancar, plată securizată online',
  CASH_ON_DELIVERY: 'Plătești numerar când primești comanda',
  CARD_ON_DELIVERY: 'Plătești cu cardul la POS, la livrare',
  PAY_LATER: 'Plătești totul la final, la restaurant',
};
const newKey = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);

export default function CheckoutPage() {
  const { scope, productsById, menu } = useCustomer();
  const nav = useNavigate();
  const toast = useToast();
  const lines = useCart((s) => s.carts[scope] ?? EMPTY_LINES);
  const clear = useCart((s) => s.clear);
  const methods = menu.zone.paymentMethods;
  const [method, setMethod] = useState<PaymentMethod>(methods[0] ?? 'CARD_ONLINE');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [idemKey] = useState(newKey); // stable per checkout attempt → duplicate taps/retries return the same order
  const [pendingOrder, setPendingOrder] = useState<OrderView | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const rows = lines.map((l) => ({ line: l, p: productsById.get(l.productId) })).filter((r): r is { line: typeof r.line; p: MenuProduct } => !!r.p);
  const total = useMemo(() => rows.reduce((s, r) => s + lineTotal(r.p, r.line), 0), [rows]);
  const isOnline = ONLINE_PAYMENT_METHODS.includes(method);
  const needsConfirm = !isOnline && method !== 'PAY_LATER' && menu.zone.cashRequiresConfirmation;

  useEffect(() => { if (rows.length === 0 && !submitted) nav('..', { relative: 'path', replace: true }); }, [rows.length, submitted, nav]);

  const submit = async () => {
    setBusy(true);
    try {
      const res = await post<{ order: OrderView; created: boolean }>('/api/public/checkout', {
        items: rows.map((r) => ({ productId: r.p.id, quantity: r.line.quantity, modifierOptionIds: r.line.modifierOptionIds, note: r.line.note })),
        paymentMethod: method, note: note.trim() || undefined, idempotencyKey: idemKey,
      });
      // The order is persisted only now; never show success before this point.
      setSubmitted(true);
      clear(scope);
      if (res.order.paymentStatus === 'PENDING' && res.order.payment) {
        setPendingOrder(res.order);
      } else {
        toast.push('success', 'Comanda a fost trimisă!', `Comanda #${res.order.number}`);
        nav(`../orders/${res.order.id}`, { relative: 'path', replace: true });
      }
    } catch (e) {
      const err = e as ApiError;
      toast.push('error', 'Comanda nu a putut fi trimisă', err.message);
      if (err.code === 'PRODUCT_UNAVAILABLE' || err.code === 'PRODUCT_UNAVAILABLE_IN_ZONE' || err.code === 'PRODUCT_NOT_FOUND') nav('../cart', { relative: 'path' });
    } finally { setBusy(false); }
  };

  return (
    <div className="pb-32 min-h-dvh">
      <header className="sticky top-0 z-30 bg-sand-50/95 backdrop-blur px-4 h-14 flex items-center gap-3 border-b border-navy-900/5">
        <Link to="../cart" relative="path" className="size-10 grid place-items-center rounded-full hover:bg-navy-900/5" aria-label="Înapoi"><ArrowLeft size={22} /></Link>
        <h1 className="text-xl font-semibold text-navy-900">Finalizare comandă</h1>
      </header>

      <div className="px-4 pt-4 space-y-5">
        <div className="bg-navy-900 text-white rounded-2xl p-4 flex items-center justify-between">
          <div><p className="text-white/60 text-xs font-semibold uppercase tracking-wider">Se livrează la</p><p className="font-semibold text-lg">{menu.location.display}</p></div>
          <ShieldCheck className="text-sea-500" />
        </div>

        <section>
          <h2 className="font-semibold text-navy-900 mb-2">Metoda de plată</h2>
          <div className="space-y-2">
            {methods.map((m) => (
              <button key={m} onClick={() => setMethod(m)} className={cn('w-full flex items-center gap-3 rounded-2xl border bg-white p-3.5 text-left', method === m ? 'border-sea-600 ring-4 ring-sea-600/15' : 'border-navy-900/10')}>
                <span className={cn('size-11 rounded-xl grid place-items-center shrink-0', method === m ? 'bg-sea-600 text-white' : 'bg-navy-50 text-navy-700')}>{ICON[m]}</span>
                <span className="grow min-w-0"><span className="block font-semibold text-navy-900">{PAYMENT_METHOD_LABEL[m]}</span><span className="block text-xs text-navy-900/60">{DESC[m]}</span></span>
                <span className={cn('size-5 rounded-full border-2 grid place-items-center shrink-0', method === m ? 'border-sea-600 bg-sea-600' : 'border-navy-900/30')}>{method === m && <span className="size-2 rounded-full bg-white" />}</span>
              </button>
            ))}
          </div>
          {isOnline && <p className="text-xs text-navy-900/60 mt-2">Plată simulată (demo) — nu se introduc date reale de card și nu se transferă bani.</p>}
          {needsConfirm && <p className="text-xs text-navy-900/60 mt-2">Pe plajă, comenzile cu plata la livrare sunt confirmate de personal înainte de preparare.</p>}
        </section>

        <section>
          <h2 className="font-semibold text-navy-900 mb-2">Observații pentru comandă <span className="text-navy-900/40 font-normal">(opțional)</span></h2>
          <Textarea value={note} onChange={(e) => setNote(e.target.value.slice(0, 500))} placeholder="Ex: suntem la umbrela cu prosopul albastru" />
        </section>

        <section className="bg-white rounded-2xl shadow-card border border-navy-900/5 p-4">
          <h2 className="font-semibold text-navy-900 mb-2">Rezumat</h2>
          <ul className="space-y-1.5 text-sm">
            {rows.map(({ line, p }) => (
              <li key={line.key} className="flex justify-between gap-3"><span className="text-navy-900/80"><b className="text-navy-900">{line.quantity}×</b> {p.name}</span><span className="tabular-nums">{formatRON(lineTotal(p, line))}</span></li>
            ))}
          </ul>
          <div className="flex justify-between text-lg font-bold text-navy-900 mt-3 pt-3 border-t border-navy-900/10"><span>Total de plată</span><span>{formatRON(total)}</span></div>
          <p className="text-[11px] text-navy-900/50 mt-1">Prețul final este calculat de server la trimiterea comenzii.</p>
        </section>
      </div>

      <div className="fixed bottom-0 inset-x-0 z-40 max-w-lg mx-auto px-4 safe-bottom bg-gradient-to-t from-sand-50 via-sand-50 to-transparent pt-6">
        <Button size="xl" variant="sea" className="w-full justify-between px-5" loading={busy} onClick={submit}>
          <span className="whitespace-nowrap">{isOnline ? 'Plătește și comandă' : 'Trimite comanda'}</span><span className="whitespace-nowrap">{formatRON(total)}</span>
        </Button>
      </div>

      <PaymentSimulator order={pendingOrder} onDone={(o) => { setPendingOrder(null); nav(`../orders/${o.id}`, { relative: 'path', replace: true }); }} />
    </div>
  );
}
