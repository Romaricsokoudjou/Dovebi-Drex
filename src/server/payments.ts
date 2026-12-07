/* Paiements en ligne : CinetPay, InTouch (Orange Money, MTN MoMo), Flutterwave, Stripe.
   Une commande n'est jamais confirmée sur la foi d'une redirection ou d'un webhook :
   le serveur interroge toujours l'API du prestataire avant de valider (idempotent). */
import crypto from 'node:crypto';
import { eq } from 'drizzle-orm';
import { db, schema } from '@/db';
import { baseUrl, randCode, safeEq } from './util';
import { onOrderPaid } from './finance';
import { getPlan } from './settings';
import { audit, flag } from './audit';
import { sendEmail, receiptEmail } from './email';
import { PROVIDERS } from '@/lib/shared';
import { intouchReady, intouchStatus } from './intouch';

type Order = typeof schema.orders.$inferSelect;
export const sandbox = () => process.env.PAYMENT_SANDBOX === 'true';
export const providerReady = (p: string) => sandbox() || (p === 'flutterwave' ? !!process.env.FLW_SECRET_KEY : p === 'stripe' ? !!process.env.STRIPE_SECRET_KEY : p === 'cinetpay' ? !!(process.env.CINETPAY_API_KEY && process.env.CINETPAY_SITE_ID) : p === 'intouch' ? intouchReady() : false);

export async function initPayment(o: Order): Promise<string> {
  const txRef = `${o.ref}-${randCode(4)}`, provider = o.payMethod, amount = o.totalXaf;
  await db.insert(schema.payments).values({ orderId: o.id, provider, txRef, amountXaf: amount });
  const ret = `${baseUrl()}/api/paiement/retour?tx=${encodeURIComponent(txRef)}`;
  if (provider === 'intouch') return `${baseUrl()}/paiement/mobile/${encodeURIComponent(txRef)}`;   // choix de l'opérateur et du numéro, puis validation sur le téléphone
  if (sandbox()) return `${baseUrl()}/paiement/recette/${encodeURIComponent(txRef)}`;
  const label = o.kind === 'pro' ? 'Certification Distributeur Pro Dolvebi' : o.kind === 'recharge' ? `Recharge du solde Dolvebi ${o.ref}` : `Commande Dolvebi ${o.ref}`;
  if (provider === 'flutterwave') {
    const r = await fetch('https://api.flutterwave.com/v3/payments', { method: 'POST', headers: { Authorization: `Bearer ${process.env.FLW_SECRET_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ tx_ref: txRef, amount, currency: 'XAF', redirect_url: ret, customer: { email: o.buyerEmail, name: o.buyerName, phonenumber: o.buyerPhone }, customizations: { title: 'Dolvebi', description: label }, meta: { order: o.ref } }) });
    const j = await r.json(); if (!r.ok || !j?.data?.link) throw new Error('Flutterwave : ' + (j?.message || r.status));
    return j.data.link;
  }
  if (provider === 'stripe') {
    const f = new URLSearchParams({ mode: 'payment', success_url: ret + '&session_id={CHECKOUT_SESSION_ID}', cancel_url: `${baseUrl()}/commande/${encodeURIComponent(o.ref)}`, client_reference_id: txRef, customer_email: o.buyerEmail,
      'line_items[0][quantity]': '1', 'line_items[0][price_data][currency]': 'xaf', 'line_items[0][price_data][unit_amount]': String(amount), 'line_items[0][price_data][product_data][name]': label, 'metadata[tx_ref]': txRef });
    const r = await fetch('https://api.stripe.com/v1/checkout/sessions', { method: 'POST', headers: { Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}` }, body: f });
    const j = await r.json(); if (!r.ok || !j?.url) throw new Error('Stripe : ' + (j?.error?.message || r.status));
    await db.update(schema.payments).set({ providerTxId: j.id }).where(eq(schema.payments.txRef, txRef));
    return j.url;
  }
  if (provider === 'cinetpay') {
    const r = await fetch('https://api-checkout.cinetpay.com/v2/payment', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ apikey: process.env.CINETPAY_API_KEY, site_id: process.env.CINETPAY_SITE_ID, transaction_id: txRef, amount: Math.ceil(amount / 5) * 5, currency: 'XAF', description: label.replace(/[^\w\s-]/g, ''), notify_url: `${baseUrl()}/api/webhooks/cinetpay`, return_url: ret, channels: 'ALL', customer_name: o.buyerName, customer_email: o.buyerEmail, customer_phone_number: o.buyerPhone }) });
    const j = await r.json(); if (j?.code !== '201' || !j?.data?.payment_url) throw new Error('CinetPay : ' + (j?.message || r.status));
    return j.data.payment_url;
  }
  throw new Error('Prestataire de paiement inconnu');
}

/** Interroge le prestataire. Retourne le montant payé en XAF si le paiement est réussi, sinon null. */
async function verifyWithProvider(p: typeof schema.payments.$inferSelect, hint?: string): Promise<{ amount: number; txId: string; raw: unknown } | null> {
  if (p.provider === 'flutterwave') {
    const r = await fetch(`https://api.flutterwave.com/v3/transactions/verify_by_reference?tx_ref=${encodeURIComponent(p.txRef)}`, { headers: { Authorization: `Bearer ${process.env.FLW_SECRET_KEY}` } });
    const j = await r.json(); const d = j?.data;
    return d && d.status === 'successful' && d.currency === 'XAF' && d.tx_ref === p.txRef ? { amount: Number(d.amount), txId: String(d.id), raw: d } : null;
  }
  if (p.provider === 'stripe') {
    const sid = hint || p.providerTxId; if (!sid) return null;
    const r = await fetch(`https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sid)}`, { headers: { Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}` } });
    const j = await r.json();
    return j && j.payment_status === 'paid' && j.client_reference_id === p.txRef && String(j.currency).toLowerCase() === 'xaf' ? { amount: Number(j.amount_total), txId: String(j.id), raw: { id: j.id, payment_intent: j.payment_intent } } : null;
  }
  if (p.provider === 'cinetpay') {
    const r = await fetch('https://api-checkout.cinetpay.com/v2/payment/check', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ apikey: process.env.CINETPAY_API_KEY, site_id: process.env.CINETPAY_SITE_ID, transaction_id: p.txRef }) });
    const j = await r.json(); const d = j?.data;
    return d && d.status === 'ACCEPTED' && d.currency === 'XAF' ? { amount: Number(d.amount), txId: String(d.payment_method || '') + ':' + p.txRef, raw: d } : null;
  }
  if (p.provider === 'intouch') {
    // 1) état demandé directement à InTouch ; 2) à défaut, notification reçue sur l'adresse de rappel signée
    const s = await intouchStatus(p.txRef);
    if (s) return s.status === 'SUCCESSFUL' ? { amount: s.amount || p.amountXaf, txId: 'IT:' + p.txRef, raw: s.raw } : null;
    if (!hint) return null;
    const c = JSON.parse(hint) as { status?: string; amount?: number | string; idFromGU?: string };
    return String(c.status || '').toUpperCase() === 'SUCCESSFUL' ? { amount: Number(c.amount || p.amountXaf), txId: 'IT:' + (c.idFromGU || p.txRef), raw: c } : null;
  }
  return null;
}

/** Confirme un paiement de façon idempotente. `simulated` n'est accepté qu'en environnement de recette. */
export async function confirmPayment(txRef: string, opts: { hint?: string; simulated?: boolean } = {}) {
  const [p] = await db.select().from(schema.payments).where(eq(schema.payments.txRef, txRef));
  if (!p) return { ok: false as const, ref: null };
  const [o0] = await db.select().from(schema.orders).where(eq(schema.orders.id, p.orderId));
  if (p.status === 'reussi') return { ok: true as const, ref: o0?.ref };
  let v: { amount: number; txId: string; raw: unknown } | null = null;
  if (opts.simulated) { if (!sandbox()) return { ok: false as const, ref: o0?.ref }; v = { amount: p.amountXaf, txId: 'RECETTE-' + txRef, raw: { recette: true } }; }
  else v = await verifyWithProvider(p, opts.hint).catch(() => null);
  if (!v) return { ok: false as const, ref: o0?.ref };
  if (v.amount + 5 < p.amountXaf) { await flag('montant_incoherent', `Paiement ${txRef} : ${v.amount} XAF reçus pour ${p.amountXaf} attendus`, null, p.orderId); return { ok: false as const, ref: o0?.ref }; }
  const plan = await getPlan();
  const done = await db.transaction(async tx => {
    const [pp] = await tx.select().from(schema.payments).where(eq(schema.payments.id, p.id)).for('update');
    if (pp.status === 'reussi') return false;                              // déjà traité : pas de double crédit
    const [o] = await tx.select().from(schema.orders).where(eq(schema.orders.id, p.orderId)).for('update');
    if (o.paidAt) { await flag('double_paiement', `Commande ${o.ref} déjà payée ; paiement supplémentaire ${txRef} à rembourser`, o.userId, o.id, tx); await tx.update(schema.payments).set({ status: 'reussi', providerTxId: v!.txId, raw: v!.raw as never, verifiedAt: new Date() }).where(eq(schema.payments.id, p.id)); return false; }
    await tx.update(schema.payments).set({ status: 'reussi', providerTxId: v!.txId, raw: v!.raw as never, verifiedAt: new Date() }).where(eq(schema.payments.id, p.id));
    await onOrderPaid(tx, o.id, plan);
    await audit(null, 'Paiement confirmé', o.ref, { provider: p.provider, txRef, amount: v!.amount }, '', tx);
    return true;
  });
  const [o] = await db.select().from(schema.orders).where(eq(schema.orders.id, p.orderId));
  if (done && o) await sendEmail(o.buyerEmail, `Quittance Dolvebi — ${o.ref}`, receiptEmail({ ...o, payMethod: PROVIDERS[o.payMethod] || o.payMethod }, true));
  return { ok: true as const, ref: o?.ref };
}

export function stripeSignatureOk(payload: string, header: string) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET || ''; if (!secret || !header) return false;
  const parts = Object.fromEntries(header.split(',').map(x => x.split('=') as [string, string]));
  if (!parts.t || !parts.v1 || Math.abs(Date.now() / 1000 - Number(parts.t)) > 600) return false;
  const exp = crypto.createHmac('sha256', secret).update(`${parts.t}.${payload}`).digest('hex');
  return safeEq(exp, parts.v1);
}

/** Remboursement auprès du prestataire (Stripe et Flutterwave). CinetPay : remboursement manuel depuis son tableau de bord. */
export async function refundAtProvider(orderId: string): Promise<{ ok: boolean; info: string }> {
  const [p] = await db.select().from(schema.payments).where(eq(schema.payments.orderId, orderId)).then(r => r.filter(x => x.status === 'reussi'));
  if (!p) return { ok: false, info: 'aucun paiement en ligne réussi pour cette commande' };
  if (p.provider === 'solde') return { ok: true, info: 'montant rendu au solde Dolvebi du client' };
  if (sandbox()) return { ok: true, info: 'remboursement simulé (recette)' };
  try {
    if (p.provider === 'stripe') {
      const pi = (p.raw as { payment_intent?: string } | null)?.payment_intent; if (!pi) return { ok: false, info: 'référence Stripe introuvable' };
      const r = await fetch('https://api.stripe.com/v1/refunds', { method: 'POST', headers: { Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}` }, body: new URLSearchParams({ payment_intent: pi }) });
      const j = await r.json(); return r.ok ? { ok: true, info: 'Stripe ' + j.id } : { ok: false, info: j?.error?.message || 'refus Stripe' };
    }
    if (p.provider === 'flutterwave') {
      const r = await fetch(`https://api.flutterwave.com/v3/transactions/${encodeURIComponent(p.providerTxId || '')}/refund`, { method: 'POST', headers: { Authorization: `Bearer ${process.env.FLW_SECRET_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({}) });
      const j = await r.json(); return j?.status === 'success' ? { ok: true, info: 'Flutterwave ' + (j.data?.id || '') } : { ok: false, info: j?.message || 'refus Flutterwave' };
    }
    return { ok: false, info: p.provider === 'intouch' ? 'InTouch : effectuez le remboursement depuis votre espace marchand InTouch' : 'CinetPay : effectuez le remboursement depuis votre tableau de bord CinetPay' };
  } catch { return { ok: false, info: 'prestataire injoignable' }; }
}
