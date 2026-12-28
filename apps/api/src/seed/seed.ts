import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import type { PrismaClient } from '@prisma/client';
import { commissionFor } from '@albatros/shared';
import { hashPassword } from '../lib/auth.js';
import { secureToken } from '../lib/ids.js';
import { apiRoot } from '../config.js';
import { localParts } from '../lib/time.js';
import { CATEGORIES, DEMO_STAFF, PLATFORM_ADMIN, PRODUCTS } from './data.js';

/* deterministic PRNG so the historical statistics look the same after every reset */
function mulberry32(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const cid = () => `s${randomBytes(10).toString('base64url')}`;

export interface Credentials { platformAdmin: { email: string; password: string }; staff: { email: string; password: string; role: string; name: string }[] }
const credPath = path.resolve(apiRoot, '../../data/credentials.json');

export function loadOrCreateCredentials(): Credentials {
  if (fs.existsSync(credPath)) return JSON.parse(fs.readFileSync(credPath, 'utf8')) as Credentials;
  const gen = () => randomBytes(9).toString('base64url');
  const creds: Credentials = {
    platformAdmin: { email: PLATFORM_ADMIN.email, password: process.env.PLATFORM_ADMIN_PASSWORD || gen() },
    staff: DEMO_STAFF.map((s) => ({ email: s.email, password: gen(), role: s.role, name: s.name })),
  };
  fs.mkdirSync(path.dirname(credPath), { recursive: true });
  fs.writeFileSync(credPath, JSON.stringify(creds, null, 2), { mode: 0o600 });
  return creds;
}

export async function ensurePlatformAdmin(prisma: PrismaClient, creds: Credentials) {
  const existing = await prisma.user.findUnique({ where: { email: creds.platformAdmin.email } });
  if (existing) return existing;
  return prisma.user.create({ data: { email: creds.platformAdmin.email, name: PLATFORM_ADMIN.name, role: 'PLATFORM_ADMIN', passwordHash: await hashPassword(creds.platformAdmin.password), isDemo: false } });
}

export async function seedDemoTenant(prisma: PrismaClient, opts: { historyDays?: number } = {}) {
  const creds = loadOrCreateCredentials();
  await ensurePlatformAdmin(prisma, creds);
  const historyDays = opts.historyDays ?? 30;
  const rnd = mulberry32(20260601);

  const tenant = await prisma.tenant.create({
    data: {
      slug: 'albatros', name: 'Albatros', logoText: 'Albatros', tagline: 'Restaurant & Plajă · Călărași', isDemo: true,
      brandColor: '#0B2545', accentColor: '#13A89E', commissionBps: 300,
      settings: { orderingPaused: false, pausedMessage: '', minOrderBani: 0, serviceRequestsEnabled: true, enforceOpeningHours: false },
    },
  });
  const T = tenant.id;

  // staff (fixed demo passwords from the credentials file)
  for (const s of DEMO_STAFF) {
    const c = creds.staff.find((x) => x.email === s.email)!;
    await prisma.user.create({ data: { tenantId: T, email: s.email, name: s.name, role: s.role, isDemo: true, passwordHash: await hashPassword(c.password) } });
  }
  const staff = await prisma.user.findMany({ where: { tenantId: T } });
  const waiter = staff.find((u) => u.role === 'WAITER')!;
  const runner = staff.find((u) => u.role === 'RUNNER')!;
  const manager = staff.find((u) => u.role === 'MANAGER')!;

  // stations
  const bar = await prisma.station.create({ data: { tenantId: T, name: 'Bar', kind: 'BAR', sortOrder: 0 } });
  const kitchen = await prisma.station.create({ data: { tenantId: T, name: 'Bucătărie', kind: 'KITCHEN', sortOrder: 1 } });
  await prisma.station.create({ data: { tenantId: T, name: 'Pizzerie', kind: 'PIZZA', sortOrder: 2, active: false } });
  await prisma.station.create({ data: { tenantId: T, name: 'Grătar', kind: 'GRILL', sortOrder: 3, active: false } });

  // zones
  const ALL = ['APPLE_PAY', 'GOOGLE_PAY', 'CARD_ONLINE', 'CASH_ON_DELIVERY', 'CARD_ON_DELIVERY', 'PAY_LATER'] as const;
  const BEACH = ['APPLE_PAY', 'GOOGLE_PAY', 'CARD_ONLINE', 'CASH_ON_DELIVERY', 'CARD_ON_DELIVERY'] as const;
  const zRest = await prisma.zone.create({ data: { tenantId: T, name: 'Restaurant', kind: 'RESTAURANT', sortOrder: 0, paymentMethods: [...ALL], estimatedPrepMinutes: 20 } });
  const zTer = await prisma.zone.create({ data: { tenantId: T, name: 'Terasă', kind: 'TERRACE', sortOrder: 1, paymentMethods: [...ALL], estimatedPrepMinutes: 20 } });
  const zBeach = await prisma.zone.create({ data: { tenantId: T, name: 'Plajă', kind: 'BEACH', sortOrder: 2, paymentMethods: [...BEACH], cashRequiresConfirmation: true, estimatedPrepMinutes: 25 } });
  const zVip = await prisma.zone.create({ data: { tenantId: T, name: 'Zona VIP', kind: 'VIP', sortOrder: 3, paymentMethods: [...ALL], estimatedPrepMinutes: 15 } });

  // locations
  const locData: { zoneId: string; type: 'TABLE' | 'TERRACE_TABLE' | 'SUNBED' | 'UMBRELLA' | 'VIP'; label: string; sortOrder: number }[] = [];
  for (let i = 1; i <= 20; i++) locData.push({ zoneId: zRest.id, type: 'TABLE', label: String(i), sortOrder: i });
  for (let i = 1; i <= 10; i++) locData.push({ zoneId: zTer.id, type: 'TERRACE_TABLE', label: `T${i}`, sortOrder: i });
  for (let i = 1; i <= 60; i++) locData.push({ zoneId: zBeach.id, type: 'SUNBED', label: String(i), sortOrder: i });
  for (let i = 1; i <= 20; i++) locData.push({ zoneId: zBeach.id, type: 'UMBRELLA', label: `U${i}`, sortOrder: 100 + i });
  for (let i = 1; i <= 4; i++) locData.push({ zoneId: zVip.id, type: 'VIP', label: `V${i}`, sortOrder: i });
  await prisma.location.createMany({ data: locData.map((l) => ({ ...l, tenantId: T, token: secureToken() })) });
  const locations = await prisma.location.findMany({ where: { tenantId: T } });

  // categories + products
  const catIds = new Map<string, string>();
  for (const [i, c] of CATEGORIES.entries()) {
    const cat = await prisma.category.create({ data: { tenantId: T, name: c.name, icon: c.icon, sortOrder: i } });
    catIds.set(c.key, cat.id);
  }
  const prodIds = new Map<string, string>();
  for (const [i, p] of PRODUCTS.entries()) {
    const prod = await prisma.product.create({
      data: {
        tenantId: T, categoryId: catIds.get(p.category)!, stationId: p.station === 'BAR' ? bar.id : kitchen.id, name: p.name, description: p.desc,
        priceBani: p.price, promoPriceBani: p.promo ?? null, imageUrl: `/img/products/${p.key}.svg`, allergens: p.allergens ?? [], tags: p.tags ?? [],
        portion: p.portion ?? null, prepMinutes: p.prep ?? 10, sortOrder: i,
        modifierGroups: { create: (p.modifiers ?? []).map((g, gi) => ({ name: g.name, required: !!g.required, minSelect: g.min ?? 0, maxSelect: g.max ?? 1, sortOrder: gi, options: { create: g.options.map((o, oi) => ({ name: o.name, priceBani: o.price, sortOrder: oi })) } })) },
        availability: p.notOnBeach ? { create: [{ zoneId: zBeach.id, available: false }] } : undefined,
      },
    });
    prodIds.set(p.key, prod.id);
  }
  for (const p of PRODUCTS) {
    for (const r of p.recommends ?? []) {
      if (prodIds.has(r)) await prisma.productRecommendation.create({ data: { productId: prodIds.get(p.key)!, recommendedId: prodIds.get(r)! } });
    }
  }
  const products = await prisma.product.findMany({ where: { tenantId: T }, include: { modifierGroups: { include: { options: true } } } });
  const byKey = new Map(PRODUCTS.map((p) => [p.key, p]));
  const prodByName = new Map(products.map((p) => [p.name, p]));

  /* ---------------- historical orders (isSeed = true) ---------------- */
  const now = new Date();
  const todayParts = localParts(now);
  const methods = ['APPLE_PAY', 'GOOGLE_PAY', 'CARD_ONLINE', 'CASH_ON_DELIVERY', 'CARD_ON_DELIVERY', 'PAY_LATER'] as const;
  const pick = <T,>(arr: readonly T[]) => arr[Math.floor(rnd() * arr.length)]!;
  const weightedProduct = (beach: boolean) => {
    const pool = PRODUCTS.filter((p) => !(beach && p.notOnBeach));
    const total = pool.reduce((s, p) => s + p.popularity, 0);
    let r = rnd() * total;
    for (const p of pool) { r -= p.popularity; if (r <= 0) return p; }
    return pool[pool.length - 1]!;
  };

  let counter = 0;
  const orderRows: object[] = [];
  const itemRows: object[] = [];
  const modRows: object[] = [];
  const taskRows: object[] = [];
  const payRows: object[] = [];
  const refundRows: object[] = [];
  const fiscalRows: object[] = [];
  const commissionRows: object[] = [];

  for (let d = historyDays - 1; d >= 0; d--) {
    const dayStart = new Date(now.getTime() - d * 86400_000);
    const dow = localParts(dayStart).weekday;
    const weekend = dow === 0 || dow === 6;
    const perDay = Math.round((weekend ? 48 : 30) * (0.8 + rnd() * 0.5));
    for (let k = 0; k < perDay; k++) {
      // hour distribution: beach 10–18, restaurant lunch 12–15 & dinner 18–22
      const beach = rnd() < 0.45;
      const hour = beach ? 10 + Math.floor(rnd() * 9) : rnd() < 0.45 ? 12 + Math.floor(rnd() * 3) : 18 + Math.floor(rnd() * 5);
      const minute = Math.floor(rnd() * 60);
      const base = new Date(dayStart); // local date of dayStart
      const { date } = localParts(base);
      const placedAt = new Date(`${date}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00+0${localParts(base).hour - new Date(base).getUTCHours() === 3 || (new Date(base).getUTCHours() + 3) % 24 === localParts(base).hour ? 3 : 2}:00`);
      if (d === 0 && (placedAt > now || hour >= todayParts.hour)) continue; // only earlier-today history
      const zone = beach ? zBeach : rnd() < 0.15 ? zVip : rnd() < 0.35 ? zTer : zRest;
      const locs = locations.filter((l) => l.zoneId === zone.id);
      const loc = pick(locs);
      const method = beach ? pick(methods.filter((m) => m !== 'PAY_LATER')) : pick(methods);
      const online = ['APPLE_PAY', 'GOOGLE_PAY', 'CARD_ONLINE'].includes(method);

      const nItems = 1 + Math.floor(rnd() * 3) + (rnd() < 0.25 ? 1 : 0);
      const chosen: { p: (typeof PRODUCTS)[number]; qty: number }[] = [];
      for (let i = 0; i < nItems; i++) chosen.push({ p: weightedProduct(beach), qty: rnd() < 0.3 ? 2 : 1 });

      const roll = rnd();
      const status = roll < 0.93 ? 'DELIVERED' : 'CANCELLED';
      const orderId = cid();
      counter += 1;
      const confirmedAt = new Date(placedAt.getTime() + (online ? 20_000 : 60_000 + rnd() * 120_000));
      const prepMin = 6 + rnd() * 18;
      const readyAt = new Date(confirmedAt.getTime() + prepMin * 60_000);
      const deliveredAt = new Date(readyAt.getTime() + (2 + rnd() * 7) * 60_000);
      const cancelledAt = new Date(confirmedAt.getTime() + rnd() * 300_000);

      let subtotal = 0;
      const stationsUsed = new Map<string, string>();
      const taskIdFor = (stationId: string) => {
        if (!stationsUsed.has(stationId)) {
          const id = cid();
          stationsUsed.set(stationId, id);
          const st = stationId === bar.id ? bar : kitchen;
          taskRows.push({ id, tenantId: T, orderId, stationId, stationName: st.name, stationKind: st.kind, status: status === 'DELIVERED' ? 'READY' : 'CANCELLED', startedAt: status === 'DELIVERED' ? confirmedAt : null, readyAt: status === 'DELIVERED' ? readyAt : null, createdAt: placedAt });
        }
        return stationsUsed.get(stationId)!;
      };
      for (const c of chosen) {
        const prod = prodByName.get(c.p.name)!;
        const unit = prod.promoPriceBani ?? prod.priceBani;
        const itemId = cid();
        let modTotal = 0;
        for (const g of prod.modifierGroups) {
          if (g.required || rnd() < 0.3) {
            const o = pick(g.options);
            modRows.push({ id: cid(), orderItemId: itemId, groupName: g.name, optionName: o.name, priceBani: o.priceBani });
            modTotal += o.priceBani;
          }
        }
        const line = (unit + modTotal) * c.qty;
        subtotal += line;
        const stationId = prod.stationId!;
        itemRows.push({ id: itemId, orderId, productId: prod.id, productName: prod.name, unitPriceBani: unit, quantity: c.qty, modifiersTotalBani: modTotal, lineTotalBani: line, stationId, stationName: stationId === bar.id ? 'Bar' : 'Bucătărie', prepTaskId: taskIdFor(stationId), status: status === 'DELIVERED' ? 'READY' : 'CANCELLED', readyAt: status === 'DELIVERED' ? readyAt : null });
      }

      const paid = status === 'DELIVERED';
      let refunded = 0;
      let paymentStatus: string = paid ? 'PAID' : online ? 'REFUNDED' : 'UNPAID';
      const paymentId = cid();
      if (paid || online) {
        payRows.push({ id: paymentId, tenantId: T, orderId, provider: online ? 'simulated' : method === 'CASH_ON_DELIVERY' || method === 'PAY_LATER' ? 'cash' : 'pos-terminal', method: method === 'PAY_LATER' ? 'CASH_ON_DELIVERY' : method, status: paid ? 'PAID' : 'REFUNDED', amountBani: subtotal, refundedBani: paid ? 0 : subtotal, providerRef: online ? `sim_${randomBytes(6).toString('hex')}` : null, confirmedByUserId: online ? null : waiter.id, createdAt: paid ? deliveredAt : placedAt, updatedAt: paid ? deliveredAt : cancelledAt });
        if (!paid) { refunded = subtotal; refundRows.push({ id: cid(), tenantId: T, paymentId, orderId, amountBani: subtotal, reason: 'Anulare comandă', createdByUserId: manager.id, createdAt: cancelledAt }); }
      }
      // ~3% partial refunds on delivered orders (e.g. a missing item)
      if (paid && rnd() < 0.03 && chosen.length > 1) {
        const first = chosen[0]!; const unit = prodByName.get(first.p.name)!.priceBani;
        refunded = Math.min(unit, subtotal - 100);
        refundRows.push({ id: cid(), tenantId: T, paymentId, orderId, amountBani: refunded, reason: 'Produs lipsă din comandă', createdByUserId: manager.id, createdAt: new Date(deliveredAt.getTime() + 600_000) });
        paymentStatus = 'PARTIALLY_REFUNDED';
        const p = payRows[payRows.length - 1] as { refundedBani: number; status: string };
        p.refundedBani = refunded; p.status = 'PARTIALLY_REFUNDED';
      }

      const fiscal = paid && rnd() < 0.9;
      if (fiscal) fiscalRows.push({ id: cid(), tenantId: T, orderId, receiptRef: `BF-${String(100000 + counter)}`, confirmedByUserId: waiter.id, confirmedByName: waiter.name, confirmedAt: new Date(deliveredAt.getTime() + 120_000) });

      const rateBps = 300;
      const baseAmt = paid ? subtotal - refunded : 0;
      commissionRows.push({ id: cid(), tenantId: T, orderId, baseAmountBani: baseAmt, rateBps, commissionBani: paid ? commissionFor(baseAmt, rateBps) : 0, eligible: paid && baseAmt > 0, reason: paid ? null : 'Comandă anulată', periodMonth: localParts(paid ? deliveredAt : placedAt).date.slice(0, 7), createdAt: paid ? deliveredAt : cancelledAt, updatedAt: paid ? deliveredAt : cancelledAt });

      orderRows.push({
        id: orderId, tenantId: T, number: counter, zoneId: zone.id, zoneName: zone.name, zoneKind: zone.kind, locationId: loc.id, locationType: loc.type, locationLabel: loc.label,
        status, paymentMethod: method, paymentStatus, fiscalStatus: fiscal ? 'MANUAL' : 'NONE', subtotalBani: subtotal, totalBani: subtotal, refundedBani: refunded,
        note: rnd() < 0.1 ? pick(['Fără ceapă, vă rog', 'Aduceți și tacâmuri extra', 'Suntem lângă bar', 'Copilul vrea paiul separat']) : null,
        priority: zone.kind === 'VIP' ? 1 : 0, isSeed: true, commissionRateBps: rateBps, cancelReason: status === 'CANCELLED' ? pick(['Clientul a renunțat', 'Produs indisponibil', 'Comandă duplicată']) : null,
        assignedRunnerId: status === 'DELIVERED' ? (rnd() < 0.6 ? runner.id : waiter.id) : null,
        placedAt, confirmedAt, preparingAt: status === 'DELIVERED' ? confirmedAt : null, readyAt: status === 'DELIVERED' ? readyAt : null, deliveringAt: status === 'DELIVERED' ? readyAt : null,
        deliveredAt: status === 'DELIVERED' ? deliveredAt : null, cancelledAt: status === 'CANCELLED' ? cancelledAt : null, createdAt: placedAt, updatedAt: status === 'DELIVERED' ? deliveredAt : cancelledAt,
      });
    }
  }

  await prisma.$transaction(async (tx) => {
    await tx.order.createMany({ data: orderRows as never });
    await tx.prepTask.createMany({ data: taskRows as never });
    await tx.orderItem.createMany({ data: itemRows as never });
    await tx.orderItemModifier.createMany({ data: modRows as never });
    await tx.payment.createMany({ data: payRows as never });
    await tx.refund.createMany({ data: refundRows as never });
    await tx.fiscalRecord.createMany({ data: fiscalRows as never });
    await tx.commissionRecord.createMany({ data: commissionRows as never });
    await tx.orderCounter.create({ data: { tenantId: T, value: counter } });
    await tx.auditLog.create({ data: { tenantId: T, actorName: 'system', action: 'demo.seed', entityType: 'Tenant', entityId: T, meta: { orders: counter, products: products.length } } });
  }, { timeout: 60_000 });

  return { tenantId: T, orders: counter, products: products.length, locations: locations.length, credentials: creds, byKey };
}
