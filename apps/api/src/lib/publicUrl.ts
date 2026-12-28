import type { FastifyRequest } from 'fastify';
import { config } from '../config.js';

export function publicBaseUrl(req: FastifyRequest): string {
  if (config.publicUrl) return config.publicUrl;
  const proto = (req.headers['x-forwarded-proto'] as string | undefined)?.split(',')[0]?.trim() || req.protocol;
  const host = (req.headers['x-forwarded-host'] as string | undefined)?.split(',')[0]?.trim() || req.headers.host || `${config.host}:${config.port}`;
  return `${proto}://${host}`;
}
