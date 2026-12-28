import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../db.js';
import { config } from '../config.js';
import { notFound } from '../lib/errors.js';
import { publicBaseUrl } from '../lib/publicUrl.js';
import { orderUrl, qrPng } from '../services/qr.js';

/** Public presentation helpers (demo tenant only, read-only). */
export async function demoRoutes(app: FastifyInstance) {
  async function demoTargets(base: string) {
    const tenant = await prisma.tenant.findFirst({ where: { isDemo: true } });
    if (!tenant) throw notFound('Demo indisponibil.');
    const [table, sunbed] = await Promise.all([
      prisma.location.findFirst({ where: { tenantId: tenant.id, type: 'TABLE', label: '12' } }),
      prisma.location.findFirst({ where: { tenantId: tenant.id, type: 'SUNBED', label: '24' } }),
    ]);
    return {
      tenant: { slug: tenant.slug, name: tenant.name, logoText: tenant.logoText },
      restaurant: table ? orderUrl(base, tenant.slug, table.token) : null,
      beach: sunbed ? orderUrl(base, tenant.slug, sunbed.token) : null,
      baseUrl: base,
      demoMode: config.demoMode,
    };
  }

  app.get('/api/demo/info', async (req) => demoTargets(publicBaseUrl(req)));

  app.get('/api/demo/qr.png', async (req, reply) => {
    const q = z.object({ target: z.enum(['restaurant', 'beach']), size: z.coerce.number().min(128).max(1024).default(480) }).parse(req.query);
    const t = await demoTargets(publicBaseUrl(req));
    const url = q.target === 'restaurant' ? t.restaurant : t.beach;
    if (!url) throw notFound();
    reply.header('Content-Type', 'image/png').header('Cache-Control', 'no-store');
    return reply.send(await qrPng(url, q.size));
  });
}
