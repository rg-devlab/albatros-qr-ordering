import type { Server as HttpServer } from 'node:http';
import { Server, type Socket } from 'socket.io';
import type { FastifyInstance } from 'fastify';
import type { StaffEvent, UserRole } from '@albatros/shared';
import { config } from '../config.js';
import { prisma } from '../db.js';

let io: Server | null = null;

function parseCookie(header: string | undefined, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return null;
}

export function setupRealtime(httpServer: HttpServer, app: FastifyInstance) {
  io = new Server(httpServer, {
    path: '/socket.io',
    cors: config.isProd ? undefined : { origin: true, credentials: true },
    serveClient: false,
    pingInterval: 20000,
    pingTimeout: 20000,
  });

  io.use(async (socket: Socket, next) => {
    try {
      const auth = (socket.handshake.auth ?? {}) as { sessionToken?: string };
      // Customer: anonymous session token → joins only its own session room
      if (auth.sessionToken && typeof auth.sessionToken === 'string') {
        const s = await prisma.customerSession.findUnique({ where: { token: auth.sessionToken }, select: { id: true, tenantId: true } });
        if (!s) return next(new Error('invalid session'));
        socket.data.kind = 'customer';
        socket.data.sessionId = s.id;
        socket.data.tenantId = s.tenantId;
        return next();
      }
      // Staff: JWT cookie (same-origin) or bearer token in auth
      const bearer = (socket.handshake.auth as { token?: string }).token;
      const token = bearer || parseCookie(socket.handshake.headers.cookie, config.cookieName);
      if (!token) return next(new Error('unauthorized'));
      const payload = app.jwt.verify<{ sub: string; role: UserRole; tenantId: string | null }>(token);
      const user = await prisma.user.findUnique({ where: { id: payload.sub }, select: { id: true, active: true, tenantId: true, role: true } });
      if (!user || !user.active) return next(new Error('unauthorized'));
      socket.data.kind = 'staff';
      socket.data.userId = user.id;
      socket.data.tenantId = user.tenantId;
      socket.data.role = user.role;
      return next();
    } catch {
      return next(new Error('unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    // Rooms are derived from verified identity only — clients cannot choose rooms.
    if (socket.data.kind === 'customer') {
      socket.join(`session:${socket.data.sessionId}`);
    } else if (socket.data.kind === 'staff' && socket.data.tenantId) {
      socket.join(`tenant:${socket.data.tenantId}`);
    } else if (socket.data.kind === 'staff' && socket.data.role === 'PLATFORM_ADMIN') {
      socket.join('platform');
    }
    socket.emit('ready', { kind: socket.data.kind });
  });

  return io;
}

export function emitToTenant(tenantId: string, event: StaffEvent) {
  io?.to(`tenant:${tenantId}`).emit('event', event);
}
export function emitToSession(sessionId: string | null | undefined, event: StaffEvent) {
  if (sessionId) io?.to(`session:${sessionId}`).emit('event', event);
}
export function emitToPlatform(event: { type: string; [k: string]: unknown }) {
  io?.to('platform').emit('event', event);
}
export function getIo() { return io; }
