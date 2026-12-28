import type { Tx } from '../db.js';
import { prisma } from '../db.js';

export interface Actor { id: string | null; name: string; tenantId: string | null }

export async function audit(
  tx: Tx | typeof prisma,
  actor: Actor,
  action: string,
  entityType: string,
  entityId: string | null,
  meta: Record<string, unknown> = {},
  tenantId: string | null = actor.tenantId,
) {
  await tx.auditLog.create({
    data: { tenantId, userId: actor.id, actorName: actor.name, action, entityType, entityId, meta: meta as object },
  });
}
