import path from 'node:path';
import { prisma } from '../db.js';
import { apiRoot } from '../config.js';
import { seedDemoTenant } from './seed.js';
import { writeProductImages } from './images.js';

const force = process.argv.includes('--force');
const daysArg = process.argv.indexOf('--days');
const historyDays = daysArg > -1 ? Number(process.argv[daysArg + 1]) : 30;
const existing = await prisma.tenant.findFirst({ where: { isDemo: true } });
if (existing && !force) {
  console.log(`Demo tenant already present (${existing.slug}). Use --force to re-seed.`);
} else {
  if (existing) {
    await prisma.user.deleteMany({ where: { tenantId: existing.id } });
    await prisma.tenant.delete({ where: { id: existing.id } });
  }
  const r = await seedDemoTenant(prisma, { historyDays });
  const n = writeProductImages(path.resolve(apiRoot, '../web/public/img/products'));
  console.log(`Seeded tenant ${r.tenantId}: ${r.orders} historical orders, ${r.products} products, ${r.locations} locations, ${n} product images.`);
  console.log('Demo credentials are stored in data/credentials.json (not committed).');
}
await prisma.$disconnect();
