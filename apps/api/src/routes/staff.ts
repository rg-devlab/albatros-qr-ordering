import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { assignRunnerSchema, cancelOrderSchema, fiscalizeSchema, refundSchema, rejectOrderSchema } from '@albatros/shared';
import { prisma } from '../db.js';
import { ROLES, requireTenantUser } from '../lib/auth.js';
import { parse } from '../lib/validate.js';
import { notFound } from '../lib/errors.js';
import { orderInclude, toOrderView, serviceRequestInclude, toServiceRequestView } from '../services/serialize.js';
import * as orders from '../services/orders.js';
import * as payments from '../services/payments.js';
import { updateServiceRequest } from '../services/serviceRequests.js';
import { startOfLocalDay } from '../lib/time.js';

export async function staffRoutes(app: FastifyInstance) {
  app.addHook('preHandler', async (req) => { requireTenantUser(req, ROLES.STAFF); });

  const ctx = (req: Parameters<typeof requireTenantUser>[0]): orders.StaffCtx => {
    const u = requireTenantUser(req);
    return { id: u.id, name: u.name, tenantId: u.tenantId, role: u.role };
  };

  /** Active board: everything not finished today + finished in the last 2 hours. */
  app.get('/api/staff/orders', async (req) => {
    const u = requireTenantUser(req);
    const q = z.object({ scope: z.enum(['active', 'today', 'all']).default('active') }).parse(req.query ?? {});
    const since = new Date(Date.now() - 2 * 3600 * 1000);
    const where: Prisma.OrderWhereInput = q.scope === 'active'
      ? { tenantId: u.tenantId, OR: [{ status: { in: ['PLACED', 'CONFIRMED', 'PREPARING', 'READY', 'DELIVERING'] } }, { status: { in: ['DELIVERED', 'CANCELLED'] }, updatedAt: { gte: since } }] }
      : q.scope === 'today'
        ? { tenantId: u.tenantId, placedAt: { gte: startOfLocalDay(new Date()) } }
        : { tenantId: u.tenantId };
    const rows = await prisma.order.findMany({ where, include: orderInclude, orderBy: [{ priority: 'desc' }, { placedAt: 'asc' }], take: 300 });
    return { orders: rows.map(toOrderView) };
  });

  app.get('/api/staff/orders/:id', async (req) => {
    const u = requireTenantUser(req);
    const { id } = req.params as { id: string };
    const o = await prisma.order.findFirst({ where: { id, tenantId: u.tenantId }, include: orderInclude });
    if (!o) throw notFound();
    const refunds = await prisma.refund.findMany({ where: { orderId: id }, orderBy: { createdAt: 'desc' } });
    const audits = await prisma.auditLog.findMany({ where: { entityId: id, tenantId: u.tenantId }, orderBy: { createdAt: 'asc' } });
    return { order: toOrderView(o), refunds, audit: audits };
  });

  app.get('/api/staff/stations', async (req) => {
    const u = requireTenantUser(req);
    return { stations: await prisma.station.findMany({ where: { tenantId: u.tenantId, active: true }, orderBy: { sortOrder: 'asc' } }) };
  });

  app.get('/api/staff/runners', async (req) => {
    const u = requireTenantUser(req);
    return { runners: await prisma.user.findMany({ where: { tenantId: u.tenantId, active: true, role: { in: ['RUNNER', 'WAITER', 'MANAGER'] } }, select: { id: true, name: true, role: true } }) };
  });

  app.post('/api/staff/orders/:id/accept', async (req) => ({ order: await orders.acceptOrder(ctx(req), (req.params as { id: string }).id) }));
  app.post('/api/staff/orders/:id/reject', async (req) => {
    requireTenantUser(req, ROLES.CAN_CANCEL);
    const body = parse(rejectOrderSchema, req.body);
    return { order: await orders.cancelOrder(ctx(req), (req.params as { id: string }).id, body.reason, 'reject') };
  });
  app.post('/api/staff/orders/:id/cancel', async (req) => {
    requireTenantUser(req, ROLES.CAN_CANCEL);
    const body = parse(cancelOrderSchema, req.body);
    return { order: await orders.cancelOrder(ctx(req), (req.params as { id: string }).id, body.reason, 'cancel') };
  });
  app.post('/api/staff/orders/:id/ready', async (req) => ({ order: await orders.markReady(ctx(req), (req.params as { id: string }).id) }));
  app.post('/api/staff/orders/:id/assign', async (req) => {
    requireTenantUser(req, ROLES.CAN_DELIVER);
    const body = parse(assignRunnerSchema, req.body);
    return { order: await orders.assignRunner(ctx(req), (req.params as { id: string }).id, body.userId) };
  });
  app.post('/api/staff/orders/:id/deliver', async (req) => {
    requireTenantUser(req, ROLES.CAN_DELIVER);
    return { order: await orders.startDelivery(ctx(req), (req.params as { id: string }).id) };
  });
  app.post('/api/staff/orders/:id/delivered', async (req) => {
    requireTenantUser(req, ROLES.CAN_DELIVER);
    return { order: await orders.markDelivered(ctx(req), (req.params as { id: string }).id) };
  });
  app.post('/api/staff/orders/:id/collect', async (req) => {
    requireTenantUser(req, ROLES.CAN_COLLECT_CASH);
    const body = parse(z.object({ method: z.enum(['CASH_ON_DELIVERY', 'CARD_ON_DELIVERY']).default('CASH_ON_DELIVERY') }), req.body ?? {});
    return { order: await payments.confirmCollected(ctx(req), (req.params as { id: string }).id, body.method) };
  });
  app.post('/api/staff/orders/:id/refund', async (req) => {
    requireTenantUser(req, ROLES.CAN_REFUND);
    const body = parse(refundSchema, req.body);
    return { order: await payments.refundOrder(ctx(req), (req.params as { id: string }).id, body.amountBani, body.reason) };
  });
  app.post('/api/staff/orders/:id/fiscalize', async (req) => {
    requireTenantUser(req, ROLES.CAN_FISCALIZE);
    const body = parse(fiscalizeSchema, req.body ?? {});
    return { order: await orders.fiscalizeOrder(ctx(req), (req.params as { id: string }).id, body.receiptRef) };
  });

  app.post('/api/staff/tasks/:id/start', async (req) => ({ order: await orders.startTask(ctx(req), (req.params as { id: string }).id) }));
  app.post('/api/staff/tasks/:id/ready', async (req) => ({ order: await orders.completeTask(ctx(req), (req.params as { id: string }).id) }));
  app.post('/api/staff/items/:id/ready', async (req) => ({ order: await orders.markItemReady(ctx(req), (req.params as { id: string }).id) }));

  app.get('/api/staff/service-requests', async (req) => {
    const u = requireTenantUser(req);
    const rows = await prisma.serviceRequest.findMany({
      where: { tenantId: u.tenantId, OR: [{ status: { not: 'RESOLVED' } }, { resolvedAt: { gte: new Date(Date.now() - 3600 * 1000) } }] },
      include: serviceRequestInclude, orderBy: { createdAt: 'asc' },
    });
    return { requests: rows.map(toServiceRequestView) };
  });
  app.post('/api/staff/service-requests/:id/ack', async (req) => ({ request: await updateServiceRequest(ctx(req), (req.params as { id: string }).id, 'ACKNOWLEDGED') }));
  app.post('/api/staff/service-requests/:id/resolve', async (req) => ({ request: await updateServiceRequest(ctx(req), (req.params as { id: string }).id, 'RESOLVED') }));
}
