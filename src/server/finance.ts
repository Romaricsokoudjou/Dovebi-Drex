/* =====================================================================
   Moteur financier Dolvebi — exécuté exclusivement côté serveur.
   Tous les montants POINT sont en centièmes (1 PT = 1 USD = 550 FCFA).
   Chaque mouvement de solde se fait dans une transaction, sur une ligne
   de portefeuille verrouillée (SELECT … FOR UPDATE), et laisse une trace
   non modifiable dans le registre (ledger).
   ===================================================================== */
import { and, eq, gte, inArray, lte, sql } from 'drizzle-orm';
import { db, schema } from '@/db';
import { mondayISO, PT, RATE_XAF, fmt, fmt2, dDate, networkCents, type Plan } from '@/lib/shared';
import { getPlan } from './settings';
import { audit, flag } from './audit';
import { newId } from './util';

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Wallet = typeof schema.wallets.$inferSelect;

export class FinanceError extends Error {}

/* ---------- Vérification d'identité : condition pour percevoir les commissions ---------- */
export async function kycValid(userId: string, d: typeof db | Tx = db) {
  const [u] = await d.select({ role: schema.users.role }).from(schema.users).where(eq(schema.users.id, userId));
  if (u?.role === 'superadmin') return true;   // compte racine DREX0001 : aucune pièce demandée
  const [k] = await d.select().from(schema.kyc).where(eq(schema.kyc.userId, userId));
  return !!k && k.status === 'valide' && String(k.expiresOn) >= new Date().toISOString().slice(0, 10);
}
async function requireKyc(tx: Tx, userId: string) {
  if (!(await kycValid(userId, tx))) throw new FinanceError('Vérifiez votre identité (pièce officielle en cours de validité) pour transférer ou retirer vos gains.');
}

async function lockWallet(tx: Tx, userId: string): Promise<Wallet> {
  let [w] = await tx.select().from(schema.wallets).where(eq(schema.wallets.userId, userId)).for('update');
  if (!w) { await tx.insert(schema.wallets).values({ userId, weekStart: mondayISO() }).onConflictDoNothing(); [w] = await tx.select().from(schema.wallets).where(eq(schema.wallets.userId, userId)).for('update'); }
  return rollWeek(tx, w);
}
/* Clôture hebdomadaire : dès qu'une nouvelle semaine commence (lundi 00 h UTC), les points validés de la
   semaine écoulée sont convertis au taux fixe et versés sur le solde disponible ; le compteur repart de zéro. */
async function rollWeek(tx: Tx, w: Wallet): Promise<Wallet> {
  const mon = mondayISO(); if (w.weekStart === mon) return w;
  const start = w.weekStart || mon, tot = (w.weekStart ? w.weekCents : 0) + w.availableCents;
  if (tot > 0) {
    w.cashCents += tot;
    await tx.insert(schema.weekCloses).values({ userId: w.userId, weekStart: start, cents: tot }).onConflictDoNothing();
    await entry(tx, { userId: w.userId, type: 'cloture', unit: 'usd', amountCents: tot, status: 'converti', ref: `CL-${start}`, description: `Semaine du ${dDate(start)} · ${PT(tot)} convertis au taux fixe` });
    await notify(tx, w.userId, `Clôture de la semaine du ${dDate(start)} : ${PT(tot)} convertis (${fmt(tot / 100 * RATE_XAF)} FCFA) et ajoutés à votre solde disponible.`);
  }
  w.availableCents = 0; w.weekCents = 0; w.weekStart = mon;
  await tx.update(schema.wallets).set({ ...w, updatedAt: new Date() }).where(eq(schema.wallets.userId, w.userId));
  return w;
}
/** Clôture de tous les portefeuilles restés sur une semaine passée (tâche planifiée). */
export async function weeklyCloseAll() {
  const stale = await db.select({ id: schema.wallets.userId }).from(schema.wallets).where(sql`${schema.wallets.weekStart} is distinct from ${mondayISO()}::date`);
  for (const s of stale) await db.transaction(tx => lockWallet(tx, s.id));
  return stale.length;
}
async function saveWallet(tx: Tx, w: Wallet) {
  if (w.availableCents < 0 || w.cashCents < 0 || w.reservedCents < 0) throw new FinanceError('Solde insuffisant.');
  await tx.update(schema.wallets).set({ ...w, updatedAt: new Date() }).where(eq(schema.wallets.userId, w.userId));
}
const entry = (tx: Tx, v: typeof schema.ledger.$inferInsert) => tx.insert(schema.ledger).values(v);
const notify = (tx: Tx, userId: string, body: string) => tx.insert(schema.notifications).values({ userId, body });
export const weekCents = (w: Pick<Wallet, 'weekStart' | 'weekCents'>) => w.weekStart === mondayISO() ? w.weekCents : 0;

/* ---------- Paiement confirmé d'une commande ---------- */
export async function onOrderPaid(tx: Tx, orderId: string, plan: Plan) {
  const [o] = await tx.select().from(schema.orders).where(eq(schema.orders.id, orderId)).for('update');
  if (!o || !['en_attente_paiement', 'contrat_signe'].includes(o.status)) return;
  await tx.update(schema.orders).set({ status: 'payee', paidAt: new Date(), tracking: { ...(o.tracking || {}), steps: [...((o.tracking || {}).steps || []), { st: 'payee', d: new Date().toISOString() }] } }).where(eq(schema.orders.id, o.id));

  if (o.kind === 'pro' && o.userId) { await activatePro(tx, o.userId, o.ref, plan); return; }   // certification Distributeur Pro
  if (o.kind === 'recharge' && o.userId) {                                                         // recharge du solde par paiement en ligne
    const c = Math.floor(o.totalXaf / RATE_XAF * 100), w = await lockWallet(tx, o.userId);
    w.cashCents += c; await saveWallet(tx, w);
    await entry(tx, { userId: o.userId, type: 'recharge', unit: 'usd', amountCents: c, ref: o.ref, orderId: o.id, description: `Recharge du solde · ${fmt(o.totalXaf)} FCFA` });
    await notify(tx, o.userId, `Recharge ${o.ref} reçue : ${fmt(o.totalXaf)} FCFA ajoutés à votre solde.`);
    return;
  }
  for (const it of o.items) await tx.update(schema.products).set({ stock: sql`greatest(${schema.products.stock} - ${it.qty}, 0)` }).where(eq(schema.products.id, it.productId));
  if (!o.affiliateId) return;

  // Contrôles anti-fraude : auto-achat
  const [aff] = await tx.select().from(schema.users).where(eq(schema.users.id, o.affiliateId));
  if (!aff || aff.blocked || !aff.partnerAt) return;
  if (o.userId === aff.id || aff.email === o.buyerEmail.toLowerCase()) {
    await tx.update(schema.orders).set({ commissionState: 'bloquee' }).where(eq(schema.orders.id, o.id));
    await flag('auto_achat', `Commande ${o.ref} passée avec le lien de l'acheteur lui-même (${aff.code})`, aff.id, o.id, tx);
    return;
  }
  const what = o.items.map(i => i.name + (i.qty > 1 ? ' ×' + i.qty : '')).join(', ').slice(0, 160);
  const sale = o.items.reduce((a, i) => a + i.unitXaf * i.qty, 0);
  // Génération 1 : le vendeur gagne les POINTS fixés sur chaque produit ; puis ses parrains Pro selon leur génération
  const list: { u: typeof aff; c: number; gen: number }[] = [];
  if (o.pointsCents > 0) list.push({ u: aff, c: o.pointsCents, gen: 1 });
  const seen = new Set([aff.id]); let up = aff.sponsorId;
  for (let g = 1; up && g <= (plan.gens || []).length && !seen.has(up); g++) {
    seen.add(up);
    const [m] = await tx.select().from(schema.users).where(eq(schema.users.id, up)); if (!m) break;
    if (m.proAt && m.partnerAt && !m.blocked && m.id !== o.userId) { const c = networkCents(sale, g, plan); if (c > 0) list.push({ u: m, c, gen: g + 1 }); }
    up = m.sponsorId;
  }
  for (const x of list) {
    const w = await lockWallet(tx, x.u.id);
    w.pendingCents += x.c; if (x.gen === 1) w.ownVolumeCents += x.c; w.volumeCents += x.c;
    await saveWallet(tx, w);
    await tx.insert(schema.commissions).values({ orderId: o.id, beneficiaryId: x.u.id, generation: x.gen, rate: String(x.gen === 1 ? 0 : (plan.gens[x.gen - 2] || 0)), amountCents: x.c, status: 'en_attente' }).onConflictDoNothing();
    await entry(tx, { userId: x.u.id, type: x.gen === 1 ? 'commission' : 'commission_reseau', amountCents: x.c, status: 'en_attente', ref: `${o.ref}-G${x.gen}`, orderId: o.id, description: x.gen === 1 ? `Vente ${o.ref} · ${what}` : `G${x.gen - 1} · vente de ${aff.name} (${aff.code}) · ${o.ref} · ${what}` });
    await notify(tx, x.u.id, x.gen === 1 ? `Vente ${o.ref} : ${PT(x.c)} en attente de validation (${what}).` : `Vente de ${aff.code} (génération ${x.gen - 1}) : ${PT(x.c)} en attente de validation (commande ${o.ref}).`);
  }
  const G = list.reduce((a, x) => a + x.c, 0);
  await tx.update(schema.orders).set({ commissionState: G ? 'en_attente' : 'aucune' }).where(eq(schema.orders.id, o.id));
  if (G) await tx.execute(sql`insert into settings (key, value) values ('stats', ${JSON.stringify({ totalCents: G })}::jsonb)
    on conflict (key) do update set value = settings.value || jsonb_build_object('totalCents', coalesce((settings.value->>'totalCents')::bigint, 0) + ${G})`);
}

/* ---------- Distributeur (gratuit) et Distributeur Pro certifié ---------- */
export async function activateDistributor(userId: string, sponsorCode: string) {
  return db.transaction(async tx => {
    const [u] = await tx.select().from(schema.users).where(eq(schema.users.id, userId)).for('update');
    if (!u) throw new FinanceError('Compte introuvable.');
    if (u.partnerAt) return;
    const [s] = await tx.select().from(schema.users).where(eq(schema.users.code, sponsorCode.trim().toUpperCase()));
    if (!s || s.blocked || !s.partnerAt) throw new FinanceError('Code de parrainage introuvable : vérifiez-le auprès de votre parrain.');
    if (s.id === u.id) throw new FinanceError('Vous ne pouvez pas être votre propre parrain.');
    // pas de boucle : le parrain ne doit pas déjà descendre de ce compte
    let cur: string | null = s.sponsorId; const seen = new Set<string>();
    while (cur && !seen.has(cur)) { if (cur === u.id) throw new FinanceError('Ce code de parrainage n\'est pas utilisable.'); seen.add(cur); const [x] = await tx.select({ s: schema.users.sponsorId }).from(schema.users).where(eq(schema.users.id, cur)); cur = x?.s || null; }
    if (s.signupIp && s.signupIp === u.signupIp) await flag('auto_parrainage_suspect', `${u.code} devient distributeur avec le code ${s.code} depuis la même adresse IP`, u.id, null, tx);
    await tx.update(schema.users).set({ partnerAt: new Date(), sponsorId: s.id }).where(eq(schema.users.id, u.id));
    await notify(tx, u.id, 'Bienvenue parmi les distributeurs Dolvebi ! Votre tableau de bord est ouvert : vos liens affiliés vous attendent sur chaque produit.');
    await notify(tx, s.id, `${u.firstName || u.name} vient de devenir distributeur avec votre code.`);
    await audit(u.id, 'Distributeur activé', u.code, { parrain: s.code }, '', tx);
  });
}
export async function activatePro(tx: Tx, userId: string, ref: string, plan: Plan, paid = true) {
  const [u] = await tx.select().from(schema.users).where(eq(schema.users.id, userId)).for('update');
  if (!u || u.proAt) return;
  await tx.update(schema.users).set({ proAt: new Date(), partnerAt: u.partnerAt || new Date() }).where(eq(schema.users.id, u.id));
  await notify(tx, u.id, `Félicitations : vous êtes Distributeur Pro certifié. Vous percevez désormais ${plan.gens.map((p, i) => fmt2(p) + ' % en G' + (i + 1)).join(', ')} sur les ventes de votre réseau.`);
  const fee = paid ? plan.partnerFee : 0, bonus = Math.min(Math.max(plan.partnerBonus || 0, 0), fee); let toSponsor = 0;
  if (bonus && u.sponsorId) {
    const [sp] = await tx.select().from(schema.users).where(eq(schema.users.id, u.sponsorId));
    if (sp && !sp.blocked) {
      const c = Math.round(bonus / RATE_XAF * 100), w = await lockWallet(tx, sp.id);
      w.cashCents += c; await saveWallet(tx, w); toSponsor = bonus;
      await entry(tx, { userId: sp.id, type: 'prime_parrainage', unit: 'usd', amountCents: c, ref: ref + '-P', description: `Prime de parrainage · ${u.name} certifié Pro (${fmt(bonus)} FCFA)` });
      await notify(tx, sp.id, `Prime de parrainage : ${fmt(bonus)} FCFA versés sur votre solde disponible (${u.firstName || u.name} est devenu Distributeur Pro).`);
    }
  }
  if (fee) await tx.execute(sql`insert into settings (key, value) values ('pro', ${JSON.stringify({ adminXaf: fee - toSponsor, count: 1 })}::jsonb)
    on conflict (key) do update set value = jsonb_build_object('adminXaf', coalesce((settings.value->>'adminXaf')::bigint, 0) + ${fee - toSponsor}, 'count', coalesce((settings.value->>'count')::int, 0) + 1)`);
  await audit(null, 'Distributeur Pro certifié', u.code, { prime: toSponsor, administration: fee - toSponsor, paiement: paid }, '', tx);
}

/* ---------- Livraison : la commission devient disponible après le délai de vérification ---------- */
export async function markDelivered(tx: Tx, orderId: string, plan: Plan) {
  const at = new Date(Date.now() + plan.releaseDays * 864e5);
  await tx.update(schema.orders).set({ status: 'livree', deliveredAt: new Date() }).where(eq(schema.orders.id, orderId));
  await tx.update(schema.commissions).set({ availableAt: at }).where(and(eq(schema.commissions.orderId, orderId), eq(schema.commissions.status, 'en_attente')));
}
export async function releaseDue(now = new Date(), onlyOrder?: string) {
  const due = await db.select().from(schema.commissions).where(and(eq(schema.commissions.status, 'en_attente'), lte(schema.commissions.availableAt, now), onlyOrder ? eq(schema.commissions.orderId, onlyOrder) : undefined));
  let n = 0;
  for (const c of due) {
    await db.transaction(async tx => {
      const [cc] = await tx.select().from(schema.commissions).where(eq(schema.commissions.id, c.id)).for('update');
      if (!cc || cc.status !== 'en_attente') return;
      const [o] = await tx.select().from(schema.orders).where(eq(schema.orders.id, cc.orderId));
      if (!o || o.status !== 'livree') return;
      const w = await lockWallet(tx, cc.beneficiaryId);
      w.pendingCents = Math.max(0, w.pendingCents - cc.amountCents); w.weekCents += cc.amountCents; w.earnedCents += cc.amountCents; await saveWallet(tx, w);
      await tx.update(schema.commissions).set({ status: 'disponible' }).where(eq(schema.commissions.id, cc.id));
      await entry(tx, { userId: cc.beneficiaryId, type: 'liberation', amountCents: cc.amountCents, status: 'valide', ref: `${o.ref}-L${cc.generation}`, orderId: o.id, description: `Commande ${o.ref} livrée · ajoutés aux points de la semaine${cc.generation > 1 ? ` (G${cc.generation - 1})` : ''}` });
      await notify(tx, cc.beneficiaryId, `${PT(cc.amountCents)} validés (commande ${o.ref} livrée) : ils s'ajoutent à vos points de la semaine.`);
      const left = await tx.select({ id: schema.commissions.id }).from(schema.commissions).where(and(eq(schema.commissions.orderId, o.id), eq(schema.commissions.status, 'en_attente')));
      if (!left.length) await tx.update(schema.orders).set({ commissionState: 'disponible' }).where(eq(schema.orders.id, o.id));
      n++;
    });
  }
  return n;
}

/* ---------- Annulation ou remboursement ---------- */
export async function reverseOrder(tx: Tx, orderId: string, status: 'annulee' | 'remboursee') {
  const [o] = await tx.select().from(schema.orders).where(eq(schema.orders.id, orderId)).for('update');
  if (!o || o.status === status) return;
  const wasPaid = !!o.paidAt;
  await tx.update(schema.orders).set({ status }).where(eq(schema.orders.id, o.id));
  if (!wasPaid || o.kind !== 'vente') return;
  for (const it of o.items) await tx.update(schema.products).set({ stock: sql`${schema.products.stock} + ${it.qty}` }).where(eq(schema.products.id, it.productId));
  if (o.payMethod === 'solde' && o.userId) {                         // achat payé avec le solde : on le recrédite
    const [d] = await tx.select().from(schema.ledger).where(and(eq(schema.ledger.orderId, o.id), eq(schema.ledger.type, 'achat')));
    if (d) { const bw = await lockWallet(tx, o.userId); bw.cashCents += -d.amountCents; await saveWallet(tx, bw);
      await entry(tx, { userId: o.userId, type: 'recharge', unit: 'usd', amountCents: -d.amountCents, ref: o.ref + '-R', orderId: o.id, description: `Commande ${o.ref} ${status === 'remboursee' ? 'remboursée' : 'annulée'} : montant rendu au solde` });
      await notify(tx, o.userId, `Commande ${o.ref} ${status === 'remboursee' ? 'remboursée' : 'annulée'} : le montant a été rendu à votre solde.`); }
  }
  const cs = await tx.select().from(schema.commissions).where(and(eq(schema.commissions.orderId, o.id), inArray(schema.commissions.status, ['en_attente', 'disponible'])));
  for (const c of cs) {
    const w = await lockWallet(tx, c.beneficiaryId);
    if (c.status === 'en_attente') w.pendingCents = Math.max(0, w.pendingCents - c.amountCents);
    else {
      const a = Math.min(w.weekCents, c.amountCents); w.weekCents -= a; w.cashCents -= c.amountCents - a; w.earnedCents = Math.max(0, w.earnedCents - c.amountCents);
      if (w.cashCents < 0) { await flag('solde_negatif', `Remboursement ${o.ref} : solde insuffisant pour reprendre ${PT(c.amountCents)}`, c.beneficiaryId, o.id, tx); w.cashCents = 0; }
    }
    await tx.update(schema.wallets).set({ ...w, updatedAt: new Date() }).where(eq(schema.wallets.userId, w.userId));
    await tx.update(schema.commissions).set({ status: 'annulee' }).where(eq(schema.commissions.id, c.id));
    await entry(tx, { userId: c.beneficiaryId, type: 'annulation', amountCents: -c.amountCents, status: 'annulee', ref: `${o.ref}-X${c.generation}`, orderId: o.id, description: `Commande ${o.ref} ${status === 'remboursee' ? 'remboursée' : 'annulée'}` });
    await notify(tx, c.beneficiaryId, `Commission de ${PT(c.amountCents)} annulée (commande ${o.ref}).`);
  }
  const back_ = cs.reduce((a, c) => a + c.amountCents, 0);
  if (back_) await tx.execute(sql`update settings set value = value || jsonb_build_object('totalCents', greatest(coalesce((value->>'totalCents')::bigint, 0) - ${back_}, 0)) where key = 'stats'`);
  if (o.commissionState !== 'aucune') await tx.update(schema.orders).set({ commissionState: 'annulee' }).where(eq(schema.orders.id, o.id));
}

/* ---------- Opérations du membre ---------- */
export async function transferPoints(fromId: string, toCode: string, cents: number) {
  if (!Number.isInteger(cents) || cents <= 0) throw new FinanceError('Montant invalide.');
  const plan = await getPlan();
  return db.transaction(async tx => {
    await requireKyc(tx, fromId);
    const [to] = await tx.select().from(schema.users).where(eq(schema.users.code, toCode.toUpperCase()));
    if (!to || to.blocked) throw new FinanceError('Identifiant du bénéficiaire introuvable.');
    if (to.id === fromId) throw new FinanceError('Vous ne pouvez pas vous transférer des POINTS à vous-même.');
    const since = new Date(Date.now() - 864e5);
    const [{ s }] = await tx.select({ s: sql<number>`coalesce(sum(${schema.transfers.amountCents}),0)::int` }).from(schema.transfers).where(and(eq(schema.transfers.fromId, fromId), gte(schema.transfers.createdAt, since)));
    if (Number(s) + cents > plan.transferDailyCapCents) throw new FinanceError(`Plafond de transfert sur 24 h : ${PT(plan.transferDailyCapCents)}.`);
    const [a, b] = fromId < to.id ? [fromId, to.id] : [to.id, fromId];          // ordre fixe : pas d'interblocage
    const wa = await lockWallet(tx, a), wb = await lockWallet(tx, b);
    const wf = a === fromId ? wa : wb, wt = a === fromId ? wb : wa;
    if (wf.cashCents < cents) throw new FinanceError('Montant supérieur à votre solde disponible.');
    wf.cashCents -= cents; wt.cashCents += cents;
    await saveWallet(tx, wf); await saveWallet(tx, wt);
    const id = 'TR-' + newId().slice(0, 8).toUpperCase();
    const [from] = await tx.select().from(schema.users).where(eq(schema.users.id, fromId));
    await tx.insert(schema.transfers).values({ id, fromId, toId: to.id, amountCents: cents });
    await entry(tx, { userId: fromId, type: 'transfert_envoye', unit: 'usd', amountCents: -cents, ref: id, description: `Vers ${to.code} · ${to.name}` });
    await entry(tx, { userId: to.id, type: 'transfert_recu', unit: 'usd', amountCents: cents, ref: id, description: `De ${from.code} · ${from.name}` });
    await notify(tx, to.id, `Vous avez reçu ${PT(cents)} de ${from.code}.`);
    await audit(fromId, 'Transfert', id, { to: to.code, cents }, '', tx);
    return id;
  });
}
export async function requestWithdrawal(userId: string, localAmount: number, currency: string, method: string, account: string) {
  const plan = await getPlan(), rate = ({ USD: 1, EUR: RATE_XAF / 655.957, XAF: RATE_XAF, XOF: RATE_XAF } as Record<string, number>)[currency] || 1;
  const usdCents = Math.floor(localAmount / rate * 100);
  if (!(usdCents > 0)) throw new FinanceError('Montant invalide.');
  if (usdCents < plan.minWithdrawUsdCents) throw new FinanceError(`Montant minimum de retrait : ${fmt2(plan.minWithdrawUsdCents / 100)} $.`);
  if (!account || account.length < 4) throw new FinanceError('Indiquez les coordonnées du compte de réception.');
  return db.transaction(async tx => {
    await requireKyc(tx, userId);
    const open = await tx.select({ id: schema.withdrawals.id }).from(schema.withdrawals).where(and(eq(schema.withdrawals.userId, userId), eq(schema.withdrawals.status, 'en_attente')));
    if (open.length) throw new FinanceError('Une demande de retrait est déjà en cours.');
    const w = await lockWallet(tx, userId);
    if (w.cashCents < usdCents) throw new FinanceError('Montant supérieur à votre solde converti.');
    w.cashCents -= usdCents; w.reservedCents += usdCents; await saveWallet(tx, w);
    const id = 'RT-' + newId().slice(0, 8).toUpperCase();
    await tx.insert(schema.withdrawals).values({ id, userId, amountUsdCents: usdCents, localAmount: String(localAmount), currency, method, account });
    await entry(tx, { userId, type: 'retrait', unit: 'usd', amountCents: -usdCents, status: 'en_attente', ref: id, description: `Demande de retrait · ${method}` });
    await audit(userId, 'Demande de retrait', id, { usdCents, method }, '', tx);
    return id;
  });
}
export async function processWithdrawal(adminId: string, id: string, ok: boolean, reference: string, note = '') {
  return db.transaction(async tx => {
    const [r] = await tx.select().from(schema.withdrawals).where(eq(schema.withdrawals.id, id)).for('update');
    if (!r || r.status !== 'en_attente') throw new FinanceError('Demande déjà traitée.');
    if (ok && !(await kycValid(r.userId, tx))) throw new FinanceError('Identité du membre non vérifiée ou pièce expirée : paiement impossible.');
    const w = await lockWallet(tx, r.userId);
    w.reservedCents -= r.amountUsdCents; if (!ok) w.cashCents += r.amountUsdCents;
    await saveWallet(tx, w);
    await tx.update(schema.withdrawals).set({ status: ok ? 'payee' : 'refusee', reference: reference || null, note: note || null, processedBy: adminId, processedAt: new Date() }).where(eq(schema.withdrawals.id, id));
    await tx.update(schema.ledger).set({ status: ok ? 'payee' : 'refusee' }).where(and(eq(schema.ledger.ref, id), eq(schema.ledger.userId, r.userId)));
    if (!ok) await entry(tx, { userId: r.userId, type: 'retrait_annule', unit: 'usd', amountCents: r.amountUsdCents, ref: id + '-A', description: `Retrait refusé${note ? ' : ' + note : ''}` });
    await notify(tx, r.userId, ok ? `Votre retrait ${id} de ${fmt2(r.amountUsdCents / 100)} $ a été versé (réf. ${reference}).` : `Votre retrait ${id} a été refusé.${note ? ' ' + note : ''} Le montant est revenu sur votre solde converti.`);
    await audit(adminId, ok ? 'Retrait payé' : 'Retrait refusé', id, { reference, note }, '', tx);
  });
}
export async function adjust(adminId: string, userId: string, cents: number, reason: string, unit: 'pt' | 'usd' = 'pt') {
  if (!Number.isInteger(cents) || !cents) throw new FinanceError('Montant invalide.');
  if (!reason || reason.length < 3) throw new FinanceError('Indiquez le motif de l\'ajustement.');
  return db.transaction(async tx => {
    const w = await lockWallet(tx, userId);
    if (unit === 'usd') w.cashCents += cents; else { w.weekCents += cents; if (cents > 0) w.earnedCents += cents; }
    await saveWallet(tx, w);
    await entry(tx, { userId, type: 'ajustement', unit, amountCents: cents, ref: 'AJ-' + newId().slice(0, 8).toUpperCase(), description: reason });
    await notify(tx, userId, `Ajustement de votre solde : ${cents > 0 ? '+' : ''}${unit === 'usd' ? fmt2(cents / 100) + ' $' : PT(cents)} (${reason}).`);
    await audit(adminId, 'Ajustement de solde', userId, { cents, reason }, '', tx);
  });
}
export { lockWallet };

/* ---------- Achat payé avec le solde disponible ---------- */
export async function payOrderWithBalance(userId: string, orderId: string) {
  const plan = await getPlan();
  return db.transaction(async tx => {
    const [o] = await tx.select().from(schema.orders).where(eq(schema.orders.id, orderId)).for('update');
    if (!o || o.userId !== userId || o.kind !== 'vente') throw new FinanceError('Commande introuvable.');
    if (o.paidAt) return o.ref;
    const need = Math.ceil(o.totalXaf / RATE_XAF * 100), w = await lockWallet(tx, userId);
    if (w.cashCents < need) throw new FinanceError('Solde insuffisant : rechargez votre compte ou choisissez un autre moyen de paiement.');
    w.cashCents -= need; await saveWallet(tx, w);
    await entry(tx, { userId, type: 'achat', unit: 'usd', amountCents: -need, ref: o.ref, orderId: o.id, description: `Achat ${o.ref} · ${o.items.map(i => i.name).join(', ').slice(0, 120)}` });
    await tx.insert(schema.payments).values({ orderId: o.id, provider: 'solde', txRef: `${o.ref}-SOLDE`, providerTxId: `SOLDE:${o.ref}`, amountXaf: o.totalXaf, status: 'reussi', verifiedAt: new Date() });
    await onOrderPaid(tx, o.id, plan);
    await audit(userId, 'Commande payée avec le solde', o.ref, { usdCents: need }, '', tx);
    return o.ref;
  });
}
