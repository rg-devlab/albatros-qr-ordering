import { prisma } from '../db.js';
import { startOfLocalDay } from '../lib/time.js';
import { config } from '../config.js';

const TZ = config.timezone;

export async function tenantOverview(tenantId: string) {
  const now = new Date();
  const todayStart = startOfLocalDay(now);
  const d30 = new Date(todayStart.getTime() - 29 * 86400_000);

  const [todayOrders, activeCount, byHour, byDay, byZone, popular, prepTimes, byMethod] = await Promise.all([
    prisma.order.findMany({ where: { tenantId, placedAt: { gte: todayStart } }, select: { status: true, totalBani: true, refundedBani: true, paymentStatus: true, paymentMethod: true, isSeed: true, zoneKind: true } }),
    prisma.order.count({ where: { tenantId, status: { in: ['PLACED', 'CONFIRMED', 'PREPARING', 'READY', 'DELIVERING'] } } }),
    prisma.$queryRaw<{ hour: number; sales: bigint; orders: bigint }[]>`
      SELECT EXTRACT(HOUR FROM (("placedAt" AT TIME ZONE 'UTC') AT TIME ZONE ${TZ}))::int AS hour, COALESCE(SUM("totalBani" - "refundedBani"),0)::bigint AS sales, COUNT(*)::bigint AS orders
      FROM "Order" WHERE "tenantId" = ${tenantId} AND "status" = 'DELIVERED' AND "placedAt" >= ${d30}
      GROUP BY 1 ORDER BY 1`,
    prisma.$queryRaw<{ day: string; sales: bigint; orders: bigint; seed: boolean }[]>`
      SELECT to_char(("placedAt" AT TIME ZONE 'UTC') AT TIME ZONE ${TZ}, 'YYYY-MM-DD') AS day, COALESCE(SUM("totalBani" - "refundedBani"),0)::bigint AS sales, COUNT(*)::bigint AS orders, "isSeed" AS seed
      FROM "Order" WHERE "tenantId" = ${tenantId} AND "status" = 'DELIVERED' AND "placedAt" >= ${d30}
      GROUP BY 1, 4 ORDER BY 1`,
    prisma.$queryRaw<{ zone: string; kind: string; sales: bigint; orders: bigint }[]>`
      SELECT "zoneName" AS zone, "zoneKind"::text AS kind, COALESCE(SUM("totalBani" - "refundedBani"),0)::bigint AS sales, COUNT(*)::bigint AS orders
      FROM "Order" WHERE "tenantId" = ${tenantId} AND "status" = 'DELIVERED' AND "placedAt" >= ${d30}
      GROUP BY 1, 2 ORDER BY 3 DESC`,
    prisma.$queryRaw<{ name: string; qty: bigint; sales: bigint }[]>`
      SELECT oi."productName" AS name, SUM(oi."quantity")::bigint AS qty, SUM(oi."lineTotalBani")::bigint AS sales
      FROM "OrderItem" oi JOIN "Order" o ON o.id = oi."orderId"
      WHERE o."tenantId" = ${tenantId} AND o."status" = 'DELIVERED' AND o."placedAt" >= ${d30}
      GROUP BY 1 ORDER BY 2 DESC LIMIT 10`,
    prisma.$queryRaw<{ prep: number | null; delivery: number | null }[]>`
      SELECT AVG(EXTRACT(EPOCH FROM ("readyAt" - COALESCE("confirmedAt","placedAt"))))::float AS prep,
             AVG(EXTRACT(EPOCH FROM ("deliveredAt" - "readyAt")))::float AS delivery
      FROM "Order" WHERE "tenantId" = ${tenantId} AND "status" = 'DELIVERED' AND "placedAt" >= ${d30} AND "readyAt" IS NOT NULL`,
    prisma.$queryRaw<{ online: boolean; sales: bigint; orders: bigint }[]>`
      SELECT ("paymentMethod" IN ('APPLE_PAY','GOOGLE_PAY','CARD_ONLINE')) AS online, COALESCE(SUM("totalBani" - "refundedBani"),0)::bigint AS sales, COUNT(*)::bigint AS orders
      FROM "Order" WHERE "tenantId" = ${tenantId} AND "status" = 'DELIVERED' AND "placedAt" >= ${d30}
      GROUP BY 1`,
  ]);

  const delivered = todayOrders.filter((o) => o.status === 'DELIVERED');
  const sum = (rows: typeof todayOrders) => rows.reduce((s, o) => s + o.totalBani - o.refundedBani, 0);
  const online = (m: string) => ['APPLE_PAY', 'GOOGLE_PAY', 'CARD_ONLINE'].includes(m);
  const n = (v: bigint | number | null | undefined) => Number(v ?? 0);

  return {
    generatedAt: now.toISOString(),
    today: {
      salesBani: sum(delivered),
      liveSalesBani: sum(delivered.filter((o) => !o.isSeed)),
      seedSalesBani: sum(delivered.filter((o) => o.isSeed)),
      orders: todayOrders.length,
      liveOrders: todayOrders.filter((o) => !o.isSeed).length,
      completed: delivered.length,
      cancelled: todayOrders.filter((o) => o.status === 'CANCELLED').length,
      active: activeCount,
      avgOrderBani: delivered.length ? Math.round(sum(delivered) / delivered.length) : 0,
      onlineSalesBani: sum(delivered.filter((o) => online(o.paymentMethod))),
      cashSalesBani: sum(delivered.filter((o) => !online(o.paymentMethod))),
      restaurantSalesBani: sum(delivered.filter((o) => o.zoneKind !== 'BEACH')),
      beachSalesBani: sum(delivered.filter((o) => o.zoneKind === 'BEACH')),
    },
    last30: {
      avgPrepSeconds: prepTimes[0]?.prep ? Math.round(prepTimes[0].prep) : null,
      avgDeliverySeconds: prepTimes[0]?.delivery ? Math.round(prepTimes[0].delivery) : null,
      byHour: byHour.map((r) => ({ hour: r.hour, salesBani: n(r.sales), orders: n(r.orders) })),
      byDay: byDay.map((r) => ({ day: r.day, salesBani: n(r.sales), orders: n(r.orders), seed: r.seed })),
      byZone: byZone.map((r) => ({ zone: r.zone, kind: r.kind, salesBani: n(r.sales), orders: n(r.orders) })),
      popular: popular.map((r) => ({ name: r.name, qty: n(r.qty), salesBani: n(r.sales) })),
      byPaymentType: byMethod.map((r) => ({ online: r.online, salesBani: n(r.sales), orders: n(r.orders) })),
    },
  };
}

export async function platformOverview() {
  const tenants = await prisma.tenant.findMany({ orderBy: { createdAt: 'asc' } });
  const rows = await prisma.$queryRaw<{ tenantId: string; month: string; eligible: bigint; gmv: bigint; commission: bigint }[]>`
    SELECT "tenantId", "periodMonth" AS month, COUNT(*) FILTER (WHERE eligible)::bigint AS eligible,
           COALESCE(SUM("baseAmountBani") FILTER (WHERE eligible),0)::bigint AS gmv, COALESCE(SUM("commissionBani"),0)::bigint AS commission
    FROM "CommissionRecord" GROUP BY 1, 2 ORDER BY 2 DESC`;
  const extra = await prisma.$queryRaw<{ tenantId: string; month: string; cancelled: bigint; refunded: bigint; delivered: bigint }[]>`
    SELECT "tenantId", to_char((COALESCE("deliveredAt","cancelledAt","placedAt") AT TIME ZONE 'UTC') AT TIME ZONE ${TZ}, 'YYYY-MM') AS month,
           COUNT(*) FILTER (WHERE status = 'CANCELLED')::bigint AS cancelled,
           COALESCE(SUM("refundedBani"),0)::bigint AS refunded,
           COUNT(*) FILTER (WHERE status = 'DELIVERED')::bigint AS delivered
    FROM "Order" GROUP BY 1, 2`;
  const n = (v: bigint | number | null | undefined) => Number(v ?? 0);
  const months = new Map<string, { month: string; tenantId: string; eligibleOrders: number; gmvBani: number; commissionBani: number; cancelled: number; refundedBani: number; delivered: number }>();
  const key = (t: string, m: string) => `${t}|${m}`;
  for (const r of rows) months.set(key(r.tenantId, r.month), { month: r.month, tenantId: r.tenantId, eligibleOrders: n(r.eligible), gmvBani: n(r.gmv), commissionBani: n(r.commission), cancelled: 0, refundedBani: 0, delivered: 0 });
  for (const r of extra) {
    const k = key(r.tenantId, r.month);
    const m = months.get(k) ?? { month: r.month, tenantId: r.tenantId, eligibleOrders: 0, gmvBani: 0, commissionBani: 0, cancelled: 0, refundedBani: 0, delivered: 0 };
    m.cancelled = n(r.cancelled); m.refundedBani = n(r.refunded); m.delivered = n(r.delivered);
    months.set(k, m);
  }
  const settlements = [...months.values()].sort((a, b) => b.month.localeCompare(a.month));
  return {
    tenants: tenants.map((t) => {
      const mine = settlements.filter((s) => s.tenantId === t.id);
      return {
        id: t.id, slug: t.slug, name: t.name, status: t.status, commissionBps: t.commissionBps, commissionFreeUntil: t.commissionFreeUntil?.toISOString() ?? null,
        logoText: t.logoText, brandColor: t.brandColor, accentColor: t.accentColor, tagline: t.tagline, isDemo: t.isDemo, createdAt: t.createdAt.toISOString(),
        totals: {
          eligibleOrders: mine.reduce((s, m) => s + m.eligibleOrders, 0), gmvBani: mine.reduce((s, m) => s + m.gmvBani, 0),
          commissionBani: mine.reduce((s, m) => s + m.commissionBani, 0), cancelled: mine.reduce((s, m) => s + m.cancelled, 0), refundedBani: mine.reduce((s, m) => s + m.refundedBani, 0),
        },
      };
    }),
    settlements,
  };
}

export async function commissionRows(tenantId: string, month: string) {
  const rows = await prisma.commissionRecord.findMany({
    where: { tenantId, periodMonth: month },
    include: { order: { select: { number: true, placedAt: true, deliveredAt: true, status: true, paymentStatus: true, paymentMethod: true, totalBani: true, refundedBani: true, zoneName: true, locationLabel: true, isSeed: true } } },
    orderBy: { order: { placedAt: 'asc' } },
  });
  return rows.map((r) => ({
    orderId: r.orderId, number: r.order.number, placedAt: r.order.placedAt.toISOString(), deliveredAt: r.order.deliveredAt?.toISOString() ?? null,
    status: r.order.status, paymentStatus: r.order.paymentStatus, paymentMethod: r.order.paymentMethod, zone: r.order.zoneName, location: r.order.locationLabel,
    totalBani: r.order.totalBani, refundedBani: r.order.refundedBani, baseAmountBani: r.baseAmountBani, rateBps: r.rateBps, commissionBani: r.commissionBani,
    eligible: r.eligible, reason: r.reason, isSeed: r.order.isSeed,
  }));
}
