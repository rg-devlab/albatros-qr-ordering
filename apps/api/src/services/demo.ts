import { prisma } from '../db.js';
import { seedDemoTenant } from '../seed/seed.js';
import { emitToTenant } from '../realtime/io.js';

/**
 * Resets ONLY the demo tenant: deletes everything that belongs to it (cascade) and re-seeds the same
 * deterministic dataset, so the presentation can be repeated from a clean state.
 */
export async function resetDemoData() {
  const tenant = await prisma.tenant.findFirst({ where: { isDemo: true } });
  if (tenant) {
    await prisma.$transaction([
      prisma.user.deleteMany({ where: { tenantId: tenant.id } }),
      prisma.tenant.delete({ where: { id: tenant.id } }),
    ]);
  }
  const result = await seedDemoTenant(prisma);
  emitToTenant(result.tenantId, { type: 'menu.updated' });
  return { ok: true, tenantId: result.tenantId, orders: result.orders, products: result.products, locations: result.locations };
}
