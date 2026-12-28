import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

const here = path.dirname(fileURLToPath(import.meta.url));
// src/ in dev (tsx) or dist/ (esbuild bundle); both are directly under apps/api
export const apiRoot = path.resolve(here, '..');
// .env next to the api package (works from any cwd); real env vars always win
dotenv.config({ path: path.resolve(apiRoot, '.env') });

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(4100),
  HOST: z.string().default('127.0.0.1'),
  DATABASE_URL: z.string().min(1),
  TEST_DATABASE_URL: z.string().optional(),
  JWT_SECRET: z.string().min(16),
  PUBLIC_URL: z.string().optional().default(''),
  UPLOAD_DIR: z.string().default('../../data/uploads'),
  WEB_DIST: z.string().default('../web/dist'),
  DEMO_MODE: z.enum(['true', 'false']).default('false'),
  TRUST_PROXY: z.enum(['true', 'false']).default('true'),
  LOG_LEVEL: z.string().default('info'),
});

const parsed = schema.parse(process.env);

export const config = {
  env: parsed.NODE_ENV,
  isProd: parsed.NODE_ENV === 'production',
  isTest: parsed.NODE_ENV === 'test',
  port: parsed.PORT,
  host: parsed.HOST,
  databaseUrl: parsed.NODE_ENV === 'test' && parsed.TEST_DATABASE_URL ? parsed.TEST_DATABASE_URL : parsed.DATABASE_URL,
  jwtSecret: parsed.JWT_SECRET,
  publicUrl: parsed.PUBLIC_URL.replace(/\/$/, ''),
  uploadDir: path.resolve(apiRoot, parsed.UPLOAD_DIR),
  webDist: path.resolve(apiRoot, parsed.WEB_DIST),
  demoMode: parsed.DEMO_MODE === 'true',
  trustProxy: parsed.TRUST_PROXY === 'true',
  logLevel: parsed.LOG_LEVEL,
  timezone: 'Europe/Bucharest',
  cookieName: 'albatros_session',
  sessionTtlHours: 14,
};
