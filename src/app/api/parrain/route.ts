import { eq } from 'drizzle-orm';
import { db, schema } from '@/db';
import { limited } from '@/server/rate';
import { clientIp } from '@/server/util';
/* Retourne le prénom et l'initiale du nom du parrain, sans autre donnée personnelle. */
export async function GET(req: Request) {
  const code = (new URL(req.url).searchParams.get('code') || '').trim().toUpperCase();
  if (await limited('parrain:' + await clientIp(), 60, 600)) return Response.json({ error: 'trop' }, { status: 429 });
  if (!/^DRE[A-Z0-9]{5}$/.test(code)) return Response.json({});
  const [u] = await db.select({ f: schema.users.firstName, l: schema.users.lastName, n: schema.users.name, b: schema.users.blocked }).from(schema.users).where(eq(schema.users.code, code));
  if (!u || u.b) return Response.json({});
  const first = u.f || u.n.split(' ')[0], last = u.l || u.n.split(' ').slice(1).join(' ');
  return Response.json({ name: `${first}${last ? ' ' + last[0].toUpperCase() + '.' : ''}` }, { headers: { 'Cache-Control': 'no-store' } });
}
