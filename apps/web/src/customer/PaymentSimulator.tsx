import { useState } from 'react';
import { CreditCard, Lock } from 'lucide-react';
import type { OrderView } from '@albatros/shared';
import { PAYMENT_METHOD_LABEL } from '@albatros/shared';
import { Sheet } from '../components/ui/Sheet';
import { Button } from '../components/ui/Button';
import { post, ApiError } from '../lib/api';
import { useToast } from '../components/ui/Toast';
import { formatRON } from '../lib/format';

/** Demo stand-in for the payment provider's hosted page: the user picks the outcome. */
export function PaymentSimulator({ order, onDone }: { order: OrderView | null; onDone: (o: OrderView) => void }) {
  const toast = useToast();
  const [busy, setBusy] = useState<'SUCCESS' | 'FAIL' | null>(null);
  const run = async (outcome: 'SUCCESS' | 'FAIL') => {
    if (!order?.payment) return;
    setBusy(outcome);
    try {
      await new Promise((r) => setTimeout(r, 900));
      const res = await post<{ order: OrderView }>(`/api/public/payments/${order.payment.id}/simulate`, { outcome });
      if (outcome === 'SUCCESS') toast.push('success', 'Plată confirmată', `Comanda #${res.order.number} a intrat în preparare.`);
      else toast.push('error', 'Plata a eșuat (simulare)', 'Poți reîncerca sau alege altă metodă de plată.');
      onDone(res.order);
    } catch (e) {
      toast.push('error', 'Eroare la plată', e instanceof ApiError ? e.message : undefined);
      if (order) onDone(order);
    } finally { setBusy(null); }
  };
  return (
    <Sheet open={!!order} onClose={() => order && onDone(order)} title={<span className="flex items-center gap-2"><Lock size={18} className="text-sea-600" /> Plată securizată (demo)</span>}>
      {order && (
        <div className="pb-2">
          <div className="rounded-2xl bg-gradient-to-br from-navy-900 to-navy-700 text-white p-5">
            <div className="flex items-center justify-between"><span className="text-white/70 text-sm">{PAYMENT_METHOD_LABEL[order.paymentMethod]}</span><CreditCard /></div>
            <p className="text-3xl font-bold mt-6 tabular-nums">{formatRON(order.totalBani)}</p>
            <p className="text-white/70 text-sm mt-1">Comanda #{order.number} · Albatros</p>
            <p className="font-mono text-white/50 text-sm mt-4 tracking-widest">•••• •••• •••• 4242</p>
          </div>
          <div className="mt-4 rounded-xl bg-sun-100 text-[#7A5A12] text-xs font-semibold px-3 py-2">
            Tranzacție simulată. Nu se colectează date de card și nu se transferă bani. În producție, acest pas este preluat de procesatorul de plăți (ex. Stripe, Netopia, Apple Pay / Google Pay).
          </div>
          <div className="mt-4 space-y-2">
            <Button size="xl" variant="sea" className="w-full" loading={busy === 'SUCCESS'} disabled={!!busy} onClick={() => run('SUCCESS')}>Confirmă plata de {formatRON(order.totalBani)}</Button>
            <Button size="md" variant="ghost" className="w-full text-navy-900/60" loading={busy === 'FAIL'} disabled={!!busy} onClick={() => run('FAIL')}>Simulează o plată eșuată</Button>
          </div>
        </div>
      )}
    </Sheet>
  );
}
