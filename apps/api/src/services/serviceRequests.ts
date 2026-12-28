import type { ServiceRequestType } from '@albatros/shared';
import { prisma } from '../db.js';
import { conflict, forbidden, notFound } from '../lib/errors.js';
import { audit } from '../lib/audit.js';
import { emitToSession, emitToTenant } from '../realtime/io.js';
import { serviceRequestInclude, toServiceRequestView } from './serialize.js';
import { parseSettings } from './settings.js';
import { CUSTOMER_ACTOR, type StaffCtx } from './orders.js';

export async function createServiceRequest(sessionToken: string, type: ServiceRequestType, note?: string) {
  const session = await prisma.customerSession.findUnique({ where: { token: sessionToken }, include: { tenant: true } });
  if (!session) throw forbidden();
  if (!parseSettings(session.tenant.settings).serviceRequestsEnabled) throw conflict('Solicitările către personal sunt dezactivate.');
  const open = await prisma.serviceRequest.findFirst({ where: { sessionId: session.id, type, status: { not: 'RESOLVED' } } });
  if (open) throw conflict('Aveți deja o solicitare în curs. Un coleg ajunge imediat.');
  const r = await prisma.serviceRequest.create({
    data: { tenantId: session.tenantId, locationId: session.locationId, sessionId: session.id, type, note: note?.trim() || null },
    include: serviceRequestInclude,
  });
  await audit(prisma, CUSTOMER_ACTOR(session.id), 'service_request.create', 'ServiceRequest', r.id, { type }, session.tenantId);
  const view = toServiceRequestView(r);
  emitToTenant(session.tenantId, { type: 'service_request.created', request: view });
  emitToSession(session.id, { type: 'service_request.created', request: view });
  return view;
}

export async function updateServiceRequest(u: StaffCtx, id: string, status: 'ACKNOWLEDGED' | 'RESOLVED') {
  const r = await prisma.serviceRequest.findFirst({ where: { id, tenantId: u.tenantId } });
  if (!r) throw notFound();
  const updated = await prisma.serviceRequest.update({
    where: { id },
    data: { status, handledByUserId: u.id, ...(status === 'ACKNOWLEDGED' ? { acknowledgedAt: new Date() } : { resolvedAt: new Date() }) },
    include: serviceRequestInclude,
  });
  await audit(prisma, { id: u.id, name: u.name, tenantId: u.tenantId }, `service_request.${status.toLowerCase()}`, 'ServiceRequest', id);
  const view = toServiceRequestView(updated);
  emitToTenant(u.tenantId, { type: 'service_request.updated', request: view });
  emitToSession(updated.sessionId, { type: 'service_request.updated', request: view });
  return view;
}
