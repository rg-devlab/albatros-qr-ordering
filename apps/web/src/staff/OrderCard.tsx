import type { OrderItemView, OrderView } from '@albatros/shared';
import { PAYMENT_METHOD_LABEL } from '@albatros/shared';
import { Clock, MapPin, StickyNote, Umbrella, UtensilsCrossed } from 'lucide-react';
import { OrderStatusBadge, PaymentStatusBadge } from '../components/ui/Badge';
import { elapsed, formatRON } from '../lib/format';
import { cn } from '../components/ui/cn';

export function ZoneIcon({ kind, size = 16 }: { kind: string; size?: number }) {
  return kind === 'BEACH' ? <Umbrella size={size} /> : <UtensilsCrossed size={size} />;
}

export function ItemLine({ it, compact, onReady }: { it: OrderItemView; compact?: boolean; onReady?: () => void }) {
  return (
    <li className={cn('flex items-start gap-2', it.status === 'READY' && 'opacity-60')}>
      <span className="font-bold tabular-nums text-navy-900 w-8 shrink-0 text-right">{it.quantity}×</span>
      <div className="grow min-w-0">
        <p className={cn('font-semibold text-navy-900 leading-tight', it.status === 'READY' && 'line-through decoration-navy-900/40')}>{it.productName}</p>
        {it.modifiers.length > 0 && <p className="text-xs text-navy-900/70">{it.modifiers.map((m) => m.optionName).join(' · ')}</p>}
        {it.note && <p className="text-xs text-coral-600 font-semibold flex items-center gap-1"><StickyNote size={12} /> {it.note}</p>}
        {!compact && it.stationName && <p className="text-[11px] text-navy-900/40">{it.stationName}</p>}
      </div>
      {onReady && it.status !== 'READY' && it.status !== 'CANCELLED' && (
        <button onClick={onReady} className="shrink-0 h-8 px-2.5 rounded-lg bg-navy-50 text-navy-900 text-xs font-bold hover:bg-sea-100">Gata</button>
      )}
    </li>
  );
}

export function OrderHeader({ o, now, className }: { o: OrderView; now: number; className?: string }) {
  const age = (now - new Date(o.placedAt).getTime()) / 60000;
  const urgent = age > 20 && !['DELIVERED', 'CANCELLED'].includes(o.status);
  return (
    <div className={cn('flex items-start justify-between gap-2', className)}>
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-lg font-bold text-navy-900 tabular-nums">#{o.number}</span>
          {o.priority > 0 && <span className="rounded-md bg-sun-100 text-[#7A5A12] text-[10px] font-extrabold px-1.5 py-0.5">VIP</span>}
          {!o.isSeed && o.zone.kind === 'BEACH' && <span className="rounded-md bg-sea-100 text-sea-700 text-[10px] font-extrabold px-1.5 py-0.5">PLAJĂ</span>}
        </div>
        <p className="text-sm font-semibold text-navy-900/80 flex items-center gap-1.5 mt-0.5"><MapPin size={14} className="text-sea-600" />{o.location.display}</p>
      </div>
      <span className={cn('inline-flex items-center gap-1 text-sm font-bold tabular-nums shrink-0', urgent ? 'text-coral-600' : 'text-navy-900/60')}><Clock size={14} />{elapsed(o.placedAt, now)}</span>
    </div>
  );
}

export function OrderCard({ o, now, onOpen, highlight }: { o: OrderView; now: number; onOpen: () => void; highlight?: boolean }) {
  const awaitingPayment = o.paymentStatus === 'PENDING' || o.paymentStatus === 'FAILED';
  return (
    <button onClick={onOpen} className={cn('w-full text-left bg-white rounded-2xl shadow-card border p-3.5 transition-all hover:shadow-float', highlight ? 'border-sea-600 ring-4 ring-sea-600/20' : 'border-navy-900/5', o.status === 'CANCELLED' && 'opacity-60')}>
      <OrderHeader o={o} now={now} />
      <ul className="mt-2.5 space-y-1.5">{o.items.map((it) => <ItemLine key={it.id} it={it} compact />)}</ul>
      {o.note && <p className="mt-2 text-xs text-coral-600 font-semibold flex items-center gap-1"><StickyNote size={12} /> {o.note}</p>}
      <div className="mt-3 flex items-center gap-1.5 flex-wrap">
        <OrderStatusBadge status={o.status} />
        <PaymentStatusBadge status={o.paymentStatus} />
        <span className="text-xs text-navy-900/60">{PAYMENT_METHOD_LABEL[o.paymentMethod]}</span>
        {awaitingPayment && o.status === 'PLACED' && <span className="text-xs font-bold text-coral-600">așteaptă plata</span>}
        <span className="ml-auto font-bold text-navy-900 tabular-nums">{formatRON(o.totalBani)}</span>
      </div>
      {o.tasks.length > 1 && (
        <div className="mt-2 flex gap-1.5">
          {o.tasks.map((t) => <span key={t.id} className={cn('text-[11px] font-bold rounded-md px-1.5 py-0.5', t.status === 'READY' ? 'bg-emerald-100 text-emerald-800' : t.status === 'IN_PROGRESS' ? 'bg-sand-200 text-sand-900' : 'bg-navy-900/5 text-navy-900/60')}>{t.stationName}: {t.status === 'READY' ? 'gata' : t.status === 'IN_PROGRESS' ? 'în lucru' : 'așteaptă'}</span>)}
        </div>
      )}
    </button>
  );
}
