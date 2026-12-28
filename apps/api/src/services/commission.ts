import { commissionFor } from '@albatros/shared';
import type { Tx } from '../db.js';
import { monthKey } from '../lib/time.js';

/**
 * (Re)computes the commission record of an order. Eligible only when the order is DELIVERED and paid
 * (fully or partially refunded orders use the net amount; fully refunded / cancelled orders are not eligible).
 * The rate applied is the one stored on the order at placement time, so history stays accurate.
 */
export async function upsertCommission(tx: Tx, orderId: string) {
  const o = await tx.order.findUnique({ where: { id: orderId } });
  if (!o) return;
  const paid = o.paymentStatus === 'PAID' || o.paymentStatus === 'PARTIALLY_REFUNDED';
  const base = Math.max(0, o.totalBani - o.refundedBani);
  const eligible = o.status === 'DELIVERED' && paid && base > 0;
  const reason = eligible ? null
    : o.status === 'CANCELLED' ? 'Comandă anulată'
      : o.status !== 'DELIVERED' ? 'Comandă nefinalizată'
        : o.paymentStatus === 'REFUNDED' ? 'Rambursată integral'
          : 'Neplătită';
  const commission = eligible ? commissionFor(base, o.commissionRateBps) : 0;
  const period = monthKey(o.deliveredAt ?? o.placedAt);
  await tx.commissionRecord.upsert({
    where: { orderId },
    create: { tenantId: o.tenantId, orderId, baseAmountBani: eligible ? base : 0, rateBps: o.commissionRateBps, commissionBani: commission, eligible, reason, periodMonth: period },
    update: { baseAmountBani: eligible ? base : 0, rateBps: o.commissionRateBps, commissionBani: commission, eligible, reason, periodMonth: period },
  });
}

export function effectiveRateBps(tenant: { commissionBps: number; commissionFreeUntil: Date | null }, at = new Date()): number {
  if (tenant.commissionFreeUntil && tenant.commissionFreeUntil > at) return 0;
  return tenant.commissionBps;
}
