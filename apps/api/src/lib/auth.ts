import type { FastifyReply, FastifyRequest } from 'fastify';
import bcrypt from 'bcryptjs';
import type { AuthUser, UserRole } from '@albatros/shared';
import { forbidden, unauthorized } from './errors.js';
import { config } from '../config.js';
import { prisma } from '../db.js';

declare module 'fastify' {
  interface FastifyRequest {
    authUser: AuthUser | null;
  }
}
declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: { sub: string; role: UserRole; tenantId: string | null };
  }
}

export const hashPassword = (pw: string) => bcrypt.hash(pw, 10);
export const verifyPassword = (pw: string, hash: string) => bcrypt.compare(pw, hash);

export function extractToken(req: FastifyRequest): string | null {
  const cookie = req.cookies?.[config.cookieName];
  if (cookie) return cookie;
  const h = req.headers.authorization;
  if (h?.startsWith('Bearer ')) return h.slice(7);
  return null;
}

/** Loads the user from the JWT (cookie or bearer) and verifies the account is still active. */
export async function loadUser(req: FastifyRequest): Promise<AuthUser | null> {
  const token = extractToken(req);
  if (!token) return null;
  try {
    const payload = req.server.jwt.verify<{ sub: string; role: UserRole; tenantId: string | null }>(token);
    const u = await prisma.user.findUnique({ where: { id: payload.sub }, include: { tenant: { select: { status: true } } } });
    if (!u || !u.active) return null;
    if (u.tenantId && u.tenant?.status !== 'ACTIVE' && u.role !== 'PLATFORM_ADMIN') return null;
    return { id: u.id, tenantId: u.tenantId, email: u.email, name: u.name, role: u.role };
  } catch {
    return null;
  }
}

export function requireUser(req: FastifyRequest): AuthUser {
  if (!req.authUser) throw unauthorized();
  return req.authUser;
}

export function requireRole(req: FastifyRequest, roles: readonly UserRole[]): AuthUser {
  const u = requireUser(req);
  if (!roles.includes(u.role)) throw forbidden();
  return u;
}

/** Tenant staff (not platform admin): returns the user and its tenantId, never trusting client-provided tenant ids. */
export function requireTenantUser(req: FastifyRequest, roles?: readonly UserRole[]): AuthUser & { tenantId: string } {
  const u = requireUser(req);
  if (!u.tenantId) throw forbidden('Acest cont nu aparține unui restaurant');
  if (roles && !roles.includes(u.role)) throw forbidden();
  return u as AuthUser & { tenantId: string };
}

export function setSessionCookie(reply: FastifyReply, token: string, secure: boolean) {
  reply.setCookie(config.cookieName, token, {
    path: '/', httpOnly: true, sameSite: 'lax', secure, maxAge: config.sessionTtlHours * 3600,
  });
}
export function clearSessionCookie(reply: FastifyReply) {
  reply.clearCookie(config.cookieName, { path: '/' });
}

export const ROLES = {
  ADMIN: ['OWNER', 'MANAGER'] as const,
  STAFF: ['OWNER', 'MANAGER', 'WAITER', 'BARTENDER', 'KITCHEN', 'RUNNER'] as const,
  FULL_ORDER_VIEW: ['OWNER', 'MANAGER', 'WAITER', 'RUNNER'] as const,
  STATION: ['BARTENDER', 'KITCHEN'] as const,
  CAN_FISCALIZE: ['OWNER', 'MANAGER', 'WAITER'] as const,
  CAN_REFUND: ['OWNER', 'MANAGER'] as const,
  CAN_CANCEL: ['OWNER', 'MANAGER', 'WAITER'] as const,
  CAN_DELIVER: ['OWNER', 'MANAGER', 'WAITER', 'RUNNER'] as const,
  CAN_COLLECT_CASH: ['OWNER', 'MANAGER', 'WAITER', 'RUNNER'] as const,
  PLATFORM: ['PLATFORM_ADMIN'] as const,
};
