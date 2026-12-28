import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { loginSchema } from '@albatros/shared';
import { prisma } from '../db.js';
import { config } from '../config.js';
import { clearSessionCookie, setSessionCookie, verifyPassword } from '../lib/auth.js';
import { notFound, unauthorized } from '../lib/errors.js';
import { parse } from '../lib/validate.js';
import { audit } from '../lib/audit.js';

const DEMO_ROLES = ['bar', 'kitchen', 'waiter', 'runner', 'manager'] as const;
const DEMO_EMAILS: Record<(typeof DEMO_ROLES)[number], string> = {
  bar: 'bar@albatros.demo', kitchen: 'bucatarie@albatros.demo', waiter: 'ospatar@albatros.demo', runner: 'livrator@albatros.demo', manager: 'manager@albatros.demo',
};

export async function authRoutes(app: FastifyInstance) {
  const isSecure = (req: { protocol: string; headers: Record<string, unknown> }) =>
    req.protocol === 'https' || String(req.headers['x-forwarded-proto'] ?? '').startsWith('https');

  app.post('/api/auth/login', { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } }, async (req, reply) => {
    const body = parse(loginSchema, req.body);
    const user = await prisma.user.findUnique({ where: { email: body.email }, include: { tenant: { select: { status: true, slug: true, name: true } } } });
    const ok = user && user.active && (await verifyPassword(body.password, user.passwordHash));
    if (!ok) throw unauthorized('Email sau parolă incorecte.');
    if (user.tenantId && user.tenant?.status !== 'ACTIVE') throw unauthorized('Contul restaurantului este suspendat.');
    const token = app.jwt.sign({ sub: user.id, role: user.role, tenantId: user.tenantId }, { expiresIn: `${config.sessionTtlHours}h` });
    setSessionCookie(reply, token, isSecure(req));
    await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    await audit(prisma, { id: user.id, name: user.name, tenantId: user.tenantId }, 'auth.login', 'User', user.id);
    return { user: { id: user.id, tenantId: user.tenantId, email: user.email, name: user.name, role: user.role }, tenant: user.tenant ? { slug: user.tenant.slug, name: user.tenant.name } : null };
  });

  /**
   * Demo mode only: one-click login into a dedicated, tenant-scoped demo staff account.
   * No platform-admin or reset capability is reachable through this route.
   */
  app.post('/api/auth/demo-login', { config: { rateLimit: { max: 20, timeWindow: '1 minute' } } }, async (req, reply) => {
    if (!config.demoMode) throw notFound();
    const body = parse(z.object({ role: z.enum(DEMO_ROLES) }), req.body);
    const user = await prisma.user.findFirst({ where: { email: DEMO_EMAILS[body.role], isDemo: true, active: true }, include: { tenant: { select: { slug: true, name: true } } } });
    if (!user || user.role === 'PLATFORM_ADMIN') throw notFound('Cont demo indisponibil.');
    const token = app.jwt.sign({ sub: user.id, role: user.role, tenantId: user.tenantId }, { expiresIn: `${config.sessionTtlHours}h` });
    setSessionCookie(reply, token, isSecure(req));
    await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    return { user: { id: user.id, tenantId: user.tenantId, email: user.email, name: user.name, role: user.role }, tenant: user.tenant };
  });

  app.post('/api/auth/logout', async (_req, reply) => {
    clearSessionCookie(reply);
    return { ok: true };
  });

  app.get('/api/auth/me', async (req) => {
    if (!req.authUser) throw unauthorized();
    const tenant = req.authUser.tenantId ? await prisma.tenant.findUnique({ where: { id: req.authUser.tenantId }, select: { slug: true, name: true, logoText: true, brandColor: true, accentColor: true } }) : null;
    return { user: req.authUser, tenant };
  });
}
