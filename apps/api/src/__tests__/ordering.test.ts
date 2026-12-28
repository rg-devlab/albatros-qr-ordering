import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Client, commissionFor, prisma, productByName, setupTestApp, teardown, waitFor, type TestCtx } from './helpers.js';

let ctx: TestCtx;
beforeAll(async () => { ctx = await setupTestApp(); });
afterAll(async () => { await teardown(ctx); });

describe('QR location resolution & menu', () => {
  it('resolves a secure token to the right location and zone', async () => {
    const c = new Client(ctx);
    const menu = await c.scan('TABLE', '12');
    expect(menu.location.display).toBe('Restaurant – Masa 12');
    expect(menu.zone.kind).toBe('RESTAURANT');
    expect(menu.zone.paymentMethods).toContain('PAY_LATER');
    expect(menu.products.length).toBeGreaterThan(40);
  });
  it('rejects an unknown token and a wrong tenant slug', async () => {
    const c = new Client(ctx);
    const loc = await prisma.location.findFirstOrThrow({ where: { type: 'TABLE', label: '1' } });
    expect((await c.post(`/api/public/albatros/locations/nope-nope-nope/session`, {})).status).toBe(404);
    expect((await c.post(`/api/public/other/locations/${loc.token}/session`, {})).status).toBe(404);
  });
  it('beach menu hides products unavailable on the beach and disables pay-later', async () => {
    const c = new Client(ctx);
    const menu = await c.scan('SUNBED', '24');
    expect(menu.location.display).toBe('Plajă – Șezlong 24');
    expect(menu.zone.paymentMethods).not.toContain('PAY_LATER');
    expect(menu.zone.cashRequiresConfirmation).toBe(true);
    expect(productByName(menu, 'Saramură de pește')).toBeUndefined();
    expect(productByName(menu, 'Bere la draft')).toBeDefined();
  });
});

describe('Server-side pricing', () => {
  it('computes totals from the database, including modifiers, and ignores client prices', async () => {
    const c = new Client(ctx);
    const menu = await c.scan('TABLE', '3');
    const beer = productByName(menu, 'Bere la draft');
    const small = beer.modifierGroups[0].options.find((o: any) => o.name === '0,3 l');
    const pizza = productByName(menu, 'Pizza Margherita');
    const q = await c.post('/api/public/quote', { items: [{ productId: beer.id, quantity: 2, modifierOptionIds: [small.id], priceBani: 1 }, { productId: pizza.id, quantity: 1 }] });
    expect(q.status).toBe(200);
    expect(q.body.totalBani).toBe((1300 - 300) * 2 + 3200);
  });
  it('rejects missing required modifiers and unavailable products', async () => {
    const c = new Client(ctx);
    const menu = await c.scan('TABLE', '3');
    const water = productByName(menu, 'Apă minerală / plată');
    const r = await c.post('/api/public/quote', { items: [{ productId: water.id, quantity: 1, modifierOptionIds: [] }] });
    expect(r.status).toBe(400);
    expect(r.body.error).toBe('MODIFIER_REQUIRED');
    await prisma.product.update({ where: { id: water.id }, data: { active: false } });
    const r2 = await c.post('/api/public/quote', { items: [{ productId: water.id, quantity: 1, modifierOptionIds: [water.modifierGroups[0].options[0].id] }] });
    expect(r2.status).toBe(400);
    expect(r2.body.error).toBe('PRODUCT_UNAVAILABLE');
    await prisma.product.update({ where: { id: water.id }, data: { active: true } });
  });
});

describe('Checkout, payments, routing and lifecycle', () => {
  it('creates a persisted order with a bar task and a kitchen task; duplicate checkout is idempotent', async () => {
    const c = new Client(ctx);
    const menu = await c.scan('TABLE', '12');
    const beer = productByName(menu, 'Bere la draft'); const pizza = productByName(menu, 'Pizza Margherita');
    const body = { items: [{ productId: beer.id, quantity: 1, modifierOptionIds: [beer.modifierGroups[0].options[1].id] }, { productId: pizza.id, quantity: 1 }], paymentMethod: 'CARD_ONLINE', idempotencyKey: 'idem-test-0001' };
    const r1 = await c.post('/api/public/checkout', body);
    expect(r1.status).toBe(201);
    const o = r1.body.order;
    expect(o.status).toBe('PLACED'); expect(o.paymentStatus).toBe('PENDING'); expect(o.totalBani).toBe(1300 + 3200);
    expect(o.tasks.map((t: any) => t.stationName).sort()).toEqual(['Bar', 'Bucătărie']);
    const r2 = await c.post('/api/public/checkout', body);
    expect(r2.status).toBe(200); expect(r2.body.created).toBe(false); expect(r2.body.order.id).toBe(o.id);
    expect(await prisma.order.count({ where: { sessionId: (await prisma.customerSession.findUniqueOrThrow({ where: { token: c.session } })).id } })).toBe(1);
  });

  it('failed simulated payment keeps the order unconfirmed; retry with success confirms it', async () => {
    const c = new Client(ctx);
    const menu = await c.scan('TABLE', '5');
    const cola = productByName(menu, 'Coca-Cola / Fanta / Sprite');
    const r = await c.post('/api/public/checkout', { items: [{ productId: cola.id, quantity: 1, modifierOptionIds: [cola.modifierGroups[0].options[0].id] }], paymentMethod: 'GOOGLE_PAY', idempotencyKey: 'idem-fail-0001' });
    const o = r.body.order;
    const f = await c.post(`/api/public/payments/${o.payment.id}/simulate`, { outcome: 'FAIL' });
    expect(f.body.order.paymentStatus).toBe('FAILED'); expect(f.body.order.status).toBe('PLACED');
    // bar must not be able to start a task of an unpaid order
    const bar = new Client(ctx); await bar.loginDemo('bar');
    expect((await bar.post(`/api/staff/tasks/${o.tasks[0].id}/start`)).status).toBe(409);
    const retry = await c.post(`/api/public/orders/${o.id}/retry-payment`, { paymentMethod: 'CARD_ONLINE' });
    expect(retry.body.order.paymentStatus).toBe('PENDING');
    const ok = await c.post(`/api/public/payments/${retry.body.order.payment.id}/simulate`, { outcome: 'SUCCESS' });
    expect(ok.body.order.paymentStatus).toBe('PAID'); expect(ok.body.order.status).toBe('CONFIRMED');
    // replaying the webhook-equivalent is rejected
    expect((await c.post(`/api/public/payments/${retry.body.order.payment.id}/simulate`, { outcome: 'FAIL' })).status).toBe(409);
  });

  it('full lifecycle: bar + kitchen tasks → ready → delivered → fiscalized → commission 3%', async () => {
    const c = new Client(ctx);
    const menu = await c.scan('TABLE', '7');
    const beer = productByName(menu, 'Bere la draft'); const pizza = productByName(menu, 'Pizza Margherita');
    const r = await c.post('/api/public/checkout', { items: [{ productId: beer.id, quantity: 2, modifierOptionIds: [beer.modifierGroups[0].options[1].id] }, { productId: pizza.id, quantity: 1 }], paymentMethod: 'APPLE_PAY', idempotencyKey: 'idem-life-0001' });
    let o = r.body.order;
    o = (await c.post(`/api/public/payments/${o.payment.id}/simulate`, { outcome: 'SUCCESS' })).body.order;
    const bar = new Client(ctx); await bar.loginDemo('bar');
    const kitchen = new Client(ctx); await kitchen.loginDemo('kitchen');
    const waiter = new Client(ctx); await waiter.loginDemo('waiter');
    const barTask = o.tasks.find((t: any) => t.stationName === 'Bar'); const kTask = o.tasks.find((t: any) => t.stationName === 'Bucătărie');
    o = (await bar.post(`/api/staff/tasks/${barTask.id}/start`)).body.order; expect(o.status).toBe('PREPARING');
    o = (await bar.post(`/api/staff/tasks/${barTask.id}/ready`)).body.order; expect(o.status).toBe('PREPARING');
    o = (await kitchen.post(`/api/staff/tasks/${kTask.id}/start`)).body.order;
    const pizzaItem = o.items.find((i: any) => i.productName === 'Pizza Margherita');
    o = (await kitchen.post(`/api/staff/items/${pizzaItem.id}/ready`)).body.order;
    expect(o.status).toBe('READY'); expect(o.tasks.every((t: any) => t.status === 'READY')).toBe(true);
    o = (await waiter.post(`/api/staff/orders/${o.id}/deliver`)).body.order; expect(o.status).toBe('DELIVERING');
    o = (await waiter.post(`/api/staff/orders/${o.id}/delivered`)).body.order; expect(o.status).toBe('DELIVERED');
    o = (await waiter.post(`/api/staff/orders/${o.id}/fiscalize`, { receiptRef: 'BF-1' })).body.order;
    expect(o.fiscalStatus).toBe('MANUAL'); expect(o.fiscalReceiptRef).toBe('BF-1'); expect(o.fiscalConfirmedBy).toBe('Ioana Ospătar');
    expect((await waiter.post(`/api/staff/orders/${o.id}/fiscalize`, {})).status).toBe(409);
    const cr = await prisma.commissionRecord.findUniqueOrThrow({ where: { orderId: o.id } });
    expect(cr.eligible).toBe(true); expect(cr.rateBps).toBe(300); expect(cr.baseAmountBani).toBe(5800); expect(cr.commissionBani).toBe(commissionFor(5800, 300)); expect(cr.commissionBani).toBe(174);
    // customer can read it, including the audit of who fiscalized
    const mine = await c.get('/api/public/orders');
    expect(mine.body.orders[0].status).toBe('DELIVERED');
  });

  it('beach cash order waits for staff confirmation; cash collection marks it paid; commission is created on delivery', async () => {
    const c = new Client(ctx);
    const menu = await c.scan('SUNBED', '24');
    const lemonade = productByName(menu, 'Limonadă cu mentă');
    const r = await c.post('/api/public/checkout', { items: [{ productId: lemonade.id, quantity: 1 }], paymentMethod: 'CASH_ON_DELIVERY', idempotencyKey: 'idem-cash-0001' });
    let o = r.body.order;
    expect(o.status).toBe('PLACED'); expect(o.paymentStatus).toBe('UNPAID');
    const waiter = new Client(ctx); await waiter.loginDemo('waiter');
    o = (await waiter.post(`/api/staff/orders/${o.id}/accept`)).body.order; expect(o.status).toBe('CONFIRMED');
    o = (await waiter.post(`/api/staff/orders/${o.id}/ready`)).body.order; expect(o.status).toBe('READY');
    o = (await waiter.post(`/api/staff/orders/${o.id}/delivered`)).body.order; expect(o.status).toBe('DELIVERED');
    let cr = await prisma.commissionRecord.findUniqueOrThrow({ where: { orderId: o.id } });
    expect(cr.eligible).toBe(false); expect(cr.reason).toBe('Neplătită');
    o = (await waiter.post(`/api/staff/orders/${o.id}/collect`, { method: 'CASH_ON_DELIVERY' })).body.order;
    expect(o.paymentStatus).toBe('PAID');
    cr = await prisma.commissionRecord.findUniqueOrThrow({ where: { orderId: o.id } });
    expect(cr.eligible).toBe(true); expect(cr.commissionBani).toBe(commissionFor(1600, 300));
    expect(await prisma.payment.count({ where: { orderId: o.id, provider: 'cash', status: 'PAID' } })).toBe(1);
  });

  it('pay-later restaurant order is auto-confirmed; beach zone does not allow pay-later', async () => {
    const c = new Client(ctx);
    const menu = await c.scan('TABLE', '9');
    const esp = productByName(menu, 'Espresso');
    const r = await c.post('/api/public/checkout', { items: [{ productId: esp.id, quantity: 1 }], paymentMethod: 'PAY_LATER', idempotencyKey: 'idem-later-1' });
    expect(r.body.order.status).toBe('CONFIRMED');
    const b = new Client(ctx); const bm = await b.scan('SUNBED', '1');
    const r2 = await b.post('/api/public/checkout', { items: [{ productId: productByName(bm, 'Espresso').id, quantity: 1 }], paymentMethod: 'PAY_LATER', idempotencyKey: 'idem-later-2' });
    expect(r2.status).toBe(400); expect(r2.body.error).toBe('PAYMENT_METHOD_NOT_ALLOWED');
  });

  it('cancellation refunds online payments in full and excludes the order from commissions; partial refunds reduce the base', async () => {
    const c = new Client(ctx);
    const menu = await c.scan('TABLE', '11');
    const burger = productByName(menu, 'Burger Albatros');
    const doneness = burger.modifierGroups.find((g: any) => g.name === 'Preparare').options[0].id;
    const r = await c.post('/api/public/checkout', { items: [{ productId: burger.id, quantity: 2, modifierOptionIds: [doneness] }], paymentMethod: 'CARD_ONLINE', idempotencyKey: 'idem-cancel-1' });
    let o = (await c.post(`/api/public/payments/${r.body.order.payment.id}/simulate`, { outcome: 'SUCCESS' })).body.order;
    const manager = new Client(ctx); await manager.loginDemo('manager');
    o = (await manager.post(`/api/staff/orders/${o.id}/cancel`, { reason: 'Clientul a plecat' })).body.order;
    expect(o.status).toBe('CANCELLED'); expect(o.paymentStatus).toBe('REFUNDED'); expect(o.refundedBani).toBe(8800);
    const cr = await prisma.commissionRecord.findUniqueOrThrow({ where: { orderId: o.id } });
    expect(cr.eligible).toBe(false); expect(cr.commissionBani).toBe(0);
    // partial refund on a delivered order
    const c2 = new Client(ctx); const m2 = await c2.scan('TABLE', '13');
    const r2 = await c2.post('/api/public/checkout', { items: [{ productId: productByName(m2, 'Papanași').id, quantity: 2 }], paymentMethod: 'CARD_ONLINE', idempotencyKey: 'idem-partial-1' });
    let o2 = (await c2.post(`/api/public/payments/${r2.body.order.payment.id}/simulate`, { outcome: 'SUCCESS' })).body.order;
    o2 = (await manager.post(`/api/staff/orders/${o2.id}/ready`)).body.order;
    o2 = (await manager.post(`/api/staff/orders/${o2.id}/delivered`)).body.order;
    expect((await manager.post(`/api/staff/orders/${o2.id}/refund`, { amountBani: 99999, reason: 'prea mult' })).status).toBe(400);
    o2 = (await manager.post(`/api/staff/orders/${o2.id}/refund`, { amountBani: 2600, reason: 'Un papanaș lipsă' })).body.order;
    expect(o2.paymentStatus).toBe('PARTIALLY_REFUNDED'); expect(o2.refundedBani).toBe(2600);
    const cr2 = await prisma.commissionRecord.findUniqueOrThrow({ where: { orderId: o2.id } });
    expect(cr2.eligible).toBe(true); expect(cr2.baseAmountBani).toBe(2600); expect(cr2.commissionBani).toBe(78);
  });

  it('customer cannot order when ordering is paused, and sees the reason in the menu', async () => {
    const tenant = await prisma.tenant.findFirstOrThrow({ where: { isDemo: true } });
    await prisma.tenant.update({ where: { id: tenant.id }, data: { settings: { orderingPaused: true, pausedMessage: 'Revenim în 10 minute' } } });
    const c = new Client(ctx);
    const menu = await c.scan('TABLE', '2');
    expect(menu.ordering.open).toBe(false); expect(menu.ordering.reason).toBe('Revenim în 10 minute');
    const r = await c.post('/api/public/checkout', { items: [{ productId: productByName(menu, 'Espresso').id, quantity: 1 }], paymentMethod: 'PAY_LATER', idempotencyKey: 'idem-paused-1' });
    expect(r.status).toBe(409); expect(r.body.error).toBe('ORDERING_CLOSED');
    await prisma.tenant.update({ where: { id: tenant.id }, data: { settings: { orderingPaused: false } } });
  });
});

describe('Real-time synchronisation', () => {
  it('staff and the customer receive the same order events over websockets', async () => {
    const c = new Client(ctx);
    const menu = await c.scan('TABLE', '14');
    const bar = new Client(ctx); await bar.loginDemo('bar');
    const staffEvents: any[] = []; const customerEvents: any[] = [];
    const s1 = bar.socket({}); const s2 = c.socket({ sessionToken: c.session });
    await Promise.all([new Promise((res) => s1.on('ready', res)), new Promise((res) => s2.on('ready', res))]);
    s1.on('event', (e) => staffEvents.push(e)); s2.on('event', (e) => customerEvents.push(e));
    const r = await c.post('/api/public/checkout', { items: [{ productId: productByName(menu, 'Mojito').id, quantity: 1 }], paymentMethod: 'PAY_LATER', idempotencyKey: 'idem-rt-1' });
    await waitFor(() => staffEvents.find((e) => e.type === 'order.created' && e.order.id === r.body.order.id));
    await waitFor(() => customerEvents.find((e) => e.type === 'order.created'));
    const task = r.body.order.tasks[0];
    await bar.post(`/api/staff/tasks/${task.id}/start`);
    const upd = await waitFor(() => customerEvents.find((e) => e.type === 'order.updated' && e.order.status === 'PREPARING'));
    expect(upd.order.tasks[0].status).toBe('IN_PROGRESS');
    s1.close(); s2.close();
  });
  it('rejects websocket connections without valid credentials', async () => {
    const c = new Client(ctx);
    const s = c.socket({ sessionToken: 'invalid-token-value' });
    const err = await new Promise<Error>((res) => s.on('connect_error', res));
    expect(err.message).toMatch(/invalid session|unauthorized/);
    s.close();
  });
});

describe('Service requests', () => {
  it('customer request reaches staff; duplicate open request is rejected', async () => {
    const c = new Client(ctx); await c.scan('TABLE', '15');
    const r = await c.post('/api/public/service-requests', { type: 'CALL_WAITER' });
    expect(r.status).toBe(201);
    expect((await c.post('/api/public/service-requests', { type: 'CALL_WAITER' })).status).toBe(409);
    const waiter = new Client(ctx); await waiter.loginDemo('waiter');
    const list = await waiter.get('/api/staff/service-requests');
    const mine = list.body.requests.find((x: any) => x.id === r.body.request.id);
    expect(mine.location.display).toBe('Restaurant – Masa 15');
    expect((await waiter.post(`/api/staff/service-requests/${mine.id}/resolve`)).body.request.status).toBe('RESOLVED');
  });
});
