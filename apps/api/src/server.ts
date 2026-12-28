import { buildApp } from './app.js';
import { config } from './config.js';
import { prisma } from './db.js';
import { setupRealtime } from './realtime/io.js';

const app = await buildApp();
setupRealtime(app.server, app);

await app.listen({ port: config.port, host: config.host });
app.log.info(`Albatros API listening on http://${config.host}:${config.port} (${config.env})`);

const shutdown = async (signal: string) => {
  app.log.info(`${signal} received, shutting down`);
  await app.close();
  await prisma.$disconnect();
  process.exit(0);
};
process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));
