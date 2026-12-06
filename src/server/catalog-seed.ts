/* Catalogue de départ (rayons et produits), chargé une seule fois sur une base vide,
   depuis Gestion → Vue d'ensemble. Les modifications faites ensuite par l'équipe ne sont jamais écrasées. */
import { count } from 'drizzle-orm';
import { db, schema } from '@/db';
import type { Variant } from '@/db/schema';
import data from '../../data/catalog.json';

type C = { id: string; n: string; p: string | null; l: number; i?: string; img?: string };
type P = { id: string; c: string; b: string; n: string; m: string; pr: number; co: number; old?: number | null; st: number; w: number; sp: [string, string][]; v: Variant[]; d: string; est: number; pts: number; img?: string[]; vimg?: Record<string, string[]>; z?: string[] };
const D = data as unknown as { cats: C[]; products: P[] };
const chunks = <T,>(a: T[], n: number) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));

export async function catalogEmpty() { const [{ n }] = await db.select({ n: count() }).from(schema.categories); return Number(n) === 0; }
export async function importStarterCatalog() {
  if (!(await catalogEmpty())) return { cats: 0, products: 0 };
  // les rayons parents d'abord (ordre du fichier), par paquets
  for (const part of chunks(D.cats.map((c, pos) => ({ id: c.id, name: c.n, parentId: c.p, level: c.l, icon: c.i || null, image: c.img || null, position: pos })), 150))
    await db.insert(schema.categories).values(part).onConflictDoNothing();
  for (const part of chunks(D.products.map(p => ({ slug: p.id, categoryId: p.c, brand: p.b, name: p.n, model: p.m, description: p.d, specs: p.sp, variants: p.v, images: p.img || [], variantImages: p.vimg || {}, zones: p.z || [], priceXaf: p.pr, oldPriceXaf: p.old ?? null, costXaf: p.co, costEstimated: !!p.est, pointsCents: Math.round(p.pts * 100), stock: p.st, warrantyMonths: p.w })), 40))
    await db.insert(schema.products).values(part).onConflictDoNothing();
  return { cats: D.cats.length, products: D.products.length };
}
