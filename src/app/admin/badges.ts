import { and, count, eq, inArray, lte } from 'drizzle-orm';
import { db, schema } from '@/db';
export async function badges() {
  const [[sup], [kyc], [ord], [wd], [fr], [stk]] = await Promise.all([
    db.select({ n: count() }).from(schema.suppliers).where(eq(schema.suppliers.status, 'en_attente')),
    db.select({ n: count() }).from(schema.kyc).where(eq(schema.kyc.status, 'en_attente')),
    db.select({ n: count() }).from(schema.orders).where(inArray(schema.orders.status, ['payee', 'rdv_a_fixer'])),
    db.select({ n: count() }).from(schema.withdrawals).where(eq(schema.withdrawals.status, 'en_attente')),
    db.select({ n: count() }).from(schema.fraudFlags).where(eq(schema.fraudFlags.resolved, false)),
    db.select({ n: count() }).from(schema.products).where(and(eq(schema.products.active, true), lte(schema.products.stock, 0))),
  ]);
  return { '/admin/fournisseurs': Number(sup.n), '/admin/identites': Number(kyc.n), '/admin/commandes': Number(ord.n), '/admin/retraits': Number(wd.n), '/admin/fraude': Number(fr.n), '/admin/produits': Number(stk.n) } as Record<string, number>;
}
