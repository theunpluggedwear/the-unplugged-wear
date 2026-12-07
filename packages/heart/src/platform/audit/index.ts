import 'server-only';
import { sql } from 'drizzle-orm';
import { getDb, type Transaction } from '../db/index.ts';
import { uuidv7 } from '../ids/index.ts';

export interface AuditEntry {
  actorId: string | null;
  action: string;
  entity: string;
  entityId?: string | null;
  diff: Record<string, { from: unknown; to: unknown }>;
}

export async function recordAudit(db: Transaction | ReturnType<typeof getDb>, entry: AuditEntry): Promise<void> {
  await db.execute(sql`INSERT INTO audit_logs (id, actor_id, action, entity, entity_id, diff)
    VALUES (${uuidv7()}, ${entry.actorId}, ${entry.action}, ${entry.entity}, ${entry.entityId ?? null}, ${JSON.stringify(entry.diff)}::jsonb)`);
}
