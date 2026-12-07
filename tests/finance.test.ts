import { test } from 'node:test';
import assert from 'node:assert/strict';
process.env.DATABASE_URL = 'pglite:';
process.env.AUTH_SECRET = 'test-secret-test-secret-test-secret-123';
import { eq } from 'drizzle-orm';
import { getDb, schema } from '../src/db';
import { onOrderPaid, markDelivered, releaseDue, reverseOrder, transferPoints, requestWithdrawal, processWithdrawal, activatePro, weeklyCloseAll, FinanceError } from '../src/server/finance';
import { DEFAULT_PLAN, mondayISO, PT, networkCents } from '../src/lib/shared';

const db = getDb();
const W = async (id: string) => (await db.select().from(schema.wallets).where(eq(schema.wallets.userId, id)))[0];
async function user(id: string, code: string, sponsorId: string | null, kind: 'client' | 'dist' | 'pro' = 'dist') {
  await db.insert(schema.users).values({ id, email: id + '@x.com', passwordHash: 'x', name: id, code, sponsorId, partnerAt: kind === 'client' ? null : new Date(), proAt: kind === 'pro' ? new Date() : null });
  await db.insert(schema.wallets).values({ userId: id, weekStart: mondayISO() });
}

test('format POINT à deux décimales', () => { assert.equal(PT(0), 'PT 0,00'); assert.equal(PT(125), 'PT 1,25'); assert.equal(PT(12575), 'PT 125,75'); assert.equal(PT(125075), 'PT 1 250,75'); });
test('réseau Pro : 1,5 / 1 / 0,5 % du prix de vente', () => { assert.equal(networkCents(550000, 1, DEFAULT_PLAN), 1500); assert.equal(networkCents(550000, 2, DEFAULT_PLAN), 1000); assert.equal(networkCents(550000, 3, DEFAULT_PLAN), 500); assert.equal(networkCents(550000, 4, DEFAULT_PLAN), 0); });

test('cycle complet : points, réseau Pro, livraison, clôture, transfert, retrait, remboursement', async () => {
  const { migrate } = await import('drizzle-orm/pglite/migrator');
  await migrate(db as never, { migrationsFolder: './drizzle' });
  await db.insert(schema.categories).values({ id: 'c', name: 'C', level: 1 });
  const [p] = await db.insert(schema.products).values({ slug: 'x', categoryId: 'c', brand: 'B', name: 'Produit', priceXaf: 550000, costXaf: 500000, pointsCents: 3000, stock: 5 }).returning();
  await user('R', 'DREX0001', null, 'pro');          // racine
  await user('A', 'DREAAAAA', 'R', 'pro');           // G3 du vendeur
  await user('B', 'DREBBBBB', 'A', 'dist');          // G2, non Pro : rien
  await user('C', 'DRECCCCC', 'B', 'pro');           // G1 du vendeur
  await user('S', 'DRESSSSS', 'C', 'dist');          // vendeur
  await user('D', 'DREDDDDD', null, 'client');       // acheteur
  const plan = { ...DEFAULT_PLAN };
  const order = (id: string) => db.insert(schema.orders).values({ id, ref: 'DVT-' + id, userId: 'D', buyerName: 'D', buyerEmail: 'd@x.com', buyerPhone: '1', buyerCountry: 'FR', subtotalXaf: 550000, totalXaf: 550000, payMethod: 'stripe', affiliateId: 'S', pointsCents: 3000,
    items: [{ productId: p.id, slug: 'x', name: 'Produit', sel: {}, qty: 1, unitXaf: 550000, costXaf: 500000, pointsCents: 3000 }] });
  await order('o1');
  await db.transaction(tx => onOrderPaid(tx, 'o1', plan));
  await db.transaction(tx => onOrderPaid(tx, 'o1', plan));            // second appel : aucun double crédit
  assert.equal((await W('S')).pendingCents, 3000);                     // points fixes du produit
  assert.equal((await W('C')).pendingCents, 1500);                     // Pro G1 : 1,5 % de 550 000 F = 15 $
  assert.equal((await W('B')).pendingCents, 0);                        // G2 non certifié
  assert.equal((await W('A')).pendingCents, 500);                      // Pro G3 : 0,5 %
  assert.equal((await W('R')).pendingCents, 0);                        // au-delà de 3 générations
  const [pp] = await db.select().from(schema.products).where(eq(schema.products.id, p.id)); assert.equal(pp.stock, 4);

  await db.transaction(tx => markDelivered(tx, 'o1', plan));
  assert.equal(await releaseDue(new Date()), 3);
  let s = await W('S'); assert.equal(s.pendingCents, 0); assert.equal(s.weekCents, 3000); assert.equal(s.earnedCents, 3000);

  // clôture : la semaine passée est convertie sur le solde disponible
  await db.update(schema.wallets).set({ weekStart: '2020-01-06' }).where(eq(schema.wallets.userId, 'S'));
  assert.ok(await weeklyCloseAll() >= 1);
  s = await W('S'); assert.equal(s.weekCents, 0); assert.equal(s.cashCents, 3000); assert.equal(s.weekStart, mondayISO());
  const cl = await db.select().from(schema.weekCloses).where(eq(schema.weekCloses.userId, 'S')); assert.equal(cl.length, 1); assert.equal(Number(cl[0].cents), 3000);

  await assert.rejects(transferPoints('S', 'DREAAAAA', 1000), /identité/);
  await db.insert(schema.kyc).values({ userId: 'S', docType: 'cni', docNumber: 'X1', expiresOn: '2099-12-31', rectoId: 'r', versoId: 'v', status: 'valide' });
  await transferPoints('S', 'DREAAAAA', 1000);
  assert.equal((await W('A')).cashCents, 1000); assert.equal((await W('S')).cashCents, 2000);
  await assert.rejects(transferPoints('S', 'DRESSSSS', 10), FinanceError);
  await assert.rejects(transferPoints('S', 'DREAAAAA', 999999), FinanceError);

  const wid = await requestWithdrawal('S', 5500, 'XAF', 'Virement', 'IBAN FR76 0000');
  assert.equal((await W('S')).cashCents, 1000); assert.equal((await W('S')).reservedCents, 1000);
  await processWithdrawal('ADMIN', wid, false, '', 'Coordonnées invalides');
  assert.equal((await W('S')).cashCents, 2000); assert.equal((await W('S')).reservedCents, 0);

  // certification Pro : prime de 2 300 F versée au parrain
  await db.transaction(tx => activatePro(tx, 'S', 'DVT-P', plan));
  const [su] = await db.select().from(schema.users).where(eq(schema.users.id, 'S')); assert.ok(su.proAt);
  assert.equal((await W('C')).cashCents, Math.round(2300 / 550 * 100));
  const [px] = await db.select().from(schema.settings).where(eq(schema.settings.key, 'pro')); assert.equal((px.value as { adminXaf: number }).adminXaf, 4200);

  // remboursement : points repris (semaine puis solde)
  await db.transaction(tx => reverseOrder(tx, 'o1', 'remboursee'));
  assert.equal((await W('S')).cashCents, 0); assert.equal((await W('S')).earnedCents, 0);
  assert.equal((await W('C')).weekCents, 0);
  const flags = await db.select().from(schema.fraudFlags); assert.ok(flags.some(f => f.kind === 'solde_negatif'));

  // auto-achat bloqué
  await db.insert(schema.orders).values({ id: 'o2', ref: 'DVT-o2', userId: 'S', buyerName: 'S', buyerEmail: 's@x.com', buyerPhone: '1', buyerCountry: 'FR', subtotalXaf: 550000, totalXaf: 550000, payMethod: 'stripe', affiliateId: 'S', pointsCents: 3000, items: [{ productId: p.id, slug: 'x', name: 'Produit', sel: {}, qty: 1, unitXaf: 550000, costXaf: 500000, pointsCents: 3000 }] });
  await db.transaction(tx => onOrderPaid(tx, 'o2', plan));
  assert.equal((await W('S')).pendingCents, 0);
});

test('recharge du solde puis achat payé avec le solde, remboursement rendu au solde', async () => {
  const { payOrderWithBalance } = await import('../src/server/finance');
  await user('T', 'DRETTTTT', null, 'dist');
  const base = { userId: 'T', buyerName: 'T', buyerEmail: 't@x.com', buyerPhone: '1', buyerCountry: 'CM', payMethod: 'cinetpay' };
  await db.insert(schema.orders).values({ ...base, id: 'r1', ref: 'DVT-r1', kind: 'recharge', items: [], subtotalXaf: 55000, totalXaf: 55000 });
  await db.transaction(tx => onOrderPaid(tx, 'r1', DEFAULT_PLAN));
  await db.transaction(tx => onOrderPaid(tx, 'r1', DEFAULT_PLAN));      // pas de double crédit
  assert.equal((await W('T')).cashCents, 10000);                          // 55 000 F = 100 $
  const [p] = await db.select().from(schema.products).limit(1);
  await db.insert(schema.orders).values({ ...base, id: 'b1', ref: 'DVT-b1', payMethod: 'solde', subtotalXaf: 27500, totalXaf: 27500, items: [{ productId: p.id, slug: p.slug, name: p.name, sel: {}, qty: 1, unitXaf: 27500, costXaf: 1, pointsCents: 0 }] });
  await payOrderWithBalance('T', 'b1');
  assert.equal((await W('T')).cashCents, 5000);
  assert.ok((await db.select().from(schema.orders).where(eq(schema.orders.id, 'b1')))[0].paidAt);
  await db.insert(schema.orders).values({ ...base, id: 'b2', ref: 'DVT-b2', payMethod: 'solde', subtotalXaf: 550000, totalXaf: 550000, items: [] });
  await assert.rejects(() => payOrderWithBalance('T', 'b2'), FinanceError);  // solde insuffisant
  await db.transaction(tx => reverseOrder(tx, 'b1', 'remboursee'));
  assert.equal((await W('T')).cashCents, 10000);
});
