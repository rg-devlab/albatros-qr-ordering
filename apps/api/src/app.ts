import Fastify, { type FastifyInstance } from 'fastify';
import cookie from '@fastify/cookie';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import jwt from '@fastify/jwt';
import multipart from '@fastify/multipart';
import rateLimit from '@fastify/rate-limit';
import fastifyStatic from '@fastify/static';
import fs from 'node:fs';
import path from 'node:path';
import { ZodError } from 'zod';
import { Prisma } from '@prisma/client';
import { config } from './config.js';
import { prisma } from './db.js';
import { AppError } from './lib/errors.js';
import { loadUser } from './lib/auth.js';
import { publicRoutes } from './routes/public.js';
import { authRoutes } from './routes/auth.js';
import { staffRoutes } from './routes/staff.js';
import { adminRoutes } from './routes/admin.js';
import { platformRoutes } from './routes/platform.js';
import { demoRoutes } from './routes/demo.js';

export async function buildApp(opts: { logger?: boolean } = {}): Promise<FastifyInstance> {
  const app = Fastify({
    logger: opts.logger === false ? false : config.isProd
      ? { level: config.logLevel }
      : { level: config.logLevel, transport: { target: 'pino-pretty', options: { translateTime: 'HH:MM:ss', ignore: 'pid,hostname' } } },
    trustProxy: config.trustProxy,
    bodyLimit: 1024 * 1024,
    disableRequestLogging: config.isProd,
  });

  await app.register(helmet, {
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
        imgSrc: ["'self'", 'data:', 'blob:'],
        connectSrc: ["'self'", 'ws:', 'wss:'],
        mediaSrc: ["'self'", 'data:'],
        frameAncestors: ["'none'"],
      },
    },
    crossOriginEmbedderPolicy: false,
    referrerPolicy: { policy: 'no-referrer' },
  });
  await app.register(cors, { origin: config.isProd ? false : true, credentials: true });
  await app.register(cookie);
  await app.register(jwt, { secret: config.jwtSecret });
  await app.register(multipart);
  await app.register(rateLimit, { global: true, max: 300, timeWindow: '1 minute', allowList: config.isTest ? ['127.0.0.1'] : [] });

  app.decorateRequest('authUser', null);
  app.addHook('preHandler', async (req) => {
    if (req.url.startsWith('/api/')) req.authUser = await loadUser(req);
  });

  app.setErrorHandler((error: unknown, req, reply) => {
    const err = error as Error & { statusCode?: number; code?: string };
    if (err instanceof AppError) {
      return reply.code(err.statusCode).send({ error: err.code, message: err.message, details: err.details });
    }
    if (err instanceof ZodError) {
      return reply.code(400).send({ error: 'VALIDATION_ERROR', message: 'Date invalide', details: err.flatten() });
    }
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      return reply.code(409).send({ error: 'CONFLICT', message: 'Înregistrare duplicată.' });
    }
    const status = (err as { statusCode?: number }).statusCode;
    if (status && status < 500) {
      return reply.code(status).send({ error: (err as { code?: string }).code ?? 'ERROR', message: err.message });
    }
    req.log.error(err);
    return reply.code(500).send({ error: 'INTERNAL', message: 'A apărut o eroare. Vă rugăm încercați din nou.' });
  });

  app.get('/api/health', async () => {
    await prisma.$queryRaw`SELECT 1`;
    return { ok: true, time: new Date().toISOString() };
  });

  await app.register(publicRoutes);
  await app.register(authRoutes);
  await app.register(staffRoutes);
  await app.register(adminRoutes);
  await app.register(platformRoutes);
  await app.register(demoRoutes);

  // Uploaded product images (validated on upload).
  fs.mkdirSync(config.uploadDir, { recursive: true });
  await app.register(fastifyStatic, { root: config.uploadDir, prefix: '/uploads/', decorateReply: false, maxAge: '7d', index: false, list: false });

  // Built SPA (production). In development Vite serves the frontend and proxies /api.
  if (fs.existsSync(path.join(config.webDist, 'index.html'))) {
    await app.register(fastifyStatic, { root: config.webDist, prefix: '/', wildcard: false, maxAge: '1h', index: false });
    const indexHtml = fs.readFileSync(path.join(config.webDist, 'index.html'));
    app.setNotFoundHandler((req, reply) => {
      if (req.url.startsWith('/api/')) return reply.code(404).send({ error: 'NOT_FOUND', message: 'Ruta nu există.' });
      return reply.header('Cache-Control', 'no-cache').type('text/html').send(indexHtml);
    });
  }

  return app;
}
