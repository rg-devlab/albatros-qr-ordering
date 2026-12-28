import type { CheckoutInput, OrderView, PaymentMethod } from '@albatros/shared';
import { ONLINE_PAYMENT_METHODS } from '@albatros/shared';
import { prisma, type Tx } from '../db.js';
import { badRequest, conflict, forbidden, notFound } from '../lib/errors.js';
import { audit, type Actor } from '../lib/audit.js';
import { emitToSession, emitToTenant } from '../realtime/io.js';
import { orderInclude, toOrderView } from './serialize.js';
import { priceCart } from './pricing.js';
import { orderingClosedReason, parseSettings } from './settings.js';
import { paymentProvider } from './payments/provider.js';
import { effectiveRateBps, upsertCommission } from './commission.js';

export const CUSTOMER_ACTOR = (sessionId: string): Actor => ({ id: null, name: `client:${sessionId.slice(-6)}`, tenantId: null });

export async function loadOrderView(id: string): Promise<OrderView> {
  const o = await prisma.order.findUnique({ where: { id }, include: orderInclude });
  if (!o) throw notFound('Comanda nu există.');
  return toOrderView(o);
}

/** Emits the current state of an order to staff and to the customer session. */
export async function broadcastOrder(orderId: string, type: 'order.created' | 'order.updated' = 'order.updated') {
  const o = await prisma.order.findUnique({ where: { id: orderId }, include: orderInclude });
  if (!o) return;
  const view = toOrderView(o);
  emitToTenant(o.tenantId, { type, order: view });
  emitToSession(o.sessionId, { type, order: view });
  return view;
}

async function nextOrderNumber(tx: Tx, tenantId: string): Promise<number> {
  const rows = await tx.$queryRaw<{ value: number }[]>`
    INSERT INTO "OrderCounter" ("tenantId", "value") VALUES (${tenantId}, 1)
    ON CONFLICT ("tenantId") DO UPDATE SET "value" = "OrderCounter"."value" + 1
    RETURNING "value"`;
  return rows[0]!.value;
}

/** Whether an order can go straight to CONFIRMED without staff intervention. */
function autoConfirm(method: PaymentMethod, paymentStatus: string, zone: { cashRequiresConfirmation: boolean }): boolean {
  if (ONLINE_PAYMENT_METHODS.includes(method)) return paymentStatus === 'PAID';
  if (method === 'CASH_ON_DELIVERY' || method === 'CARD_ON_DELIVERY') return !zone.cashRequiresConfirmation;
  return true; // PAY_LATER
}

export async function createOrder(sessionToken: string, input: CheckoutInput) {
  const session = await prisma.customerSession.findUnique({
    where: { token: sessionToken },
    include: { location: { include: { zone: true, tenant: true } } },
  });
  if (!session) throw forbidden('Sesiune invalidă. Scanați din nou codul QR.');
  const { location } = session;
  const { zone, tenant } = location;

  // Idempotency: the same session + key always returns the same order (protects against double taps / retries).
  const existing = await prisma.order.findUnique({
    where: { sessionId_idempotencyKey: { sessionId: session.id, idempotencyKey: input.idempotencyKey } },
    include: orderInclude,
  });
  if (existing) return { order: toOrderView(existing), created: false };

  const settings = parseSettings(tenant.settings);
  if (tenant.status !== 'ACTIVE') throw conflict('Restaurantul nu acceptă comenzi momentan.', 'TENANT_SUSPENDED');
  if (!location.active) throw conflict('Această locație nu este activă.', 'LOCATION_INACTIVE');
  if (!zone.orderingEnabled) throw conflict('Comenzile nu sunt disponibile în această zonă.', 'ZONE_CLOSED');
  const closed = orderingClosedReason(settings);
  if (closed) throw conflict(closed, 'ORDERING_CLOSED');
  if (!zone.paymentMethods.includes(input.paymentMethod)) throw badRequest('Metoda de plată nu este disponibilă aici.', 'PAYMENT_METHOD_NOT_ALLOWED');

  const quote = await priceCart(tenant.id, zone.id, input.items);
  if (quote.totalBani < settings.minOrderBani) throw badRequest('Comanda nu atinge valoarea minimă.', 'MIN_ORDER', { minOrderBani: settings.minOrderBani });

  const isOnline = ONLINE_PAYMENT_METHODS.includes(input.paymentMethod);
  const paymentStatus = isOnline ? 'PENDING' : 'UNPAID';
  const confirmNow = autoConfirm(input.paymentMethod, paymentStatus, zone);
  const now = new Date();

  // Default station for products without one: first active KITCHEN, else first active station.
  const stations = await prisma.station.findMany({ where: { tenantId: tenant.id, active: true }, orderBy: { sortOrder: 'asc' } });
  const fallback = stations.find((s) => s.kind === 'KITCHEN') ?? stations[0] ?? null;

  const orderId = await prisma.$transaction(async (tx) => {
    const number = await nextOrderNumber(tx, tenant.id);
    const order = await tx.order.create({
      data: {
        tenantId: tenant.id, number, zoneId: zone.id, zoneName: zone.name, zoneKind: zone.kind,
        locationId: location.id, locationType: location.type, locationLabel: location.label, sessionId: session.id,
        status: confirmNow ? 'CONFIRMED' : 'PLACED', confirmedAt: confirmNow ? now : null,
        paymentMethod: input.paymentMethod, paymentStatus, subtotalBani: quote.subtotalBani, totalBani: quote.totalBani,
        note: input.note?.trim() || null, priority: zone.kind === 'VIP' ? 1 : 0,
        commissionRateBps: effectiveRateBps(tenant, now), idempotencyKey: input.idempotencyKey, placedAt: now,
      },
    });

    // Routing: group items by preparation station → one PrepTask per station, same customer order.
    const byStation = new Map<string, { stationId: string; name: string; kind: string; items: typeof quote.items }>();
    for (const it of quote.items) {
      const st = it.stationId ? stations.find((s) => s.id === it.stationId) ?? fallback : fallback;
      if (!st) continue;
      const g = byStation.get(st.id) ?? { stationId: st.id, name: st.name, kind: st.kind, items: [] };
      g.items.push(it);
      byStation.set(st.id, g);
    }
    for (const g of byStation.values()) {
      const task = await tx.prepTask.create({
        data: { tenantId: tenant.id, orderId: order.id, stationId: g.stationId, stationName: g.name, stationKind: g.kind as never },
      });
      for (const it of g.items) {
        await tx.orderItem.create({
          data: {
            orderId: order.id, productId: it.productId, productName: it.productName, unitPriceBani: it.unitPriceBani, quantity: it.quantity,
            modifiersTotalBani: it.modifiersTotalBani, lineTotalBani: it.lineTotalBani, note: it.note, stationId: g.stationId, stationName: g.name,
            prepTaskId: task.id, modifiers: { create: it.modifiers },
          },
        });
      }
    }
    if (byStation.size === 0) {
      for (const it of quote.items) {
        await tx.orderItem.create({
          data: {
            orderId: order.id, productId: it.productId, productName: it.productName, unitPriceBani: it.unitPriceBani, quantity: it.quantity,
            modifiersTotalBani: it.modifiersTotalBani, lineTotalBani: it.lineTotalBani, note: it.note, modifiers: { create: it.modifiers },
          },
        });
      }
    }

    if (isOnline) {
      const intent = await paymentProvider.createIntent({ orderId: order.id, amountBani: quote.totalBani, method: input.paymentMethod, currency: tenant.currency });
      await tx.payment.create({
        data: { tenantId: tenant.id, orderId: order.id, provider: paymentProvider.name, method: input.paymentMethod, status: 'PENDING', amountBani: quote.totalBani, providerRef: intent.providerRef },
      });
    }
    await tx.customerSession.update({ where: { id: session.id }, data: { lastSeenAt: now } });
    await audit(tx, CUSTOMER_ACTOR(session.id), 'order.create', 'Order', order.id, { number, totalBani: quote.totalBani, paymentMethod: input.paymentMethod }, tenant.id);
    return order.id;
  });

  const view = (await broadcastOrder(orderId, 'order.created'))!;
  return { order: view, created: true };
}

/* ----------------------------- staff transitions ----------------------------- */

export interface StaffCtx { id: string; name: string; tenantId: string; role: string }
const actorOf = (u: StaffCtx): Actor => ({ id: u.id, name: u.name, tenantId: u.tenantId });

async function getTenantOrder(tx: Tx, tenantId: string, orderId: string) {
  const o = await tx.order.findFirst({ where: { id: orderId, tenantId }, include: { tasks: true, payments: { orderBy: { createdAt: 'desc' } } } });
  if (!o) throw notFound('Comanda nu există.');
  return o;
}

export async function acceptOrder(u: StaffCtx, orderId: string) {
  await prisma.$transaction(async (tx) => {
    const o = await getTenantOrder(tx, u.tenantId, orderId);
    if (o.status !== 'PLACED') throw conflict('Comanda nu mai poate fi confirmată.');
    if (o.paymentStatus === 'PENDING') throw conflict('Comanda așteaptă confirmarea plății online.');
    await tx.order.update({ where: { id: o.id }, data: { status: 'CONFIRMED', confirmedAt: new Date() } });
    await audit(tx, actorOf(u), 'order.accept', 'Order', o.id);
  });
  return broadcastOrder(orderId);
}

export async function cancelOrder(u: StaffCtx, orderId: string, reason: string, kind: 'reject' | 'cancel') {
  await prisma.$transaction(async (tx) => {
    const o = await getTenantOrder(tx, u.tenantId, orderId);
    if (o.status === 'DELIVERED' || o.status === 'CANCELLED') throw conflict('Comanda nu mai poate fi anulată.');
    if (kind === 'reject' && o.status !== 'PLACED') throw conflict('Doar comenzile noi pot fi respinse.');
    const now = new Date();
    // Online-paid orders are refunded in full automatically (simulated provider).
    let refundedBani = o.refundedBani;
    let paymentStatus = o.paymentStatus;
    const paid = o.payments.find((p) => p.status === 'PAID' || p.status === 'PARTIALLY_REFUNDED');
    if (paid) {
      const remaining = paid.amountBani - paid.refundedBani;
      if (remaining > 0) {
        const r = await paymentProvider.refund(paid.providerRef ?? paid.id, remaining);
        await tx.refund.create({ data: { tenantId: u.tenantId, paymentId: paid.id, orderId: o.id, amountBani: remaining, reason: `Anulare: ${reason}`, createdByUserId: u.id, providerRef: r.providerRef } });
        await tx.payment.update({ where: { id: paid.id }, data: { refundedBani: paid.amountBani, status: 'REFUNDED' } });
        refundedBani = o.totalBani;
        paymentStatus = 'REFUNDED';
      }
    } else if (o.paymentStatus === 'PENDING') {
      await tx.payment.updateMany({ where: { orderId: o.id, status: 'PENDING' }, data: { status: 'FAILED', failureReason: 'Comandă anulată' } });
      paymentStatus = 'UNPAID';
    }
    await tx.order.update({ where: { id: o.id }, data: { status: 'CANCELLED', cancelledAt: now, cancelReason: reason, refundedBani, paymentStatus } });
    await tx.prepTask.updateMany({ where: { orderId: o.id, status: { not: 'READY' } }, data: { status: 'CANCELLED' } });
    await tx.orderItem.updateMany({ where: { orderId: o.id, status: { not: 'READY' } }, data: { status: 'CANCELLED' } });
    await upsertCommission(tx, o.id);
    await audit(tx, actorOf(u), kind === 'reject' ? 'order.reject' : 'order.cancel', 'Order', o.id, { reason });
  });
  return broadcastOrder(orderId);
}

/** Customer-initiated cancellation: only while the order is still PLACED (not yet confirmed by staff). */
export async function customerCancelOrder(sessionToken: string, orderId: string) {
  const session = await prisma.customerSession.findUnique({ where: { token: sessionToken } });
  if (!session) throw forbidden();
  await prisma.$transaction(async (tx) => {
    const o = await tx.order.findFirst({ where: { id: orderId, sessionId: session.id } });
    if (!o) throw notFound();
    if (o.status !== 'PLACED' || o.paymentStatus === 'PAID') throw conflict('Comanda nu mai poate fi anulată din aplicație. Vă rugăm chemați ospătarul.');
    await tx.payment.updateMany({ where: { orderId: o.id, status: 'PENDING' }, data: { status: 'FAILED', failureReason: 'Anulată de client' } });
    await tx.order.update({ where: { id: o.id }, data: { status: 'CANCELLED', cancelledAt: new Date(), cancelReason: 'Anulată de client', paymentStatus: 'UNPAID' } });
    await tx.prepTask.updateMany({ where: { orderId: o.id }, data: { status: 'CANCELLED' } });
    await tx.orderItem.updateMany({ where: { orderId: o.id }, data: { status: 'CANCELLED' } });
    await upsertCommission(tx, o.id);
    await audit(tx, CUSTOMER_ACTOR(session.id), 'order.cancel', 'Order', o.id, {}, o.tenantId);
  });
  return broadcastOrder(orderId);
}

/** Recomputes order.status from its tasks (PREPARING when any started, READY when all ready). */
async function syncOrderFromTasks(tx: Tx, orderId: string) {
  const o = await tx.order.findUnique({ where: { id: orderId }, include: { tasks: true } });
  if (!o || !['CONFIRMED', 'PREPARING', 'READY'].includes(o.status)) return;
  const live = o.tasks.filter((t) => t.status !== 'CANCELLED');
  const now = new Date();
  if (live.length > 0 && live.every((t) => t.status === 'READY')) {
    if (o.status !== 'READY') await tx.order.update({ where: { id: orderId }, data: { status: 'READY', readyAt: now, preparingAt: o.preparingAt ?? now } });
  } else if (live.some((t) => t.status !== 'PENDING')) {
    if (o.status !== 'PREPARING') await tx.order.update({ where: { id: orderId }, data: { status: 'PREPARING', preparingAt: o.preparingAt ?? now, readyAt: null } });
  }
}

export async function startTask(u: StaffCtx, taskId: string) {
  const orderId = await prisma.$transaction(async (tx) => {
    const t = await tx.prepTask.findFirst({ where: { id: taskId, tenantId: u.tenantId }, include: { order: true } });
    if (!t) throw notFound();
    if (!['CONFIRMED', 'PREPARING', 'READY'].includes(t.order.status)) throw conflict('Comanda nu este confirmată.');
    if (t.status !== 'PENDING') throw conflict('Sarcina a fost deja începută.');
    await tx.prepTask.update({ where: { id: t.id }, data: { status: 'IN_PROGRESS', startedAt: new Date() } });
    await tx.orderItem.updateMany({ where: { prepTaskId: t.id, status: 'PENDING' }, data: { status: 'IN_PROGRESS' } });
    await syncOrderFromTasks(tx, t.orderId);
    await audit(tx, actorOf(u), 'task.start', 'PrepTask', t.id, { station: t.stationName });
    return t.orderId;
  });
  return broadcastOrder(orderId);
}

export async function markItemReady(u: StaffCtx, itemId: string) {
  const orderId = await prisma.$transaction(async (tx) => {
    const it = await tx.orderItem.findFirst({ where: { id: itemId, order: { tenantId: u.tenantId } }, include: { prepTask: true } });
    if (!it) throw notFound();
    if (it.status === 'READY') return it.orderId;
    await tx.orderItem.update({ where: { id: it.id }, data: { status: 'READY', readyAt: new Date() } });
    if (it.prepTaskId) {
      const siblings = await tx.orderItem.findMany({ where: { prepTaskId: it.prepTaskId } });
      const allReady = siblings.every((s) => s.id === it.id || s.status === 'READY' || s.status === 'CANCELLED');
      await tx.prepTask.update({
        where: { id: it.prepTaskId },
        data: allReady ? { status: 'READY', readyAt: new Date(), startedAt: it.prepTask?.startedAt ?? new Date() } : { status: 'IN_PROGRESS', startedAt: it.prepTask?.startedAt ?? new Date() },
      });
    }
    await syncOrderFromTasks(tx, it.orderId);
    return it.orderId;
  });
  return broadcastOrder(orderId);
}

export async function completeTask(u: StaffCtx, taskId: string) {
  const orderId = await prisma.$transaction(async (tx) => {
    const t = await tx.prepTask.findFirst({ where: { id: taskId, tenantId: u.tenantId }, include: { order: true } });
    if (!t) throw notFound();
    if (!['CONFIRMED', 'PREPARING', 'READY'].includes(t.order.status)) throw conflict('Comanda nu este confirmată.');
    const now = new Date();
    await tx.prepTask.update({ where: { id: t.id }, data: { status: 'READY', readyAt: now, startedAt: t.startedAt ?? now } });
    await tx.orderItem.updateMany({ where: { prepTaskId: t.id, status: { not: 'CANCELLED' } }, data: { status: 'READY', readyAt: now } });
    await syncOrderFromTasks(tx, t.orderId);
    await audit(tx, actorOf(u), 'task.ready', 'PrepTask', t.id, { station: t.stationName });
    return t.orderId;
  });
  return broadcastOrder(orderId);
}

export async function markReady(u: StaffCtx, orderId: string) {
  await prisma.$transaction(async (tx) => {
    const o = await getTenantOrder(tx, u.tenantId, orderId);
    if (!['CONFIRMED', 'PREPARING'].includes(o.status)) throw conflict('Comanda nu poate fi marcată gata.');
    const now = new Date();
    await tx.prepTask.updateMany({ where: { orderId: o.id, status: { in: ['PENDING', 'IN_PROGRESS'] } }, data: { status: 'READY', readyAt: now } });
    await tx.orderItem.updateMany({ where: { orderId: o.id, status: { in: ['PENDING', 'IN_PROGRESS'] } }, data: { status: 'READY', readyAt: now } });
    await tx.order.update({ where: { id: o.id }, data: { status: 'READY', readyAt: now, preparingAt: o.preparingAt ?? now } });
    await audit(tx, actorOf(u), 'order.ready', 'Order', o.id);
  });
  return broadcastOrder(orderId);
}

export async function assignRunner(u: StaffCtx, orderId: string, userId: string | null) {
  await prisma.$transaction(async (tx) => {
    const o = await getTenantOrder(tx, u.tenantId, orderId);
    if (userId) {
      const runner = await tx.user.findFirst({ where: { id: userId, tenantId: u.tenantId, active: true } });
      if (!runner) throw badRequest('Angajatul nu există.');
    }
    await tx.order.update({ where: { id: o.id }, data: { assignedRunnerId: userId } });
    await audit(tx, actorOf(u), 'order.assign', 'Order', o.id, { userId });
  });
  return broadcastOrder(orderId);
}

export async function startDelivery(u: StaffCtx, orderId: string) {
  await prisma.$transaction(async (tx) => {
    const o = await getTenantOrder(tx, u.tenantId, orderId);
    if (o.status !== 'READY') throw conflict('Comanda nu este gata de livrare.');
    await tx.order.update({ where: { id: o.id }, data: { status: 'DELIVERING', deliveringAt: new Date(), assignedRunnerId: o.assignedRunnerId ?? u.id } });
    await audit(tx, actorOf(u), 'order.delivering', 'Order', o.id);
  });
  return broadcastOrder(orderId);
}

export async function markDelivered(u: StaffCtx, orderId: string) {
  await prisma.$transaction(async (tx) => {
    const o = await getTenantOrder(tx, u.tenantId, orderId);
    if (!['READY', 'DELIVERING'].includes(o.status)) throw conflict('Comanda nu este gata de livrare.');
    const now = new Date();
    await tx.order.update({ where: { id: o.id }, data: { status: 'DELIVERED', deliveredAt: now, deliveringAt: o.deliveringAt ?? now, assignedRunnerId: o.assignedRunnerId ?? u.id } });
    await upsertCommission(tx, o.id);
    await audit(tx, actorOf(u), 'order.delivered', 'Order', o.id);
  });
  return broadcastOrder(orderId);
}

export async function fiscalizeOrder(u: StaffCtx, orderId: string, receiptRef: string | undefined) {
  await prisma.$transaction(async (tx) => {
    const o = await getTenantOrder(tx, u.tenantId, orderId);
    if (o.status === 'CANCELLED') throw conflict('Comanda este anulată.');
    if (o.fiscalStatus !== 'NONE') throw conflict('Comanda este deja marcată ca fiscalizată.');
    await tx.fiscalRecord.create({ data: { tenantId: u.tenantId, orderId: o.id, receiptRef: receiptRef?.trim() || null, confirmedByUserId: u.id, confirmedByName: u.name } });
    await tx.order.update({ where: { id: o.id }, data: { fiscalStatus: 'MANUAL' } });
    await audit(tx, actorOf(u), 'order.fiscalize', 'Order', o.id, { receiptRef: receiptRef ?? null });
  });
  return broadcastOrder(orderId);
}
