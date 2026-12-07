import { desc, eq } from 'drizzle-orm';
import { db, schema } from '@/db';
import { currentUser } from '@/server/auth';
import { getPlan, getSite, getStats } from '@/server/settings';
import { weekCents } from '@/server/finance';
import { redirect } from 'next/navigation';
import { usdLocal, type Currency } from '@/lib/shared';
export async function me() {
  const u = await currentUser(); if (!u) redirect('/connexion');
  const [[w], plan, site, stats] = await Promise.all([db.select().from(schema.wallets).where(eq(schema.wallets.userId, u.id)), getPlan(), getSite(), getStats()]);
  const wallet = w || { userId: u.id, availableCents: 0, pendingCents: 0, cashCents: 0, reservedCents: 0, volumeCents: 0, ownVolumeCents: 0, earnedCents: 0, weekStart: null, weekCents: 0, updatedAt: new Date() };
  const cur = u.currency as Currency, local = (usdCents: number) => usdLocal(usdCents, cur);
  const partner = !!u.partnerAt, pro = !!u.proAt;
  return { u, w: wallet, plan, site, stats, cur, local, partner, pro, week: weekCents(wallet) };
}
export const ledgerOf = (id: string, n = 200) => db.select().from(schema.ledger).where(eq(schema.ledger.userId, id)).orderBy(desc(schema.ledger.id)).limit(n);
export const LABEL: Record<string, string> = { commission: 'Vente', commission_reseau: 'Réseau', liberation: 'Points validés', annulation: 'Annulation', cloture: 'Clôture hebdomadaire', conversion: 'Conversion', transfert_envoye: 'Transfert envoyé', transfert_recu: 'Transfert reçu', retrait: 'Retrait', retrait_annule: 'Retrait annulé', prime_parrainage: 'Prime de parrainage', ajustement: 'Ajustement', recharge: 'Recharge du solde', achat: 'Achat payé avec le solde' };
