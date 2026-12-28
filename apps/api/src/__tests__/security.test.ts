import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Client, prisma, productByName, setupTestApp, teardown, type TestCtx } from './helpers.js';
import { hashPassword } from '../lib/auth.js';

let ctx: TestCtx;
beforeAll(async () => { ctx = await setupTestApp(); });
afterAll(async () => { await teardown(ctx); });

describe('Authentication & role-based authorization', () => {
  it('requires login for staff/admin/platform routes', async () => {
    const c = new Client(ctx);
    expect((await c.get('/api/staff/orders')).status).toBe(401);
    expect((await c.get('/api/admin/overview')).status).toBe(401);
    expect((await c.get('/api/platform/overview')).status).toBe(401);
  });
  it('bartender cannot refund, access admin or platform; manager cannot access platform; platform admin cannot act as tenant staff', async () => {
    const bar = new Client(ctx); await bar.loginDemo('bar');
    expect((await bar.get('/api/admin/overview')).status).toBe(403);
    expect((await bar.get('/api/platform/overview')).status).toBe(403);
    const order = await createPaidOrder();
    expect((await bar.post(`/api/staff/orders/${order.id}/refund`, { amountBani: 100, reason: 'x' })).status).toBe(403);
    expect((await bar.post(`/api/staff/orders/${order.id}/fiscalize`, {})).status).toBe(403);
    const manager = new Client(ctx); await manager.loginDemo('manager');
    expect((await manager.get('/api/platform/overview')).status).toBe(403);
    expect((await manager.post('/api/platform/demo/reset')).status).toBe(403);
    const platform = new Client(ctx); await platform.login(ctx.creds.platformAdmin.email, ctx.creds.platformAdmin.password);
    expect((await platform.get('/api/platform/overview')).status).toBe(200);
    expect((await platform.get('/api/staff/orders')).status).toBe(403);
    expect((await platform.get('/api/admin/overview')).status).toBe(403);
  });
  it('rejects wrong passwords and deactivated accounts', async () => {
    const c = new Client(ctx);
    expect((await c.post('/api/auth/login', { email: 'manager@albatros.demo', password: 'wrong-password' })).status).toBe(401);
    const u = await prisma.user.create({ data: { tenantId: ctx.tenantId, email: 'inactiv@test.demo', name: 'Inactiv', role: 'WAITER', active: false, passwordHash: await hashPassword('parola-123') } });
    expect((await c.post('/api/auth/login', { email: u.email, password: 'parola-123' })).status).toBe(401);
  });
  it('demo-login never yields a platform admin', async () => {
    const c = new Client(ctx);
    expect((await c.post('/api/auth/demo-login', { role: 'platform' })).status).toBe(400);
  });
});

describe('Tenant isolation', () => {
  it('staff of another tenant cannot see or act on Albatros orders, locations or products', async () => {
    const platform = new Client(ctx); await platform.login(ctx.creds.platformAdmin.email, ctx.creds.platformAdmin.password);
    const created = await platform.post('/api/platform/tenants', { name: 'Hotel Delta', slug: 'delta', logoText: 'Delta', ownerEmail: 'owner@delta.test', ownerName: 'Owner Delta', ownerPassword: 'parola-delta-1', commissionBps: 500 });
    expect(created.status).toBe(201);
    const other = new Client(ctx); await other.login('owner@delta.test', 'parola-delta-1');
    const order = await createPaidOrder();
    expect((await other.get('/api/staff/orders')).body.orders).toHaveLength(0);
    expect((await other.get(`/api/staff/orders/${order.id}`)).status).toBe(404);
    expect((await other.post(`/api/staff/orders/${order.id}/accept`)).status).toBe(404);
    expect((await other.post(`/api/staff/tasks/${order.tasks[0].id}/start`)).status).toBe(404);
    const albatrosProduct = await prisma.product.findFirstOrThrow({ where: { tenantId: ctx.tenantId } });
    expect((await other.patch(`/api/admin/products/${albatrosProduct.id}/availability`, { active: false })).status).toBe(404);
    const albatrosLoc = await prisma.location.findFirstOrThrow({ where: { tenantId: ctx.tenantId } });
    expect((await other.get(`/api/admin/locations/${albatrosLoc.id}/qr.png`)).status).toBe(404);
    // its own admin works, and the Albatros customer menu is untouched
    expect((await other.get('/api/admin/menu')).body.products).toHaveLength(0);
    expect((await prisma.product.findUniqueOrThrow({ where: { id: albatrosProduct.id } })).active).toBe(true);
  });
  it('a customer session cannot read another session\'s orders or simulate its payments', async () => {
    const a = new Client(ctx); const ma = await a.scan('TABLE', '4');
    const ra = await a.post('/api/public/checkout', { items: [{ productId: productByName(ma, 'Espresso').id, quantity: 1 }], paymentMethod: 'CARD_ONLINE', idempotencyKey: 'iso-a-0001' });
    expect(ra.status, JSON.stringify(ra.body)).toBe(201);
    const b = new Client(ctx); await b.scan('TABLE', '6');
    expect((await b.get(`/api/public/orders/${ra.body.order.id}`)).status).toBe(404);
    expect((await b.post(`/api/public/payments/${ra.body.order.payment.id}/simulate`, { outcome: 'SUCCESS' })).status).toBe(404);
    expect((await b.get('/api/public/orders')).body.orders).toHaveLength(0);
  });
});

describe('Commission settings', () => {
  it('stores the rate on each order so later changes do not rewrite history; trial period yields 0%', async () => {
    const platform = new Client(ctx); await platform.login(ctx.creds.platformAdmin.email, ctx.creds.platformAdmin.password);
    const before = await createPaidOrder();
    expect(before.commissionRateBps).toBe(300);
    await platform.put(`/api/platform/tenants/${ctx.tenantId}`, { commissionBps: 450 });
    const after = await createPaidOrder();
    expect(after.commissionRateBps).toBe(450);
    expect((await prisma.order.findUniqueOrThrow({ where: { id: before.id } })).commissionRateBps).toBe(300);
    await platform.put(`/api/platform/tenants/${ctx.tenantId}`, { commissionBps: 300, commissionFreeUntil: new Date(Date.now() + 86400_000).toISOString() });
    const trial = await createPaidOrder();
    expect(trial.commissionRateBps).toBe(0);
    await platform.put(`/api/platform/tenants/${ctx.tenantId}`, { commissionFreeUntil: null });
    const csv = await platform.get(`/api/platform/tenants/${ctx.tenantId}/commissions.csv?month=${new Date().toISOString().slice(0, 7)}`);
    expect(csv.status).toBe(200);
    expect(String(csv.body)).toContain('Comision (RON)');
  });
});

describe('Demo reset', () => {
  it('re-seeds only the demo tenant and keeps other tenants', async () => {
    const platform = new Client(ctx); await platform.login(ctx.creds.platformAdmin.email, ctx.creds.platformAdmin.password);
    await createPaidOrder();
    const r = await platform.post('/api/platform/demo/reset');
    expect(r.status).toBe(200);
    const demo = await prisma.tenant.findFirstOrThrow({ where: { isDemo: true } });
    expect(demo.id).not.toBe(ctx.tenantId);
    expect(await prisma.order.count({ where: { tenantId: demo.id, isSeed: false } })).toBe(0);
    expect(await prisma.tenant.count({ where: { slug: 'delta' } })).toBe(1);
    ctx.tenantId = demo.id;
  });
});

async function createPaidOrder() {
  const c = new Client(ctx);
  const menu = await c.scan('TABLE', '8');
  const r = await c.post('/api/public/checkout', { items: [{ productId: productByName(menu, 'Espresso').id, quantity: 1 }], paymentMethod: 'CARD_ONLINE', idempotencyKey: `paid-${Math.random()}` });
  if (r.status !== 201) throw new Error(JSON.stringify(r.body));
  const paid = await c.post(`/api/public/payments/${r.body.order.payment.id}/simulate`, { outcome: 'SUCCESS' });
  return paid.body.order;
}
