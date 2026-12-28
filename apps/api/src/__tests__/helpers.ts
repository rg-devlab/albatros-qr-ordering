import type { FastifyInstance } from 'fastify';
import { io as ioClient, type Socket } from 'socket.io-client';
import { buildApp } from '../app.js';
import { prisma } from '../db.js';
import { setupRealtime } from '../realtime/io.js';
import { seedDemoTenant } from '../seed/seed.js';
import { commissionFor } from '@albatros/shared';

export { prisma, commissionFor };

export interface TestCtx { app: FastifyInstance; baseUrl: string; creds: Awaited<ReturnType<typeof seedDemoTenant>>['credentials']; tenantId: string }

/** Wipes the test database and seeds the demo tenant (fast: no history). */
export async function setupTestApp(): Promise<TestCtx> {
  await prisma.$executeRawUnsafe('TRUNCATE "Tenant", "User", "AuditLog" RESTART IDENTITY CASCADE');
  const seeded = await seedDemoTenant(prisma, { historyDays: 0 });
  const app = await buildApp({ logger: false });
  setupRealtime(app.server, app);
  await app.listen({ port: 0, host: '127.0.0.1' });
  const addr = app.server.address() as { port: number };
  return { app, baseUrl: `http://127.0.0.1:${addr.port}`, creds: seeded.credentials, tenantId: seeded.tenantId };
}

export async function teardown(ctx: TestCtx) {
  await ctx.app.close();
  await prisma.$disconnect();
}

export class Client {
  cookie = '';
  session = '';
  constructor(private ctx: TestCtx) {}
  async req<T = any>(method: string, path: string, body?: unknown, headers: Record<string, string> = {}): Promise<{ status: number; body: T }> {
    const res = await this.ctx.app.inject({
      method: method as 'GET', url: path, payload: body as object | undefined,
      headers: { ...(body !== undefined ? { 'content-type': 'application/json' } : {}), ...(this.cookie ? { cookie: this.cookie } : {}), ...(this.session ? { 'x-session-token': this.session } : {}), ...headers },
    });
    const sc = res.headers['set-cookie'];
    if (sc) this.cookie = (Array.isArray(sc) ? sc[0]! : sc).split(';')[0]!;
    let parsed: unknown = null;
    try { parsed = res.body ? JSON.parse(res.body) : null; } catch { parsed = res.body; }
    return { status: res.statusCode, body: parsed as T };
  }
  get = <T = any>(p: string) => this.req<T>('GET', p);
  post = <T = any>(p: string, b?: unknown) => this.req<T>('POST', p, b ?? {});
  put = <T = any>(p: string, b?: unknown) => this.req<T>('PUT', p, b ?? {});
  patch = <T = any>(p: string, b?: unknown) => this.req<T>('PATCH', p, b ?? {});

  async login(email: string, password: string) {
    const r = await this.post('/api/auth/login', { email, password });
    if (r.status !== 200) throw new Error(`login failed ${r.status} ${JSON.stringify(r.body)}`);
    return r.body;
  }
  async loginDemo(role: 'bar' | 'kitchen' | 'waiter' | 'runner' | 'manager') {
    const r = await this.post('/api/auth/demo-login', { role });
    if (r.status !== 200) throw new Error(`demo login failed ${r.status}`);
    return r.body;
  }
  /** Opens a customer session for the given location label/type (like scanning the QR). */
  async scan(type: 'TABLE' | 'SUNBED', label: string) {
    const loc = await prisma.location.findFirstOrThrow({ where: { type, label }, include: { tenant: true } });
    const r = await this.post(`/api/public/${loc.tenant.slug}/locations/${loc.token}/session`, {});
    if (r.status !== 200) throw new Error(`scan failed ${r.status} ${JSON.stringify(r.body)}`);
    this.session = r.body.session.token;
    return r.body;
  }
  socket(auth: Record<string, string>): Socket {
    return ioClient(this.ctx.baseUrl, { auth, transports: ['websocket'], extraHeaders: this.cookie ? { cookie: this.cookie } : {} });
  }
}

export const productByName = (menu: any, name: string) => menu.products.find((p: any) => p.name === name);
export const waitFor = <T,>(fn: () => T | undefined, ms = 5000): Promise<T> => new Promise((resolve, reject) => {
  const start = Date.now();
  const t = setInterval(() => { const v = fn(); if (v !== undefined) { clearInterval(t); resolve(v); } else if (Date.now() - start > ms) { clearInterval(t); reject(new Error('timeout')); } }, 25);
});
