import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileTypeFromBuffer } from 'file-type';
import {
  categoryUpsertSchema, locationCreateSchema, locationUpdateSchema, productUpsertSchema, staffUpsertSchema, stationUpsertSchema,
  tenantSettingsSchema, zoneUpsertSchema,
} from '@albatros/shared';
import { prisma } from '../db.js';
import { config } from '../config.js';
import { ROLES, hashPassword, requireTenantUser } from '../lib/auth.js';
import { badRequest, conflict, notFound } from '../lib/errors.js';
import { secureToken } from '../lib/ids.js';
import { parse } from '../lib/validate.js';
import { audit } from '../lib/audit.js';
import { publicBaseUrl } from '../lib/publicUrl.js';
import { emitToTenant } from '../realtime/io.js';
import { tenantOverview } from '../services/stats.js';
import { orderUrl, qrLabelsPdf, qrPng } from '../services/qr.js';
import { parseSettings } from '../services/settings.js';

export async function adminRoutes(app: FastifyInstance) {
  app.addHook('preHandler', async (req) => { requireTenantUser(req, ROLES.ADMIN); });
  const actor = (req: Parameters<typeof requireTenantUser>[0]) => { const u = requireTenantUser(req); return { id: u.id, name: u.name, tenantId: u.tenantId }; };

  app.get('/api/admin/overview', async (req) => tenantOverview(requireTenantUser(req).tenantId));

  /* ----- menu ----- */
  app.get('/api/admin/menu', async (req) => {
    const { tenantId } = requireTenantUser(req);
    const [categories, products, stations, zones] = await Promise.all([
      prisma.category.findMany({ where: { tenantId }, orderBy: { sortOrder: 'asc' } }),
      prisma.product.findMany({
        where: { tenantId, archived: false },
        include: { availability: true, modifierGroups: { include: { options: { orderBy: { sortOrder: 'asc' } } }, orderBy: { sortOrder: 'asc' } }, recommends: true },
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      }),
      prisma.station.findMany({ where: { tenantId }, orderBy: { sortOrder: 'asc' } }),
      prisma.zone.findMany({ where: { tenantId }, orderBy: { sortOrder: 'asc' } }),
    ]);
    return { categories, products: products.map((p) => ({ ...p, recommendedIds: p.recommends.map((r) => r.recommendedId), recommends: undefined })), stations, zones };
  });

  app.post('/api/admin/products', async (req, reply) => {
    const { tenantId } = requireTenantUser(req);
    const input = parse(productUpsertSchema, req.body);
    const product = await prisma.$transaction(async (tx) => {
      const cat = await tx.category.findFirst({ where: { id: input.categoryId, tenantId } });
      if (!cat) throw badRequest('Categorie invalidă.');
      if (input.stationId) { const st = await tx.station.findFirst({ where: { id: input.stationId, tenantId } }); if (!st) throw badRequest('Stație invalidă.'); }
      const p = await tx.product.create({
        data: {
          tenantId, categoryId: input.categoryId, stationId: input.stationId ?? null, name: input.name, description: input.description, priceBani: input.priceBani,
          promoPriceBani: input.promoPriceBani ?? null, allergens: input.allergens, tags: input.tags, portion: input.portion ?? null, prepMinutes: input.prepMinutes, active: input.active, sortOrder: input.sortOrder,
          modifierGroups: { create: (input.modifierGroups ?? []).map((g, gi) => ({ name: g.name, required: g.required, minSelect: g.minSelect, maxSelect: g.maxSelect, sortOrder: gi, options: { create: g.options.map((o, oi) => ({ name: o.name, priceBani: o.priceBani, active: o.active, sortOrder: oi })) } })) },
          availability: { create: (input.zoneAvailability ?? []).map((a) => ({ zoneId: a.zoneId, available: a.available })) },
          recommends: { create: (input.recommendedIds ?? []).map((id) => ({ recommendedId: id })) },
        },
      });
      await audit(tx, actor(req), 'product.create', 'Product', p.id, { name: p.name });
      return p;
    });
    emitToTenant(tenantId, { type: 'menu.updated' });
    reply.code(201);
    return { product };
  });

  app.put('/api/admin/products/:id', async (req) => {
    const { tenantId } = requireTenantUser(req);
    const { id } = req.params as { id: string };
    const input = parse(productUpsertSchema, req.body);
    const product = await prisma.$transaction(async (tx) => {
      const existing = await tx.product.findFirst({ where: { id, tenantId } });
      if (!existing) throw notFound();
      const cat = await tx.category.findFirst({ where: { id: input.categoryId, tenantId } });
      if (!cat) throw badRequest('Categorie invalidă.');
      if (input.stationId) { const st = await tx.station.findFirst({ where: { id: input.stationId, tenantId } }); if (!st) throw badRequest('Stație invalidă.'); }
      await tx.product.update({
        where: { id },
        data: {
          categoryId: input.categoryId, stationId: input.stationId ?? null, name: input.name, description: input.description, priceBani: input.priceBani,
          promoPriceBani: input.promoPriceBani ?? null, allergens: input.allergens, tags: input.tags, portion: input.portion ?? null, prepMinutes: input.prepMinutes, active: input.active, sortOrder: input.sortOrder,
        },
      });
      if (input.modifierGroups) {
        await tx.modifierGroup.deleteMany({ where: { productId: id } });
        for (const [gi, g] of input.modifierGroups.entries()) {
          await tx.modifierGroup.create({ data: { productId: id, name: g.name, required: g.required, minSelect: g.minSelect, maxSelect: g.maxSelect, sortOrder: gi, options: { create: g.options.map((o, oi) => ({ name: o.name, priceBani: o.priceBani, active: o.active, sortOrder: oi })) } } });
        }
      }
      if (input.zoneAvailability) {
        for (const a of input.zoneAvailability) {
          await tx.productZoneAvailability.upsert({ where: { productId_zoneId: { productId: id, zoneId: a.zoneId } }, create: { productId: id, zoneId: a.zoneId, available: a.available }, update: { available: a.available } });
        }
      }
      if (input.recommendedIds) {
        await tx.productRecommendation.deleteMany({ where: { productId: id } });
        await tx.productRecommendation.createMany({ data: input.recommendedIds.filter((r) => r !== id).map((r) => ({ productId: id, recommendedId: r })), skipDuplicates: true });
      }
      await audit(tx, actor(req), 'product.update', 'Product', id, { name: input.name, priceBani: input.priceBani, active: input.active });
      return tx.product.findUnique({ where: { id }, include: { availability: true, modifierGroups: { include: { options: true } } } });
    });
    emitToTenant(tenantId, { type: 'menu.updated' });
    return { product };
  });

  /** Instant on/off switch and per-zone availability toggle (affects the customer menu immediately). */
  app.patch('/api/admin/products/:id/availability', async (req) => {
    const { tenantId } = requireTenantUser(req);
    const { id } = req.params as { id: string };
    const body = parse(z.object({ active: z.boolean().optional(), zoneId: z.string().optional(), available: z.boolean().optional() }), req.body);
    const p = await prisma.product.findFirst({ where: { id, tenantId } });
    if (!p) throw notFound();
    if (body.active !== undefined) await prisma.product.update({ where: { id }, data: { active: body.active } });
    if (body.zoneId && body.available !== undefined) {
      const z = await prisma.zone.findFirst({ where: { id: body.zoneId, tenantId } });
      if (!z) throw badRequest('Zonă invalidă.');
      await prisma.productZoneAvailability.upsert({ where: { productId_zoneId: { productId: id, zoneId: body.zoneId } }, create: { productId: id, zoneId: body.zoneId, available: body.available }, update: { available: body.available } });
    }
    await audit(prisma, actor(req), 'product.availability', 'Product', id, body);
    emitToTenant(tenantId, { type: 'menu.updated' });
    return { product: await prisma.product.findUnique({ where: { id }, include: { availability: true } }) };
  });

  app.delete('/api/admin/products/:id', async (req) => {
    const { tenantId } = requireTenantUser(req);
    const { id } = req.params as { id: string };
    const p = await prisma.product.findFirst({ where: { id, tenantId } });
    if (!p) throw notFound();
    // Archive (orders keep their historical product name/price); hard delete only if never ordered.
    const used = await prisma.orderItem.count({ where: { productId: id } });
    if (used === 0) await prisma.product.delete({ where: { id } });
    else await prisma.product.update({ where: { id }, data: { archived: true, active: false } });
    await audit(prisma, actor(req), used === 0 ? 'product.delete' : 'product.archive', 'Product', id, { name: p.name });
    emitToTenant(tenantId, { type: 'menu.updated' });
    return { ok: true, archived: used > 0 };
  });

  app.post('/api/admin/products/:id/image', async (req) => {
    const { tenantId } = requireTenantUser(req);
    const { id } = req.params as { id: string };
    const p = await prisma.product.findFirst({ where: { id, tenantId } });
    if (!p) throw notFound();
    const file = await req.file({ limits: { fileSize: 3 * 1024 * 1024, files: 1 } });
    if (!file) throw badRequest('Fișier lipsă.');
    const buf = await file.toBuffer();
    if (file.file.truncated) throw badRequest('Imaginea depășește 3 MB.');
    const type = await fileTypeFromBuffer(buf);
    if (!type || !['image/jpeg', 'image/png', 'image/webp'].includes(type.mime)) throw badRequest('Doar imagini JPEG, PNG sau WebP.');
    await fs.mkdir(path.join(config.uploadDir, tenantId), { recursive: true });
    const name = `${secureToken(16)}.${type.ext}`;
    await fs.writeFile(path.join(config.uploadDir, tenantId, name), buf);
    const imageUrl = `/uploads/${tenantId}/${name}`;
    await prisma.product.update({ where: { id }, data: { imageUrl } });
    await audit(prisma, actor(req), 'product.image', 'Product', id);
    emitToTenant(tenantId, { type: 'menu.updated' });
    return { imageUrl };
  });

  app.post('/api/admin/categories', async (req, reply) => {
    const { tenantId } = requireTenantUser(req);
    const input = parse(categoryUpsertSchema, req.body);
    const c = await prisma.category.create({ data: { tenantId, ...input } });
    await audit(prisma, actor(req), 'category.create', 'Category', c.id, { name: c.name });
    emitToTenant(tenantId, { type: 'menu.updated' });
    reply.code(201); return { category: c };
  });
  app.put('/api/admin/categories/:id', async (req) => {
    const { tenantId } = requireTenantUser(req);
    const { id } = req.params as { id: string };
    const input = parse(categoryUpsertSchema, req.body);
    const c = await prisma.category.findFirst({ where: { id, tenantId } });
    if (!c) throw notFound();
    const updated = await prisma.category.update({ where: { id }, data: input });
    emitToTenant(tenantId, { type: 'menu.updated' });
    return { category: updated };
  });
  app.delete('/api/admin/categories/:id', async (req) => {
    const { tenantId } = requireTenantUser(req);
    const { id } = req.params as { id: string };
    const c = await prisma.category.findFirst({ where: { id, tenantId }, include: { _count: { select: { products: true } } } });
    if (!c) throw notFound();
    if (c._count.products > 0) throw conflict('Categoria conține produse. Mutați-le întâi.');
    await prisma.category.delete({ where: { id } });
    emitToTenant(tenantId, { type: 'menu.updated' });
    return { ok: true };
  });

  app.post('/api/admin/stations', async (req, reply) => {
    const { tenantId } = requireTenantUser(req);
    const input = parse(stationUpsertSchema, req.body);
    const s = await prisma.station.create({ data: { tenantId, ...input } });
    reply.code(201); return { station: s };
  });
  app.put('/api/admin/stations/:id', async (req) => {
    const { tenantId } = requireTenantUser(req);
    const { id } = req.params as { id: string };
    const input = parse(stationUpsertSchema, req.body);
    const s = await prisma.station.findFirst({ where: { id, tenantId } });
    if (!s) throw notFound();
    return { station: await prisma.station.update({ where: { id }, data: input }) };
  });

  /* ----- zones & locations ----- */
  app.get('/api/admin/locations', async (req) => {
    const { tenantId } = requireTenantUser(req);
    const [zones, locations] = await Promise.all([
      prisma.zone.findMany({ where: { tenantId }, orderBy: { sortOrder: 'asc' } }),
      prisma.location.findMany({ where: { tenantId }, orderBy: [{ zoneId: 'asc' }, { sortOrder: 'asc' }, { label: 'asc' }] }),
    ]);
    const tenant = await prisma.tenant.findUniqueOrThrow({ where: { id: tenantId }, select: { slug: true } });
    const base = publicBaseUrl(req);
    return { zones, locations: locations.map((l) => ({ ...l, url: orderUrl(base, tenant.slug, l.token) })) };
  });

  app.post('/api/admin/zones', async (req, reply) => {
    const { tenantId } = requireTenantUser(req);
    const input = parse(zoneUpsertSchema, req.body);
    const z = await prisma.zone.create({ data: { tenantId, ...input } });
    await audit(prisma, actor(req), 'zone.create', 'Zone', z.id, { name: z.name });
    reply.code(201); return { zone: z };
  });
  app.put('/api/admin/zones/:id', async (req) => {
    const { tenantId } = requireTenantUser(req);
    const { id } = req.params as { id: string };
    const input = parse(zoneUpsertSchema.partial(), req.body);
    const z = await prisma.zone.findFirst({ where: { id, tenantId } });
    if (!z) throw notFound();
    const updated = await prisma.zone.update({ where: { id }, data: input });
    await audit(prisma, actor(req), 'zone.update', 'Zone', id, input);
    emitToTenant(tenantId, { type: 'settings.updated' });
    return { zone: updated };
  });

  app.post('/api/admin/locations', async (req, reply) => {
    const { tenantId } = requireTenantUser(req);
    const input = parse(locationCreateSchema, req.body);
    const zone = await prisma.zone.findFirst({ where: { id: input.zoneId, tenantId } });
    if (!zone) throw badRequest('Zonă invalidă.');
    const created = await prisma.$transaction(async (tx) => {
      const out = [];
      const startNum = parseInt(input.label, 10);
      for (let i = 0; i < input.count; i++) {
        const label = input.count === 1 ? input.label : Number.isFinite(startNum) ? String(startNum + i) : `${input.label}-${i + 1}`;
        const dup = await tx.location.findFirst({ where: { tenantId, zoneId: zone.id, label } });
        if (dup) throw conflict(`Există deja „${label}” în această zonă.`);
        out.push(await tx.location.create({ data: { tenantId, zoneId: zone.id, type: input.type, label, token: secureToken(), sortOrder: Number.isFinite(startNum) ? startNum + i : 0 } }));
      }
      await audit(tx, actor(req), 'location.create', 'Location', null, { count: out.length, zone: zone.name });
      return out;
    });
    reply.code(201); return { locations: created };
  });
  app.put('/api/admin/locations/:id', async (req) => {
    const { tenantId } = requireTenantUser(req);
    const { id } = req.params as { id: string };
    const input = parse(locationUpdateSchema, req.body);
    const l = await prisma.location.findFirst({ where: { id, tenantId } });
    if (!l) throw notFound();
    const updated = await prisma.location.update({ where: { id }, data: input });
    await audit(prisma, actor(req), 'location.update', 'Location', id, input);
    return { location: updated };
  });
  /** Regenerates the QR token (old printed codes stop working). */
  app.post('/api/admin/locations/:id/rotate-token', async (req) => {
    const { tenantId } = requireTenantUser(req);
    const { id } = req.params as { id: string };
    const l = await prisma.location.findFirst({ where: { id, tenantId } });
    if (!l) throw notFound();
    const updated = await prisma.location.update({ where: { id }, data: { token: secureToken() } });
    await audit(prisma, actor(req), 'location.rotate_token', 'Location', id);
    return { location: updated };
  });
  app.get('/api/admin/locations/:id/qr.png', async (req, reply) => {
    const { tenantId } = requireTenantUser(req);
    const { id } = req.params as { id: string };
    const l = await prisma.location.findFirst({ where: { id, tenantId }, include: { tenant: { select: { slug: true } } } });
    if (!l) throw notFound();
    const png = await qrPng(orderUrl(publicBaseUrl(req), l.tenant.slug, l.token));
    reply.header('Content-Type', 'image/png').header('Content-Disposition', `attachment; filename="qr-${l.type.toLowerCase()}-${l.label}.png"`);
    return reply.send(png);
  });
  app.get('/api/admin/qr-labels.pdf', async (req, reply) => {
    const { tenantId } = requireTenantUser(req);
    const q = z.object({ zoneId: z.string().optional(), ids: z.string().optional() }).parse(req.query ?? {});
    const tenant = await prisma.tenant.findUniqueOrThrow({ where: { id: tenantId } });
    const locations = await prisma.location.findMany({
      where: { tenantId, active: true, ...(q.zoneId ? { zoneId: q.zoneId } : {}), ...(q.ids ? { id: { in: q.ids.split(',') } } : {}) },
      include: { zone: true }, orderBy: [{ zoneId: 'asc' }, { sortOrder: 'asc' }], take: 200,
    });
    const base = publicBaseUrl(req);
    const pdf = await qrLabelsPdf(tenant, locations.map((l) => ({ url: orderUrl(base, tenant.slug, l.token), zoneKind: l.zone.kind, zoneName: l.zone.name, type: l.type, label: l.label })));
    reply.header('Content-Type', 'application/pdf').header('Content-Disposition', `attachment; filename="etichete-qr-${tenant.slug}.pdf"`);
    return reply.send(pdf);
  });

  /* ----- staff ----- */
  app.get('/api/admin/staff', async (req) => {
    const { tenantId } = requireTenantUser(req);
    const users = await prisma.user.findMany({ where: { tenantId }, select: { id: true, name: true, email: true, role: true, active: true, isDemo: true, lastLoginAt: true, createdAt: true }, orderBy: { createdAt: 'asc' } });
    return { users };
  });
  app.post('/api/admin/staff', async (req, reply) => {
    const { tenantId } = requireTenantUser(req);
    const input = parse(staffUpsertSchema.required({ password: true }), req.body);
    if (await prisma.user.findUnique({ where: { email: input.email } })) throw conflict('Există deja un cont cu acest email.');
    const u = await prisma.user.create({ data: { tenantId, name: input.name, email: input.email, role: input.role, active: input.active, passwordHash: await hashPassword(input.password) } });
    await audit(prisma, actor(req), 'staff.create', 'User', u.id, { email: u.email, role: u.role });
    reply.code(201); return { user: { id: u.id, name: u.name, email: u.email, role: u.role, active: u.active } };
  });
  app.put('/api/admin/staff/:id', async (req) => {
    const me = requireTenantUser(req);
    const { id } = req.params as { id: string };
    const input = parse(staffUpsertSchema.partial(), req.body);
    const u = await prisma.user.findFirst({ where: { id, tenantId: me.tenantId } });
    if (!u) throw notFound();
    if (u.isDemo && (input.active === false || input.role)) throw conflict('Conturile demo nu pot fi dezactivate sau schimbate.');
    if (id === me.id && input.active === false) throw conflict('Nu vă puteți dezactiva propriul cont.');
    const updated = await prisma.user.update({ where: { id }, data: { ...(input.name ? { name: input.name } : {}), ...(input.role ? { role: input.role } : {}), ...(input.active !== undefined ? { active: input.active } : {}), ...(input.password ? { passwordHash: await hashPassword(input.password) } : {}) } });
    await audit(prisma, actor(req), 'staff.update', 'User', id, { role: input.role, active: input.active, passwordChanged: !!input.password });
    return { user: { id: updated.id, name: updated.name, email: updated.email, role: updated.role, active: updated.active } };
  });
  app.get('/api/admin/activity', async (req) => {
    const { tenantId } = requireTenantUser(req);
    const q = z.object({ userId: z.string().optional(), limit: z.coerce.number().min(1).max(200).default(100) }).parse(req.query ?? {});
    const rows = await prisma.auditLog.findMany({ where: { tenantId, ...(q.userId ? { userId: q.userId } : {}) }, orderBy: { createdAt: 'desc' }, take: q.limit });
    return { activity: rows };
  });

  /* ----- settings ----- */
  app.get('/api/admin/settings', async (req) => {
    const { tenantId } = requireTenantUser(req);
    const t = await prisma.tenant.findUniqueOrThrow({ where: { id: tenantId } });
    const zones = await prisma.zone.findMany({ where: { tenantId }, orderBy: { sortOrder: 'asc' } });
    return { tenant: { id: t.id, slug: t.slug, name: t.name, logoText: t.logoText, tagline: t.tagline, brandColor: t.brandColor, accentColor: t.accentColor, commissionBps: t.commissionBps, commissionFreeUntil: t.commissionFreeUntil }, settings: parseSettings(t.settings), zones };
  });
  app.put('/api/admin/settings', async (req) => {
    const { tenantId } = requireTenantUser(req);
    const input = parse(tenantSettingsSchema.partial(), req.body);
    const t = await prisma.tenant.findUniqueOrThrow({ where: { id: tenantId } });
    const merged = { ...parseSettings(t.settings), ...input };
    await prisma.tenant.update({ where: { id: tenantId }, data: { settings: merged } });
    await audit(prisma, actor(req), 'settings.update', 'Tenant', tenantId, input);
    emitToTenant(tenantId, { type: 'settings.updated' });
    return { settings: merged };
  });
}
