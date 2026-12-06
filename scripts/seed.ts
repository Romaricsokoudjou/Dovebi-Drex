import 'dotenv/config';
import fs from 'node:fs';
import bcrypt from 'bcryptjs';
import { count, eq } from 'drizzle-orm';
import { getDb, schema } from '../src/db';
import { DEFAULT_PLAN, DEFAULT_SITE, mondayISO, ROOT_CODE } from '../src/lib/shared';

type C = { id: string; n: string; p: string | null; l: number; i?: string; img?: string };
type P = { id: string; c: string; b: string; n: string; m: string; pr: number; co: number; old?: number | null; st: number; w: number; sp: [string, string][]; v: { k: string; o: ([string, number] | [string, number, number])[] }[]; d: string; est: number; pts: number; img?: string[]; vimg?: Record<string, string[]>; z?: string[] };

async function main() {
  const db = getDb();
  const data = JSON.parse(fs.readFileSync('./data/catalog.json', 'utf8')) as { cats: C[]; products: P[] };
  for (const [k, v] of [['site', DEFAULT_SITE], ['plan', DEFAULT_PLAN], ['stats', { totalCents: 0 }]] as const)
    await db.insert(schema.settings).values({ key: k, value: v }).onConflictDoNothing();
  const [{ n }] = await db.select({ n: count() }).from(schema.categories);
  const fresh = Number(n) === 0;   // le catalogue de départ n'est chargé qu'une seule fois : les modifications de l'administration ne sont jamais écrasées
  let pos = 0;
  if (fresh) for (const c of data.cats) await db.insert(schema.categories).values({ id: c.id, name: c.n, parentId: c.p, level: c.l, icon: c.i || null, image: c.img || null, position: pos++ }).onConflictDoNothing();
  if (!fresh) console.log('Catalogue déjà présent : conservé tel quel.');
  else if (process.argv.includes('--sans-produits')) console.log('Produits ignorés.');
  else for (const p of data.products) await db.insert(schema.products).values({ slug: p.id, categoryId: p.c, brand: p.b, name: p.n, model: p.m, description: p.d, specs: p.sp, variants: p.v, images: p.img || [], variantImages: p.vimg || {}, zones: p.z || [], priceXaf: p.pr, oldPriceXaf: p.old ?? null, costXaf: p.co, costEstimated: !!p.est, pointsCents: Math.round(p.pts * 100), stock: p.st, warrantyMonths: p.w }).onConflictDoNothing();
  const email = (process.env.ADMIN_EMAIL || '').toLowerCase(), pass = process.env.ADMIN_PASSWORD || '';
  if (email && pass) {
    const [ex] = await db.select().from(schema.users).where(eq(schema.users.email, email));
    const [root] = await db.select().from(schema.users).where(eq(schema.users.code, ROOT_CODE));
    if (ex && !root) { await db.update(schema.users).set({ code: ROOT_CODE, partnerAt: ex.partnerAt || new Date(), proAt: ex.proAt || new Date(), role: 'superadmin' }).where(eq(schema.users.id, ex.id)); console.log('Compte racine DREX0001 attribué à', email); }
    if (!ex) {
      const id = crypto.randomUUID();
      await db.insert(schema.users).values({ id, email, passwordHash: await bcrypt.hash(pass, 12), name: process.env.ADMIN_NAME || 'Direction Dolvebi', firstName: (process.env.ADMIN_NAME || 'Direction Dolvebi').split(' ')[0], lastName: (process.env.ADMIN_NAME || 'Direction Dolvebi').split(' ').slice(1).join(' '), code: ROOT_CODE, role: 'superadmin', emailVerifiedAt: new Date(), partnerAt: new Date(), proAt: new Date(), currency: 'XAF', country: 'Cameroun' });
      await db.insert(schema.wallets).values({ userId: id, weekStart: mondayISO() });
      console.log('Super administrateur créé :', email, '· identifiant', ROOT_CODE);
    }
  } else console.log('ADMIN_EMAIL / ADMIN_PASSWORD absents : aucun administrateur créé.');
  console.log(`Catalogue : ${data.cats.length} catégories, ${data.products.length} produits.`);
  process.exit(0);
}
main().catch(e => { console.error(e); process.exit(1); });
