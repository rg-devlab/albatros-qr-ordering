import type { CartItemInput } from '@albatros/shared';
import { prisma } from '../db.js';
import { badRequest } from '../lib/errors.js';

export interface PricedModifier { groupName: string; optionName: string; priceBani: number }
export interface PricedItem {
  productId: string; productName: string; unitPriceBani: number; quantity: number; modifiersTotalBani: number;
  lineTotalBani: number; note: string | null; stationId: string | null; stationName: string | null; modifiers: PricedModifier[];
}
export interface Quote { items: PricedItem[]; subtotalBani: number; totalBani: number }

/**
 * Server-side pricing: looks up every product/modifier from the database for the given tenant + zone and
 * recomputes all amounts. Client-provided prices are never used.
 */
export async function priceCart(tenantId: string, zoneId: string, items: CartItemInput[]): Promise<Quote> {
  const ids = [...new Set(items.map((i) => i.productId))];
  const products = await prisma.product.findMany({
    where: { id: { in: ids }, tenantId, archived: false },
    include: {
      availability: { where: { zoneId } },
      station: { select: { id: true, name: true, active: true } },
      modifierGroups: { include: { options: true } },
    },
  });
  const byId = new Map(products.map((p) => [p.id, p]));

  const priced: PricedItem[] = [];
  for (const item of items) {
    const p = byId.get(item.productId);
    if (!p) throw badRequest('Un produs din coș nu mai există.', 'PRODUCT_NOT_FOUND', { productId: item.productId });
    if (!p.active) throw badRequest(`„${p.name}” nu este disponibil momentan.`, 'PRODUCT_UNAVAILABLE', { productId: p.id });
    if (p.availability.length > 0 && !p.availability[0]!.available) {
      throw badRequest(`„${p.name}” nu este disponibil în această zonă.`, 'PRODUCT_UNAVAILABLE_IN_ZONE', { productId: p.id });
    }
    const unit = p.promoPriceBani ?? p.priceBani;

    const chosen = new Set(item.modifierOptionIds);
    const modifiers: PricedModifier[] = [];
    let modTotal = 0;
    for (const g of p.modifierGroups) {
      const picked = g.options.filter((o) => chosen.has(o.id));
      for (const o of picked) {
        if (!o.active) throw badRequest(`Opțiunea „${o.name}” nu mai este disponibilă.`, 'MODIFIER_UNAVAILABLE');
        chosen.delete(o.id);
      }
      if (g.required && picked.length < Math.max(1, g.minSelect)) {
        throw badRequest(`Alegeți o opțiune pentru „${g.name}” la ${p.name}.`, 'MODIFIER_REQUIRED', { groupId: g.id });
      }
      if (picked.length < g.minSelect || picked.length > g.maxSelect) {
        throw badRequest(`Selecție invalidă pentru „${g.name}”.`, 'MODIFIER_COUNT', { groupId: g.id });
      }
      for (const o of picked) {
        modifiers.push({ groupName: g.name, optionName: o.name, priceBani: o.priceBani });
        modTotal += o.priceBani;
      }
    }
    if (chosen.size > 0) throw badRequest('Opțiuni necunoscute pentru produs.', 'MODIFIER_UNKNOWN');

    const lineTotal = (unit + modTotal) * item.quantity;
    priced.push({
      productId: p.id, productName: p.name, unitPriceBani: unit, quantity: item.quantity, modifiersTotalBani: modTotal,
      lineTotalBani: lineTotal, note: item.note?.trim() || null,
      stationId: p.station?.active ? p.station.id : null, stationName: p.station?.active ? p.station.name : null, modifiers,
    });
  }
  const subtotal = priced.reduce((s, i) => s + i.lineTotalBani, 0);
  return { items: priced, subtotalBani: subtotal, totalBani: subtotal };
}
