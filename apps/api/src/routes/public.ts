import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { checkoutSchema, quoteSchema, serviceRequestSchema, simulatePaymentSchema, PAYMENT_METHODS } from '@albatros/shared';
import { prisma } from '../db.js';
import { forbidden, notFound } from '../lib/errors.js';
import { sessionToken } from '../lib/ids.js';
import { parse } from '../lib/validate.js';
import { buildMenu, resolveLocation } from '../services/menu.js';
import { priceCart } from '../services/pricing.js';
import { createOrder, customerCancelOrder, loadOrderView } from '../services/orders.js';
import { retryPayment, simulatePayment } from '../services/payments.js';
import { createServiceRequest } from '../services/serviceRequests.js';
import { orderInclude, toOrderView, serviceRequestInclude, toServiceRequestView } from '../services/serialize.js';

function getSessionToken(req: FastifyRequest): string {
  const t = req.headers['x-session-token'];
  if (typeof t !== 'string' || t.length < 20) throw forbidden('Sesiune lipsă. Scanați din nou codul QR.');
  return t;
}

async function requireSession(req: FastifyRequest) {
  const token = getSessionToken(req);
  const s = await prisma.customerSession.findUnique({ where: { token }, include: { location: { include: { zone: true } } } });
  if (!s) throw forbidden('Sesiune invalidă. Scanați din nou codul QR.');
  return { token, session: s };
}

export async function publicRoutes(app: FastifyInstance) {
  /**
   * QR entry point. Resolves the location token and creates (or reuses) an anonymous customer session.
   * The session token is bound to this location; the client sends it back in X-Session-Token.
   */
  app.post('/api/public/:slug/locations/:token/session', { config: { rateLimit: { max: 30, timeWindow: '1 minute' } } }, async (req) => {
    const { slug, token } = req.params as { slug: string; token: string };
    const body = z.object({ existingSessionToken: z.string().optional() }).parse(req.body ?? {});
    const location = await resolveLocation(slug, token);
    let session = body.existingSessionToken
      ? await prisma.customerSession.findFirst({ where: { token: body.existingSessionToken, locationId: location.id } })
      : null;
    if (!session) {
      session = await prisma.customerSession.create({ data: { tenantId: location.tenantId, locationId: location.id, token: sessionToken() } });
    } else {
      await prisma.customerSession.update({ where: { id: session.id }, data: { lastSeenAt: new Date() } });
    }
    return buildMenu(location.id, session.token);
  });

  app.get('/api/public/menu', async (req) => {
    const { session, token } = await requireSession(req);
    return buildMenu(session.locationId, token);
  });

  app.post('/api/public/quote', async (req) => {
    const { session } = await requireSession(req);
    const input = parse(quoteSchema, req.body);
    const q = await priceCart(session.tenantId, session.location.zoneId, input.items);
    return { subtotalBani: q.subtotalBani, totalBani: q.totalBani, items: q.items.map((i) => ({ productId: i.productId, lineTotalBani: i.lineTotalBani, unitPriceBani: i.unitPriceBani, modifiersTotalBani: i.modifiersTotalBani })) };
  });

  app.post('/api/public/checkout', { config: { rateLimit: { max: 12, timeWindow: '1 minute' } } }, async (req, reply) => {
    const token = getSessionToken(req);
    const input = parse(checkoutSchema, req.body);
    const result = await createOrder(token, input);
    reply.code(result.created ? 201 : 200);
    return result;
  });

  app.get('/api/public/orders', async (req) => {
    const { session } = await requireSession(req);
    const orders = await prisma.order.findMany({ where: { sessionId: session.id }, include: orderInclude, orderBy: { placedAt: 'desc' }, take: 20 });
    return { orders: orders.map(toOrderView) };
  });

  app.get('/api/public/orders/:id', async (req) => {
    const { session } = await requireSession(req);
    const { id } = req.params as { id: string };
    const o = await prisma.order.findFirst({ where: { id, sessionId: session.id } });
    if (!o) throw notFound('Comanda nu există.');
    return { order: await loadOrderView(id) };
  });

  app.post('/api/public/orders/:id/cancel', async (req) => {
    const token = getSessionToken(req);
    const { id } = req.params as { id: string };
    return { order: await customerCancelOrder(token, id) };
  });

  app.post('/api/public/orders/:id/retry-payment', { config: { rateLimit: { max: 12, timeWindow: '1 minute' } } }, async (req) => {
    const token = getSessionToken(req);
    const { id } = req.params as { id: string };
    const body = parse(z.object({ paymentMethod: z.enum(PAYMENT_METHODS) }), req.body);
    return { order: await retryPayment(token, id, body.paymentMethod) };
  });

  /** Demo stand-in for the PSP webhook: the customer picks the simulated outcome. */
  app.post('/api/public/payments/:id/simulate', { config: { rateLimit: { max: 20, timeWindow: '1 minute' } } }, async (req) => {
    const token = getSessionToken(req);
    const { id } = req.params as { id: string };
    const body = parse(simulatePaymentSchema, req.body);
    return { order: await simulatePayment(token, id, body.outcome) };
  });

  app.post('/api/public/service-requests', { config: { rateLimit: { max: 6, timeWindow: '1 minute' } } }, async (req, reply) => {
    const token = getSessionToken(req);
    const body = parse(serviceRequestSchema, req.body);
    reply.code(201);
    return { request: await createServiceRequest(token, body.type, body.note) };
  });

  app.get('/api/public/service-requests', async (req) => {
    const { session } = await requireSession(req);
    const rows = await prisma.serviceRequest.findMany({ where: { sessionId: session.id }, include: serviceRequestInclude, orderBy: { createdAt: 'desc' }, take: 10 });
    return { requests: rows.map(toServiceRequestView) };
  });
}
