import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Banknote, Check, CircleCheckBig, CreditCard, PackageCheck, Receipt, RotateCcw, Truck, UserPlus, XCircle } from 'lucide-react';
import type { AuthUser, OrderView } from '@albatros/shared';
import { PAYMENT_METHOD_LABEL, ONLINE_PAYMENT_METHODS } from '@albatros/shared';
import { Sheet } from '../components/ui/Sheet';
import { Button } from '../components/ui/Button';
import { Field, Input, Select, Textarea } from '../components/ui/Field';
import { FiscalBadge, OrderStatusBadge, PaymentStatusBadge, TaskStatusBadge } from '../components/ui/Badge';
import { api, post, ApiError } from '../lib/api';
import { useToast } from '../components/ui/Toast';
import { fmtDateTime, fmtTime, formatRON } from '../lib/format';
import { ItemLine, OrderHeader } from './OrderCard';
import { useNow } from '../lib/useNow';

type Mode = null | 'reject' | 'cancel' | 'refund' | 'fiscal' | 'assign' | 'collect';
const can = (u: AuthUser, roles: string[]) => roles.includes(u.role);

export function OrderDetail({ order, user, onClose }: { order: OrderView | null; user: AuthUser; onClose: () => void }) {
  const toast = useToast();
  const now = useNow(5000);
  const [busy, setBusy] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>(null);
  const [reason, setReason] = useState('');
  const [amount, setAmount] = useState('');
  const [receipt, setReceipt] = useState('');
  const [runnerId, setRunnerId] = useState('');
  const [collectMethod, setCollectMethod] = useState<'CASH_ON_DELIVERY' | 'CARD_ON_DELIVERY'>('CASH_ON_DELIVERY');
  const runnersQ = useQuery<{ runners: { id: string; name: string; role: string }[] }>({ queryKey: ['staff', 'runners'], queryFn: () => api('/api/staff/runners'), enabled: mode === 'assign' });
  const detailQ = useQuery<{ refunds: { id: string; amountBani: number; reason: string; createdAt: string }[]; audit: { id: string; action: string; actorName: string; createdAt: string }[] }>({
    queryKey: ['staff', 'order-detail', order?.id, order?.refundedBani, order?.status, order?.fiscalStatus], queryFn: () => api(`/api/staff/orders/${order!.id}`), enabled: !!order,
  });

  if (!order) return null;
  const o = order;
  const act = async (label: string, path: string, body?: unknown) => {
    setBusy(label);
    try { await post(path, body); setMode(null); setReason(''); setAmount(''); setReceipt(''); }
    catch (e) { toast.push('error', 'Acțiunea nu a reușit', e instanceof ApiError ? e.message : undefined); }
    finally { setBusy(null); }
  };
  const isFinal = o.status === 'DELIVERED' || o.status === 'CANCELLED';
  const isPaid = o.paymentStatus === 'PAID' || o.paymentStatus === 'PARTIALLY_REFUNDED';
  const canCollect = !isPaid && o.status !== 'CANCELLED' && !(ONLINE_PAYMENT_METHODS.includes(o.paymentMethod) && o.paymentStatus === 'PENDING');
  const remaining = o.payment ? o.payment.amountBani - o.payment.refundedBani : 0;

  return (
    <Sheet open={!!order} onClose={onClose} size="lg" title={<span>Comanda #{o.number}</span>}>
      <OrderHeader o={o} now={now} />
      <div className="mt-2 flex flex-wrap gap-1.5"><OrderStatusBadge status={o.status} /><PaymentStatusBadge status={o.paymentStatus} /><FiscalBadge status={o.fiscalStatus} /></div>

      <div className="mt-4 grid sm:grid-cols-2 gap-4">
        <div>
          <h4 className="text-xs font-bold uppercase tracking-wider text-navy-900/50 mb-2">Produse</h4>
          <ul className="space-y-2">{o.items.map((it) => <ItemLine key={it.id} it={it} />)}</ul>
          {o.note && <p className="mt-3 text-sm text-coral-600 font-semibold">Observații client: „{o.note}”</p>}
          <div className="mt-3 pt-3 border-t border-navy-900/10 text-sm space-y-1">
            <div className="flex justify-between"><span className="text-navy-900/60">Total</span><b>{formatRON(o.totalBani)}</b></div>
            {o.refundedBani > 0 && <div className="flex justify-between text-coral-600"><span>Rambursat</span><b>−{formatRON(o.refundedBani)}</b></div>}
            <div className="flex justify-between"><span className="text-navy-900/60">Plată</span><span>{PAYMENT_METHOD_LABEL[o.paymentMethod]}</span></div>
            <div className="flex justify-between"><span className="text-navy-900/60">Comision platformă</span><span>{(o.commissionRateBps / 100).toLocaleString('ro-RO')}%</span></div>
          </div>
        </div>
        <div>
          <h4 className="text-xs font-bold uppercase tracking-wider text-navy-900/50 mb-2">Stații</h4>
          <ul className="space-y-1.5">
            {o.tasks.map((t) => <li key={t.id} className="flex items-center justify-between text-sm"><span className="font-semibold">{t.stationName}</span><span className="flex items-center gap-2 text-xs text-navy-900/60">{t.readyAt ? fmtTime(t.readyAt) : t.startedAt ? `de la ${fmtTime(t.startedAt)}` : ''}<TaskStatusBadge status={t.status} /></span></li>)}
          </ul>
          <h4 className="text-xs font-bold uppercase tracking-wider text-navy-900/50 mt-4 mb-2">Cronologie</h4>
          <ul className="text-sm space-y-1 text-navy-900/80">
            <li className="flex justify-between"><span>Plasată</span><span>{fmtTime(o.placedAt)}</span></li>
            {o.confirmedAt && <li className="flex justify-between"><span>Confirmată</span><span>{fmtTime(o.confirmedAt)}</span></li>}
            {o.preparingAt && <li className="flex justify-between"><span>În preparare</span><span>{fmtTime(o.preparingAt)}</span></li>}
            {o.readyAt && <li className="flex justify-between"><span>Gata</span><span>{fmtTime(o.readyAt)}</span></li>}
            {o.deliveredAt && <li className="flex justify-between"><span>Livrată</span><span>{fmtTime(o.deliveredAt)}</span></li>}
            {o.cancelledAt && <li className="flex justify-between text-coral-600"><span>Anulată · {o.cancelReason}</span><span>{fmtTime(o.cancelledAt)}</span></li>}
            {o.assignedRunner && <li className="flex justify-between"><span>Livrator</span><b>{o.assignedRunner.name}</b></li>}
            {o.fiscalStatus === 'MANUAL' && <li className="flex justify-between"><span>Fiscalizată de {o.fiscalConfirmedBy}{o.fiscalReceiptRef ? ` · bon ${o.fiscalReceiptRef}` : ''}</span><span>{fmtTime(o.fiscalConfirmedAt)}</span></li>}
          </ul>
          {detailQ.data && detailQ.data.refunds.length > 0 && (
            <>
              <h4 className="text-xs font-bold uppercase tracking-wider text-navy-900/50 mt-4 mb-2">Rambursări</h4>
              <ul className="text-sm space-y-1">{detailQ.data.refunds.map((r) => <li key={r.id} className="flex justify-between"><span>{r.reason}</span><b className="text-coral-600">−{formatRON(r.amountBani)}</b></li>)}</ul>
            </>
          )}
        </div>
      </div>

      {/* inline forms */}
      {mode && (
        <div className="mt-4 rounded-2xl bg-sand-100 p-4 space-y-3 animate-pop">
          {(mode === 'reject' || mode === 'cancel') && <Field label={mode === 'reject' ? 'Motivul respingerii' : 'Motivul anulării'} hint={isPaid ? '(plata online se rambursează integral)' : undefined}><Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ex: produs indisponibil" /></Field>}
          {mode === 'refund' && (<>
            <Field label={`Suma rambursată (lei) · maxim ${formatRON(remaining)}`}><Input type="number" step="0.01" min="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
            <Field label="Motiv"><Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ex: produs lipsă" /></Field>
          </>)}
          {mode === 'fiscal' && <Field label="Referință bon fiscal (opțional)" hint="din sistemul fiscal existent"><Input value={receipt} onChange={(e) => setReceipt(e.target.value)} placeholder="Ex: BF-104532" /></Field>}
          {mode === 'assign' && <Field label="Atribuie livrarea"><Select value={runnerId} onChange={(e) => setRunnerId(e.target.value)}><option value="">— alege —</option>{runnersQ.data?.runners.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</Select></Field>}
          {mode === 'collect' && <Field label="Cum a plătit clientul?"><Select value={collectMethod} onChange={(e) => setCollectMethod(e.target.value as typeof collectMethod)}><option value="CASH_ON_DELIVERY">Numerar</option><option value="CARD_ON_DELIVERY">Card la POS</option></Select></Field>}
          <div className="flex gap-2 justify-end">
            <Button variant="ghost" onClick={() => setMode(null)}>Renunță</Button>
            {mode === 'reject' && <Button variant="danger" loading={busy === 'reject'} disabled={reason.trim().length < 2} onClick={() => act('reject', `/api/staff/orders/${o.id}/reject`, { reason })}>Respinge comanda</Button>}
            {mode === 'cancel' && <Button variant="danger" loading={busy === 'cancel'} disabled={reason.trim().length < 2} onClick={() => act('cancel', `/api/staff/orders/${o.id}/cancel`, { reason })}>Anulează comanda</Button>}
            {mode === 'refund' && <Button variant="danger" loading={busy === 'refund'} disabled={!(Number(amount) > 0) || reason.trim().length < 2} onClick={() => act('refund', `/api/staff/orders/${o.id}/refund`, { amountBani: Math.round(Number(amount) * 100), reason })}>Rambursează</Button>}
            {mode === 'fiscal' && <Button loading={busy === 'fiscal'} onClick={() => act('fiscal', `/api/staff/orders/${o.id}/fiscalize`, { receiptRef: receipt || undefined })}>Confirmă fiscalizarea</Button>}
            {mode === 'assign' && <Button loading={busy === 'assign'} disabled={!runnerId} onClick={() => act('assign', `/api/staff/orders/${o.id}/assign`, { userId: runnerId })}>Atribuie</Button>}
            {mode === 'collect' && <Button variant="sea" loading={busy === 'collect'} onClick={() => act('collect', `/api/staff/orders/${o.id}/collect`, { method: collectMethod })}>Confirmă încasarea {formatRON(o.totalBani)}</Button>}
          </div>
        </div>
      )}

      {/* actions */}
      {!mode && (
        <div className="mt-5 flex flex-wrap gap-2">
          {o.status === 'PLACED' && o.paymentStatus !== 'PENDING' && <Button variant="sea" loading={busy === 'accept'} onClick={() => act('accept', `/api/staff/orders/${o.id}/accept`)} iconLeft={<Check size={18} />}>Acceptă</Button>}
          {o.status === 'PLACED' && can(user, ['OWNER', 'MANAGER', 'WAITER']) && <Button variant="outline" onClick={() => setMode('reject')} iconLeft={<XCircle size={18} />}>Respinge</Button>}
          {['CONFIRMED', 'PREPARING'].includes(o.status) && <Button loading={busy === 'ready'} onClick={() => act('ready', `/api/staff/orders/${o.id}/ready`)} iconLeft={<PackageCheck size={18} />}>Marchează gata</Button>}
          {['READY', 'DELIVERING'].includes(o.status) && can(user, ['OWNER', 'MANAGER', 'WAITER', 'RUNNER']) && (<>
            {o.status === 'READY' && <Button variant="sea" loading={busy === 'deliver'} onClick={() => act('deliver', `/api/staff/orders/${o.id}/deliver`)} iconLeft={<Truck size={18} />}>Preia livrarea</Button>}
            <Button variant="primary" loading={busy === 'delivered'} onClick={() => act('delivered', `/api/staff/orders/${o.id}/delivered`)} iconLeft={<CircleCheckBig size={18} />}>Livrată</Button>
            <Button variant="outline" onClick={() => setMode('assign')} iconLeft={<UserPlus size={18} />}>Atribuie</Button>
          </>)}
          {canCollect && can(user, ['OWNER', 'MANAGER', 'WAITER', 'RUNNER']) && <Button variant="sand" onClick={() => setMode('collect')} iconLeft={o.paymentMethod === 'CARD_ON_DELIVERY' ? <CreditCard size={18} /> : <Banknote size={18} />}>Încasează</Button>}
          {isPaid && remaining > 0 && can(user, ['OWNER', 'MANAGER']) && <Button variant="outline" onClick={() => setMode('refund')} iconLeft={<RotateCcw size={18} />}>Rambursare</Button>}
          {o.fiscalStatus === 'NONE' && o.status !== 'CANCELLED' && can(user, ['OWNER', 'MANAGER', 'WAITER']) && <Button variant="outline" onClick={() => setMode('fiscal')} iconLeft={<Receipt size={18} />}>Fiscalizată manual</Button>}
          {!isFinal && o.status !== 'PLACED' && can(user, ['OWNER', 'MANAGER', 'WAITER']) && <Button variant="ghost" className="text-coral-600" onClick={() => setMode('cancel')}>Anulează</Button>}
        </div>
      )}

      {detailQ.data && detailQ.data.audit.length > 0 && (
        <details className="mt-5 text-xs text-navy-900/60">
          <summary className="cursor-pointer font-semibold">Istoric acțiuni ({detailQ.data.audit.length})</summary>
          <ul className="mt-2 space-y-1">{detailQ.data.audit.map((a) => <li key={a.id} className="flex justify-between gap-3"><span>{a.action} · {a.actorName}</span><span className="tabular-nums shrink-0">{fmtDateTime(a.createdAt)}</span></li>)}</ul>
        </details>
      )}
    </Sheet>
  );
}
