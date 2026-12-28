import type { Prisma } from '@prisma/client';
import { locationDisplay, type OrderView, type ServiceRequestView, type LocationType, type ZoneKind } from '@albatros/shared';

export const orderInclude = {
  items: { include: { modifiers: true }, orderBy: { id: 'asc' } },
  tasks: { include: { items: { select: { id: true } } }, orderBy: { createdAt: 'asc' } },
  payments: { orderBy: { createdAt: 'desc' }, take: 1 },
  fiscalRecord: true,
  assignedRunner: { select: { id: true, name: true } },
} satisfies Prisma.OrderInclude;

export type OrderWithRelations = Prisma.OrderGetPayload<{ include: typeof orderInclude }>;

const iso = (d: Date | null | undefined) => (d ? d.toISOString() : null);

export function toOrderView(o: OrderWithRelations): OrderView {
  const payment = o.payments[0] ?? null;
  return {
    id: o.id,
    number: o.number,
    tenantId: o.tenantId,
    status: o.status,
    paymentMethod: o.paymentMethod,
    paymentStatus: o.paymentStatus,
    fiscalStatus: o.fiscalStatus,
    fiscalReceiptRef: o.fiscalRecord?.receiptRef ?? null,
    fiscalConfirmedBy: o.fiscalRecord?.confirmedByName ?? null,
    fiscalConfirmedAt: iso(o.fiscalRecord?.confirmedAt),
    zone: { id: o.zoneId, name: o.zoneName, kind: o.zoneKind as ZoneKind },
    location: {
      id: o.locationId, type: o.locationType as LocationType, label: o.locationLabel,
      display: locationDisplay(o.zoneKind as ZoneKind, o.locationType as LocationType, o.locationLabel),
    },
    subtotalBani: o.subtotalBani,
    totalBani: o.totalBani,
    refundedBani: o.refundedBani,
    note: o.note,
    priority: o.priority,
    isSeed: o.isSeed,
    commissionRateBps: o.commissionRateBps,
    cancelReason: o.cancelReason,
    assignedRunner: o.assignedRunner ? { id: o.assignedRunner.id, name: o.assignedRunner.name } : null,
    placedAt: o.placedAt.toISOString(),
    confirmedAt: iso(o.confirmedAt),
    preparingAt: iso(o.preparingAt),
    readyAt: iso(o.readyAt),
    deliveringAt: iso(o.deliveringAt),
    deliveredAt: iso(o.deliveredAt),
    cancelledAt: iso(o.cancelledAt),
    items: o.items.map((it) => ({
      id: it.id, productId: it.productId, productName: it.productName, unitPriceBani: it.unitPriceBani, quantity: it.quantity,
      modifiersTotalBani: it.modifiersTotalBani, lineTotalBani: it.lineTotalBani, note: it.note, stationName: it.stationName,
      status: it.status, modifiers: it.modifiers.map((m) => ({ groupName: m.groupName, optionName: m.optionName, priceBani: m.priceBani })),
    })),
    tasks: o.tasks.map((t) => ({
      id: t.id, stationId: t.stationId, stationName: t.stationName, stationKind: t.stationKind, status: t.status,
      startedAt: iso(t.startedAt), readyAt: iso(t.readyAt), itemIds: t.items.map((i) => i.id),
    })),
    payment: payment
      ? { id: payment.id, status: payment.status, amountBani: payment.amountBani, refundedBani: payment.refundedBani, providerRef: payment.providerRef, failureReason: payment.failureReason }
      : null,
  };
}

export const serviceRequestInclude = {
  location: { include: { zone: true } },
} satisfies Prisma.ServiceRequestInclude;
export type ServiceRequestWithRelations = Prisma.ServiceRequestGetPayload<{ include: typeof serviceRequestInclude }>;

export function toServiceRequestView(r: ServiceRequestWithRelations): ServiceRequestView {
  const z = r.location.zone;
  return {
    id: r.id, type: r.type, status: r.status, note: r.note, createdAt: r.createdAt.toISOString(),
    location: { id: r.location.id, label: r.location.label, type: r.location.type, display: locationDisplay(z.kind, r.location.type, r.location.label) },
    zone: { id: z.id, name: z.name, kind: z.kind },
  };
}
