import { db, schema } from '@/db';
type Tx = Pick<typeof db, 'insert'>;
export async function audit(actorId: string | null, action: string, target = '', details: unknown = null, ip = '', d: Tx = db) {
  await d.insert(schema.auditLogs).values({ actorId, action, target, details: details as never, ip });
}
export async function flag(kind: string, details: string, userId: string | null = null, orderId: string | null = null, d: Tx = db) {
  await d.insert(schema.fraudFlags).values({ kind, details, userId, orderId });
}
