import { NextResponse, type NextRequest } from 'next/server';
import { and, eq, sql } from 'drizzle-orm';
import { db, schema } from '@/db';
import { baseUrl } from '@/server/util';
/* Lien affilié : aucun compte n'est demandé, le visiteur arrive directement sur la fiche produit. */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ code: string; slug: string }> }) {
  const { code, slug } = await params, C = code.toUpperCase();
  const [p] = await db.select().from(schema.products).where(eq(schema.products.slug, slug));
  if (!p) return NextResponse.redirect(baseUrl() + '/rayons');
  const [u] = /^DRE[A-Z0-9]{5}$/.test(C) ? await db.select().from(schema.users).where(eq(schema.users.code, C)) : [];
  const res = NextResponse.redirect(`${baseUrl()}/produit/${p.slug}`);
  if (u && !u.blocked) {
    await db.insert(schema.links).values({ userId: u.id, productId: p.id }).onConflictDoNothing();
    const [l] = await db.update(schema.links).set({ clicks: sql`${schema.links.clicks} + 1` }).where(and(eq(schema.links.userId, u.id), eq(schema.links.productId, p.id))).returning();
    res.cookies.set('dv_aff', `${C}:${l?.id || ''}`, { path: '/', maxAge: 30 * 86400, sameSite: 'lax', httpOnly: true, secure: (process.env.APP_URL || '').startsWith('https:') });
  }
  return res;
}
