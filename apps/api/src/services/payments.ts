import type { PaymentMethod } from '@albatros/shared';
import { ONLINE_PAYMENT_METHODS } from '@albatros/shared';
import { prisma } from '../db.js';
import { badRequest, conflict, forbidden, notFound } from '../lib/errors.js';
import { audit } from '../lib/audit.js';
import { paymentProvider } from './payments/provider.js';
import { upsertCommission } from './commission.js';
import { broadcastOrder, CUSTOMER_ACTOR, type StaffCtx } from './orders.js';

/** Demo-only: the customer decides the outcome of the simulated online payment (replaces the PSP webhook). */
export async function simulatePayment(sessionToken: string, paymentId: string, outcome: 'SUCCESS' | 'FAIL') {
  const session = await prisma.customerSession.findUnique({ where: { token: sessionToken } });
  if (!session) throw forbidden();
  const orderId = await prisma.$transaction(async (tx) => {
    const p = await tx.payment.findFirst({ where: { id: paymentId, order: { sessionId: session.id } }, include: { order: { include: { zone: true } } } });
    if (!p) throw notFound('Plata nu există.');
    if (p.status !== 'PENDING') throw conflict('Plata a fost deja procesată.');
    if (p.order.status === 'CANCELLED') throw conflict('Comanda este anulată.');
    const result = await paymentProvider.confirm(p.providerRef ?? p.id, outcome);
    await tx.payment.update({ where: { id: p.id }, data: { status: result.status, failureReason: result.failureReason ?? null } });
    if (result.status === 'PAID') {
      const now = new Date();
      await tx.order.update({
        where: { id: p.orderId },
        data: { paymentStatus: 'PAID', ...(p.order.status === 'PLACED' ? { status: 'CONFIRMED', confirmedAt: now } : {}) },
      });
      if (p.order.status === 'DELIVERED') await upsertCommission(tx, p.orderId);
    } else {
      await tx.order.update({ where: { id: p.orderId }, data: { paymentStatus: 'FAILED' } });
    }
    await audit(tx, CUSTOMER_ACTOR(session.id), `payment.${result.status.toLowerCase()}`, 'Payment', p.id, { amountBani: p.amountBani, simulated: true }, p.tenantId);
    return p.orderId;
  });
  return broadcastOrder(orderId);
}

/** After a failed online payment the customer can retry online or switch to another allowed method. */
export async function retryPayment(sessionToken: string, orderId: string, method: PaymentMethod) {
  const session = await prisma.customerSession.findUnique({ where: { token: sessionToken } });
  if (!session) throw forbidden();
  await prisma.$transaction(async (tx) => {
    const o = await tx.order.findFirst({ where: { id: orderId, sessionId: session.id }, include: { zone: true, tenant: true } });
    if (!o) throw notFound();
    if (o.status === 'CANCELLED') throw conflict('Comanda este anulată.');
    if (!['UNPAID', 'FAILED'].includes(o.paymentStatus) || o.status !== 'PLACED') throw conflict('Plata nu poate fi reluată.');
    if (!o.zone.paymentMethods.includes(method)) throw badRequest('Metoda de plată nu este disponibilă.');
    if (ONLINE_PAYMENT_METHODS.includes(method)) {
      const intent = await paymentProvider.createIntent({ orderId: o.id, amountBani: o.totalBani, method, currency: o.tenant.currency });
      await tx.payment.create({ data: { tenantId: o.tenantId, orderId: o.id, provider: paymentProvider.name, method, status: 'PENDING', amountBani: o.totalBani, providerRef: intent.providerRef } });
      await tx.order.update({ where: { id: o.id }, data: { paymentMethod: method, paymentStatus: 'PENDING' } });
    } else {
      const confirm = method === 'PAY_LATER' || !o.zone.cashRequiresConfirmation;
      await tx.order.update({ where: { id: o.id }, data: { paymentMethod: method, paymentStatus: 'UNPAID', ...(confirm ? { status: 'CONFIRMED', confirmedAt: new Date() } : {}) } });
    }
    await audit(tx, CUSTOMER_ACTOR(session.id), 'payment.retry', 'Order', o.id, { method }, o.tenantId);
  });
  return broadcastOrder(orderId);
}

/** Staff confirms that cash / POS-card money was collected for an order. */
export async function confirmCollected(u: StaffCtx, orderId: string, method: 'CASH_ON_DELIVERY' | 'CARD_ON_DELIVERY') {
  await prisma.$transaction(async (tx) => {
    const o = await tx.order.findFirst({ where: { id: orderId, tenantId: u.tenantId } });
    if (!o) throw notFound();
    if (o.status === 'CANCELLED') throw conflict('Comanda este anulată.');
    if (o.paymentStatus === 'PAID') throw conflict('Comanda este deja plătită.');
    if (ONLINE_PAYMENT_METHODS.includes(o.paymentMethod) && o.paymentStatus === 'PENDING') throw conflict('Comanda are o plată online în curs.');
    await tx.payment.updateMany({ where: { orderId: o.id, status: 'PENDING' }, data: { status: 'FAILED', failureReason: 'Înlocuită de încasare la fața locului' } });
    await tx.payment.create({
      data: { tenantId: u.tenantId, orderId: o.id, provider: method === 'CASH_ON_DELIVERY' ? 'cash' : 'pos-terminal', method, status: 'PAID', amountBani: o.totalBani, confirmedByUserId: u.id },
    });
    await tx.order.update({ where: { id: o.id }, data: { paymentStatus: 'PAID', paymentMethod: method, ...(o.status === 'PLACED' ? { status: 'CONFIRMED', confirmedAt: new Date() } : {}) } });
    await upsertCommission(tx, o.id);
    await audit(tx, { id: u.id, name: u.name, tenantId: u.tenantId }, 'payment.collected', 'Order', o.id, { method, amountBani: o.totalBani });
  });
  return broadcastOrder(orderId);
}

export async function refundOrder(u: StaffCtx, orderId: string, amountBani: number, reason: string) {
  await prisma.$transaction(async (tx) => {
    const o = await tx.order.findFirst({ where: { id: orderId, tenantId: u.tenantId }, include: { payments: { where: { status: { in: ['PAID', 'PARTIALLY_REFUNDED'] } } } } });
    if (!o) throw notFound();
    const p = o.payments[0];
    if (!p) throw conflict('Comanda nu are o plată încasată.');
    const remaining = p.amountBani - p.refundedBani;
    if (amountBani > remaining) throw badRequest(`Suma maximă rambursabilă este ${remaining} bani.`, 'REFUND_TOO_LARGE', { remaining });
    const r = await paymentProvider.refund(p.providerRef ?? p.id, amountBani);
    await tx.refund.create({ data: { tenantId: u.tenantId, paymentId: p.id, orderId: o.id, amountBani, reason, createdByUserId: u.id, providerRef: r.providerRef } });
    const newRefunded = p.refundedBani + amountBani;
    const full = newRefunded >= p.amountBani;
    await tx.payment.update({ where: { id: p.id }, data: { refundedBani: newRefunded, status: full ? 'REFUNDED' : 'PARTIALLY_REFUNDED' } });
    await tx.order.update({ where: { id: o.id }, data: { refundedBani: o.refundedBani + amountBani, paymentStatus: full ? 'REFUNDED' : 'PARTIALLY_REFUNDED' } });
    await upsertCommission(tx, o.id);
    await audit(tx, { id: u.id, name: u.name, tenantId: u.tenantId }, 'payment.refund', 'Order', o.id, { amountBani, reason, full });
  });
  return broadcastOrder(orderId);
}
