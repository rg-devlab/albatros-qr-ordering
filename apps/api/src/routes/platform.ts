import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { tenantUpsertSchema, formatRON } from '@albatros/shared';
import { prisma } from '../db.js';
import { ROLES, hashPassword, requireRole } from '../lib/auth.js';
import { conflict, notFound } from '../lib/errors.js';
import { parse } from '../lib/validate.js';
import { audit } from '../lib/audit.js';
import { commissionRows, platformOverview } from '../services/stats.js';
import { resetDemoData } from '../services/demo.js';

export async function platformRoutes(app: FastifyInstance) {
  app.addHook('preHandler', async (req) => { requireRole(req, ROLES.PLATFORM); });
  const actor = (req: Parameters<typeof requireRole>[0]) => { const u = requireRole(req, ROLES.PLATFORM); return { id: u.id, name: u.name, tenantId: null }; };

  app.get('/api/platform/overview', async () => platformOverview());

  app.post('/api/platform/tenants', async (req, reply) => {
    const input = parse(tenantUpsertSchema, req.body);
    const body = parse(z.object({ ownerEmail: z.string().email(), ownerName: z.string().min(2), ownerPassword: z.string().min(8) }), req.body);
    if (await prisma.tenant.findUnique({ where: { slug: input.slug } })) throw conflict('Slug deja folosit.');
    if (await prisma.user.findUnique({ where: { email: body.ownerEmail.toLowerCase() } })) throw conflict('Email deja folosit.');
    const t = await prisma.$transaction(async (tx) => {
      const tenant = await tx.tenant.create({ data: { ...input, commissionFreeUntil: input.commissionFreeUntil ? new Date(input.commissionFreeUntil) : null } });
      await tx.user.create({ data: { tenantId: tenant.id, email: body.ownerEmail.toLowerCase(), name: body.ownerName, role: 'OWNER', passwordHash: await hashPassword(body.ownerPassword) } });
      await tx.station.createMany({ data: [{ tenantId: tenant.id, name: 'Bar', kind: 'BAR', sortOrder: 0 }, { tenantId: tenant.id, name: 'Bucătărie', kind: 'KITCHEN', sortOrder: 1 }] });
      await tx.zone.createMany({ data: [
        { tenantId: tenant.id, name: 'Restaurant', kind: 'RESTAURANT', sortOrder: 0, paymentMethods: ['APPLE_PAY', 'GOOGLE_PAY', 'CARD_ONLINE', 'CASH_ON_DELIVERY', 'CARD_ON_DELIVERY', 'PAY_LATER'], estimatedPrepMinutes: 20 },
      ] });
      await audit(tx, actor(req), 'tenant.create', 'Tenant', tenant.id, { slug: tenant.slug }, null);
      return tenant;
    });
    reply.code(201); return { tenant: t };
  });

  app.put('/api/platform/tenants/:id', async (req) => {
    const { id } = req.params as { id: string };
    const input = parse(tenantUpsertSchema.partial(), req.body);
    const t = await prisma.tenant.findUnique({ where: { id } });
    if (!t) throw notFound();
    const updated = await prisma.tenant.update({ where: { id }, data: { ...input, commissionFreeUntil: input.commissionFreeUntil === undefined ? undefined : input.commissionFreeUntil ? new Date(input.commissionFreeUntil) : null } });
    await audit(prisma, actor(req), 'tenant.update', 'Tenant', id, input, null);
    return { tenant: updated };
  });

  app.get('/api/platform/tenants/:id/commissions', async (req) => {
    const { id } = req.params as { id: string };
    const q = z.object({ month: z.string().regex(/^\d{4}-\d{2}$/) }).parse(req.query);
    const rows = await commissionRows(id, q.month);
    const eligible = rows.filter((r) => r.eligible);
    return {
      month: q.month, rows,
      summary: {
        eligibleOrders: eligible.length, gmvBani: eligible.reduce((s, r) => s + r.baseAmountBani, 0), commissionBani: eligible.reduce((s, r) => s + r.commissionBani, 0),
        excluded: rows.length - eligible.length, refundedBani: rows.reduce((s, r) => s + r.refundedBani, 0),
      },
    };
  });

  app.get('/api/platform/tenants/:id/commissions.csv', async (req, reply) => {
    const { id } = req.params as { id: string };
    const q = z.object({ month: z.string().regex(/^\d{4}-\d{2}$/) }).parse(req.query);
    const t = await prisma.tenant.findUnique({ where: { id } });
    if (!t) throw notFound();
    const rows = await commissionRows(id, q.month);
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const header = ['Comanda', 'Plasata', 'Livrata', 'Zona', 'Locatie', 'Status', 'Plata', 'Metoda', 'Total (RON)', 'Rambursat (RON)', 'Baza comision (RON)', 'Rata (%)', 'Comision (RON)', 'Eligibila', 'Motiv', 'Date demo'];
    const lines = rows.map((r) => [
      r.number, r.placedAt, r.deliveredAt ?? '', r.zone, r.location, r.status, r.paymentStatus, r.paymentMethod,
      formatRON(r.totalBani, { withCurrency: false }), formatRON(r.refundedBani, { withCurrency: false }), formatRON(r.baseAmountBani, { withCurrency: false }),
      (r.rateBps / 100).toFixed(2).replace('.', ','), formatRON(r.commissionBani, { withCurrency: false }), r.eligible ? 'DA' : 'NU', r.reason ?? '', r.isSeed ? 'DA' : 'NU',
    ].map(esc).join(';'));
    const csv = '﻿' + [header.map(esc).join(';'), ...lines].join('\r\n');
    reply.header('Content-Type', 'text/csv; charset=utf-8').header('Content-Disposition', `attachment; filename="comisioane-${t.slug}-${q.month}.csv"`);
    return reply.send(csv);
  });

  /** Protected demo reset: platform admin only; re-seeds only the demo tenant. */
  app.post('/api/platform/demo/reset', { config: { rateLimit: { max: 3, timeWindow: '1 minute' } } }, async (req) => {
    const u = actor(req);
    const result = await resetDemoData();
    await audit(prisma, u, 'demo.reset', 'Tenant', result.tenantId, {}, null);
    return result;
  });

  app.get('/api/platform/audit', async () => ({ audit: await prisma.auditLog.findMany({ where: { tenantId: null }, orderBy: { createdAt: 'desc' }, take: 100 }) }));
}
