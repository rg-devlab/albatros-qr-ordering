import type { ReactNode } from 'react';
import type { FiscalStatus, OrderStatus, PaymentStatus, PrepTaskStatus } from '@albatros/shared';
import { FISCAL_STATUS_LABEL, ORDER_STATUS_LABEL, PAYMENT_STATUS_LABEL, PREP_TASK_STATUS_LABEL } from '@albatros/shared';
import { cn } from './cn';

type Tone = 'navy' | 'sea' | 'sand' | 'coral' | 'sun' | 'gray' | 'green';
const tones: Record<Tone, string> = {
  navy: 'bg-navy-100 text-navy-900',
  sea: 'bg-sea-100 text-sea-700',
  sand: 'bg-sand-200 text-sand-900',
  coral: 'bg-coral-100 text-coral-600',
  sun: 'bg-sun-100 text-[#7A5A12]',
  gray: 'bg-navy-900/5 text-navy-900/60',
  green: 'bg-emerald-100 text-emerald-800',
};
export function Badge({ tone = 'gray', children, className, dot }: { tone?: Tone; children: ReactNode; className?: string; dot?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold tracking-wide whitespace-nowrap', tones[tone], className)}>
      {dot && <span className="size-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}

const orderTone: Record<OrderStatus, Tone> = { PLACED: 'sun', CONFIRMED: 'navy', PREPARING: 'sand', READY: 'sea', DELIVERING: 'sea', DELIVERED: 'green', CANCELLED: 'coral' };
export const OrderStatusBadge = ({ status, className }: { status: OrderStatus; className?: string }) => <Badge tone={orderTone[status]} dot className={className}>{ORDER_STATUS_LABEL[status]}</Badge>;

const payTone: Record<PaymentStatus, Tone> = { UNPAID: 'gray', PENDING: 'sun', PAID: 'green', FAILED: 'coral', REFUNDED: 'coral', PARTIALLY_REFUNDED: 'sand' };
export const PaymentStatusBadge = ({ status, className }: { status: PaymentStatus; className?: string }) => <Badge tone={payTone[status]} className={className}>{PAYMENT_STATUS_LABEL[status]}</Badge>;

const taskTone: Record<PrepTaskStatus, Tone> = { PENDING: 'gray', IN_PROGRESS: 'sand', READY: 'green', CANCELLED: 'coral' };
export const TaskStatusBadge = ({ status, className }: { status: PrepTaskStatus; className?: string }) => <Badge tone={taskTone[status]} className={className}>{PREP_TASK_STATUS_LABEL[status]}</Badge>;

export const FiscalBadge = ({ status, className }: { status: FiscalStatus; className?: string }) => <Badge tone={status === 'MANUAL' ? 'green' : 'gray'} className={className}>{FISCAL_STATUS_LABEL[status]}</Badge>;
