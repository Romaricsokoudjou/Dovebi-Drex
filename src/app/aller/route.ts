import { and, eq } from 'drizzle-orm';
import { db, schema } from '@/db';
import { parseProductRef } from '@/lib/shared';
import { baseUrl } from '@/server/util';
/* Recherche : un identifiant produit (DV-10001 ou 10001) ouvre directement la fiche du produit. */
export async function GET(req: Request) {
  const q = (new URL(req.url).searchParams.get('q') || '').trim().slice(0, 80), id = parseProductRef(q);
  if (id) { const [p] = await db.select({ slug: schema.products.slug }).from(schema.products).where(and(eq(schema.products.id, id), eq(schema.products.active, true))); if (p) return Response.redirect(`${baseUrl()}/produit/${p.slug}`, 303); }
  return Response.redirect(`${baseUrl()}/recherche${q ? '?q=' + encodeURIComponent(q) : ''}`, 303);
}
