import type { MenuResponse, ProductTag } from '@albatros/shared';
import { locationDisplay } from '@albatros/shared';
import { prisma } from '../db.js';
import { notFound } from '../lib/errors.js';
import { orderingClosedReason, parseSettings } from './settings.js';

export async function resolveLocation(tenantSlug: string, token: string) {
  const location = await prisma.location.findUnique({
    where: { token },
    include: { zone: true, tenant: true },
  });
  if (!location || location.tenant.slug !== tenantSlug) throw notFound('Codul QR nu este valid.');
  return location;
}

export async function buildMenu(locationId: string, sessionToken: string): Promise<MenuResponse> {
  const location = await prisma.location.findUnique({ where: { id: locationId }, include: { zone: true, tenant: true } });
  if (!location) throw notFound();
  const { tenant, zone } = location;
  const settings = parseSettings(tenant.settings);

  const [categories, products] = await Promise.all([
    prisma.category.findMany({ where: { tenantId: tenant.id, active: true }, orderBy: { sortOrder: 'asc' } }),
    prisma.product.findMany({
      where: { tenantId: tenant.id, archived: false },
      include: {
        availability: { where: { zoneId: zone.id } },
        modifierGroups: { include: { options: { where: { active: true }, orderBy: { sortOrder: 'asc' } } }, orderBy: { sortOrder: 'asc' } },
        recommends: { select: { recommendedId: true } },
      },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    }),
  ]);

  const zoneAvailable = (p: (typeof products)[number]) => p.availability.length === 0 ? true : p.availability[0]!.available;
  const visible = products.filter((p) => zoneAvailable(p));
  const visibleIds = new Set(visible.map((p) => p.id));

  const reason = tenant.status !== 'ACTIVE'
    ? 'Restaurantul nu acceptă comenzi momentan.'
    : !location.active
      ? 'Această locație nu este activă.'
      : !zone.orderingEnabled
        ? 'Comenzile nu sunt disponibile momentan în această zonă.'
        : orderingClosedReason(settings);

  return {
    tenant: { id: tenant.id, slug: tenant.slug, name: tenant.name, logoText: tenant.logoText, tagline: tenant.tagline, brandColor: tenant.brandColor, accentColor: tenant.accentColor },
    location: { id: location.id, type: location.type, label: location.label, display: locationDisplay(zone.kind, location.type, location.label), active: location.active },
    zone: { id: zone.id, name: zone.name, kind: zone.kind, orderingEnabled: zone.orderingEnabled, paymentMethods: zone.paymentMethods, cashRequiresConfirmation: zone.cashRequiresConfirmation, estimatedPrepMinutes: zone.estimatedPrepMinutes },
    ordering: { open: reason === null, reason, minOrderBani: settings.minOrderBani, serviceRequestsEnabled: settings.serviceRequestsEnabled },
    categories: categories.map((c) => ({ id: c.id, name: c.name, icon: c.icon, sortOrder: c.sortOrder })),
    products: visible.map((p) => ({
      id: p.id, name: p.name, description: p.description, priceBani: p.priceBani, promoPriceBani: p.promoPriceBani, imageUrl: p.imageUrl,
      allergens: p.allergens, tags: p.tags as ProductTag[], portion: p.portion, categoryId: p.categoryId, available: p.active, prepMinutes: p.prepMinutes,
      modifierGroups: p.modifierGroups.map((g) => ({
        id: g.id, name: g.name, required: g.required, minSelect: g.minSelect, maxSelect: g.maxSelect,
        options: g.options.map((o) => ({ id: o.id, name: o.name, priceBani: o.priceBani })),
      })),
      recommendedIds: p.recommends.map((r) => r.recommendedId).filter((id) => visibleIds.has(id)),
    })),
    session: { token: sessionToken },
  };
}
