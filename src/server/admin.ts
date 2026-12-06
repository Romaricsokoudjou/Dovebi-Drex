import { eq } from 'drizzle-orm';
import { db, schema } from '@/db';
import { getPlan } from './settings';
import { markDelivered, releaseDue, reverseOrder, onOrderPaid } from './finance';
import { audit } from './audit';
import { sendEmail, simpleEmail } from './email';
import { ORDER_STATUS } from '@/lib/shared';

const FLOW: Record<string, string[]> = {
  en_attente_paiement: ['payee', 'annulee'],
  rdv_a_fixer: ['contrat_signe', 'annulee'],
  contrat_signe: ['payee', 'annulee'],
  payee: ['en_preparation', 'expediee', 'en_livraison', 'livree', 'annulee', 'remboursee'],
  en_preparation: ['expediee', 'en_livraison', 'livree', 'annulee', 'remboursee'],
  expediee: ['en_livraison', 'livree', 'remboursee'],
  en_livraison: ['livree', 'remboursee'],
  livree: ['remboursee'],
  annulee: [], remboursee: [],
};
export const nextStatuses = (s: string) => FLOW[s] || [];

/** Changement de statut par l'administration. « Payée » manuel = paiement vérifié hors ligne (virement). */
export async function setOrderStatus(actorId: string, orderId: string, status: string, ip = '') {
  const [o] = await db.select().from(schema.orders).where(eq(schema.orders.id, orderId));
  if (!o) throw new Error('Commande introuvable');
  if (!nextStatuses(o.status).includes(status)) throw new Error(`Passage de « ${ORDER_STATUS[o.status]} » à « ${ORDER_STATUS[status]} » impossible.`);
  const plan = await getPlan();
  await db.transaction(async tx => {
    if (status === 'payee') await onOrderPaid(tx, o.id, plan);
    else if (status === 'contrat_signe') await tx.update(schema.orders).set({ status }).where(eq(schema.orders.id, o.id));
    else if (['en_preparation', 'expediee', 'en_livraison'].includes(status)) await tx.update(schema.orders).set({ status }).where(eq(schema.orders.id, o.id));
    else if (status === 'livree') await markDelivered(tx, o.id, plan);
    if (status !== 'payee') { const [x] = await tx.select({ t: schema.orders.tracking }).from(schema.orders).where(eq(schema.orders.id, o.id)); await tx.update(schema.orders).set({ tracking: { ...(x?.t || {}), steps: [...((x?.t || {}).steps || []), { st: status, d: new Date().toISOString() }] } }).where(eq(schema.orders.id, o.id)); }
    if (o.userId) await tx.insert(schema.notifications).values({ userId: o.userId, body: `Votre commande ${o.ref} : ${ORDER_STATUS[status]}.` });
    else if (status === 'annulee' || status === 'remboursee') await reverseOrder(tx, o.id, status);
    await audit(actorId, 'Statut de commande', o.ref, { de: o.status, vers: status }, ip, tx);
  });
  if (status !== 'payee') await sendEmail(o.buyerEmail, `Commande ${o.ref} : ${ORDER_STATUS[status]}`, simpleEmail(`Commande ${o.ref}`, `Le statut de votre commande est désormais : ${ORDER_STATUS[status]}.\nSuivez chaque étape : ${process.env.APP_URL || ''}/suivi/${o.ref}`));
  if (status === 'livree' && plan.releaseDays === 0) await releaseDue(new Date(), o.id);
}
export async function releaseNow(actorId: string, orderId: string) {
  await db.update(schema.commissions).set({ availableAt: new Date() }).where(eq(schema.commissions.orderId, orderId));
  const n = await releaseDue(new Date(), orderId);
  await audit(actorId, 'Commissions libérées', orderId, { n });
  return n;
}
