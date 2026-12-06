import { sql } from 'drizzle-orm';
import { db, schema } from '@/db';

/** Retourne true si la limite est dépassée (fenêtre glissante simple, stockée en base). */
export async function limited(key: string, max: number, windowSec: number) {
  const now = new Date();
  const r = await db.insert(schema.rateLimits).values({ key, count: 1, windowStart: now })
    .onConflictDoUpdate({ target: schema.rateLimits.key, set: {
      count: sql`case when ${schema.rateLimits.windowStart} < ${new Date(now.getTime() - windowSec * 1000)} then 1 else ${schema.rateLimits.count} + 1 end`,
      windowStart: sql`case when ${schema.rateLimits.windowStart} < ${new Date(now.getTime() - windowSec * 1000)} then ${now} else ${schema.rateLimits.windowStart} end` } })
    .returning({ count: schema.rateLimits.count });
  return (r[0]?.count || 0) > max;
}
