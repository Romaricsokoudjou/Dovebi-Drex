import { and, asc, desc, eq, gt, ilike, inArray, isNotNull, or, sql } from 'drizzle-orm';
import { cache } from 'react';
import { db, schema } from '@/db';
import { getCur } from '@/components/ui';
import { liveCampaign } from './settings';
import { withCampaign } from '@/lib/shared';

export type Cat = typeof schema.categories.$inferSelect;
export type Product = typeof schema.products.$inferSelect;

export const getTree = cache(async () => {
  const cats = await db.select().from(schema.categories).orderBy(asc(schema.categories.position));
  const byId = new Map(cats.map(c => [c.id, c]));
  const kids = new Map<string, Cat[]>();
  for (const c of cats) { const k = c.parentId || '_'; if (!kids.has(k)) kids.set(k, []); kids.get(k)!.push(c); }
  const hidden = (id: string): boolean => { let c = byId.get(id); while (c) { if (c.hidden) return true; c = c.parentId ? byId.get(c.parentId) : undefined; } return false; };
  const path = (id: string) => { const a: Cat[] = []; let c = byId.get(id); while (c) { a.unshift(c); c = c.parentId ? byId.get(c.parentId) : undefined; } return a; };
  const children = (id: string | null) => (kids.get(id || '_') || []).filter(c => !c.hidden);
  const descendants = (id: string) => { const out = [id]; for (let i = 0; i < out.length; i++) for (const k of kids.get(out[i]) || []) if (!k.hidden) out.push(k.id); return out; };
  const icon = (id: string) => path(id)[0]?.icon || 'phone';
  return { cats, byId, children, path, descendants, hidden, icon };
});

/* Chaque visiteur ne voit que les produits vendus dans sa zone monétaire (liste vide = toutes les zones). */
export const activeProducts = cache(async () => {
  const t = await getTree(), z = await getCur();
  const [ps, camp] = await Promise.all([db.select().from(schema.products).where(eq(schema.products.active, true)).orderBy(desc(schema.products.pointsCents)), liveCampaign()]);
  return ps.filter(p => t.byId.has(p.categoryId) && !t.hidden(p.categoryId) && (!p.zones.length || p.zones.includes(z))).map(p => withCampaign(p, camp, t.path(p.categoryId)[0]?.id));
});
export async function productsIn(catId: string) { const t = await getTree(), ids = new Set(t.descendants(catId)); return (await activeProducts()).filter(p => ids.has(p.categoryId)); }
export async function countsByCategory() {
  const t = await getTree(), ps = await activeProducts(), n = new Map<string, number>();
  for (const p of ps) for (const c of t.path(p.categoryId)) n.set(c.id, (n.get(c.id) || 0) + 1);
  return n;
}
export async function productBySlug(slug: string) { const [p] = await db.select().from(schema.products).where(and(eq(schema.products.slug, slug), eq(schema.products.active, true))); if (!p) return null; const [t, camp] = await Promise.all([getTree(), liveCampaign()]); return withCampaign(p, camp, t.path(p.categoryId)[0]?.id); }
export async function searchProducts(q: string) {
  const toks = q.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').split(/\s+/).filter(Boolean).slice(0, 6);
  if (!toks.length) return [];
  const all = await activeProducts(), t = await getTree();
  const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  return all.map(p => { const hay = norm([p.name, p.brand, p.model, t.path(p.categoryId).map(c => c.name).join(' '), p.specs.map(s => s[1]).join(' ')].join(' ')); let s = 0; for (const k of toks) { if (!hay.includes(k)) return [p, 0] as const; s += norm(p.name).includes(k) ? 3 : 1; } return [p, s] as const; })
    .filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).map(x => x[0]);
}
export const promoProducts = async () => (await activeProducts()).filter(p => p.oldPriceXaf && p.oldPriceXaf > p.priceXaf);
export { and, eq, gt, ilike, inArray, isNotNull, or, sql };
