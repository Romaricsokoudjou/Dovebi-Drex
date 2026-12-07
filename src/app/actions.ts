'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { and, eq } from 'drizzle-orm';
import { db, schema } from '@/db';
import type * as SchemaT from '@/db/schema';
import * as auth from '@/server/auth';
import { createOrder, createProOrder, createTopupOrder, readAffiliate } from '@/server/orders';
import { initPayment, confirmPayment, providerReady, sandbox, refundAtProvider } from '@/server/payments';
import { intouchCollect, callbackToken } from '@/server/intouch';
import { importStarterCatalog } from '@/server/catalog-seed';
import { getCampaign } from '@/server/settings';
import { transferPoints, requestWithdrawal, processWithdrawal, adjust, activateDistributor, activatePro, payOrderWithBalance, FinanceError } from '@/server/finance';
import { setOrderStatus, releaseNow } from '@/server/admin';
import { audit } from '@/server/audit';
import { getSite, getPlan, setSetting } from '@/server/settings';
import { clean, toCents, clientIp, baseUrl, memberCode, newId, orderRef } from '@/server/util';
import bcrypt from 'bcryptjs';
import { limited } from '@/server/rate';
import { sendEmail, simpleEmail, receiptEmail } from '@/server/email';
import { saveImage, importImageUrl, dropLocal, isImageUrl, UploadError } from '@/server/storage';
import { savePrivate, dropPrivate } from '@/server/private';
import { sql } from 'drizzle-orm';
import { DEFAULT_PLAN, PROVIDERS, phoneOf, defaultPointsCents, ZONES, ROOT_CODE, mondayISO, ECHELON_PCT, echelonPrice, isEchelonnable } from '@/lib/shared';
import { unitPrice } from '@/lib/cart';
import { productBySlug } from '@/server/catalog';
import type { Tracking } from '@/db/schema';

const F = (fd: FormData) => Object.fromEntries([...fd.entries()].map(([k, v]) => [k, typeof v === 'string' ? v.trim() : ''])) as Record<string, string>;
const back = (path: string, kind: 'ok' | 'e', msg: string): never => redirect(`${path}${path.includes('?') ? '&' : '?'}${kind}=${encodeURIComponent(msg)}`);
const errMsg = (e: unknown) => e instanceof FinanceError ? e.message : e instanceof Error && /NEXT_REDIRECT/.test(e.message) ? (() => { throw e; })() : 'Une erreur est survenue. Réessayez.';
async function member() { const u = await auth.currentUser(); if (!u) redirect('/connexion'); return u; }
async function staff(perm: string) { const u = await auth.currentUser(); if (!u || !auth.can(u, perm)) redirect('/connexion'); return u; }

/* ---------------- Authentification ---------------- */
export async function registerAction(fd: FormData) {
  const f = F(fd);
  if (f.password !== f.password2) back('/inscription', 'e', 'Les deux mots de passe ne correspondent pas.');
  if (!f.cgu) back('/inscription', 'e', 'Vous devez accepter les conditions d\'utilisation.');
  const aff = await readAffiliate(), locked = aff?.code || (await cookies()).get('dv_sponsor')?.value || '';
  const phone = phoneOf(f.phone_cc, f.phone_num), whatsapp = phoneOf(f.wa_cc, f.wa_num);
  if (!phone || !whatsapp) back('/inscription', 'e', 'Indiquez un numéro d\'appel et un numéro WhatsApp valides, avec le pays.');
  const err = await auth.register({ firstName: clean(f.firstName, 50), lastName: clean(f.lastName, 50), email: clean(f.email, 120), password: f.password, phone: phone!, whatsapp: whatsapp!, country: clean(f.country, 60), currency: (await cookies()).get('dv_zone')?.value || '', sponsor: locked, mode: 'client' });
  if (err) back('/inscription', 'e', err);
  redirect('/verification');
}
export async function loginAction(fd: FormData) {
  const f = F(fd), r = await auth.login(clean(f.email, 120), f.password);
  if (typeof r === 'string') back('/connexion', 'e', r);
  redirect(r && typeof r === 'object' && r.direct ? '/admin' : '/verification');
}
export async function verifyAction(fd: FormData) {
  const r = await auth.verifyOtp(clean(F(fd).code, 6));
  if (r.error) back('/verification', 'e', r.error);
  redirect(r.purpose === 'reset' ? '/nouveau-mot-de-passe' : '/espace');
}
export async function resendAction() {
  const err = await auth.resendOtp();
  back('/verification', err ? 'e' : 'ok', err || 'Un nouveau code vous a été envoyé.');
}
export async function forgotAction(fd: FormData) {
  await auth.requestReset(clean(F(fd).email, 120));
  redirect('/verification?ok=' + encodeURIComponent('Si un compte existe pour cette adresse, un code vous a été envoyé.'));
}
export async function resetAction(fd: FormData) {
  const f = F(fd); if (f.password !== f.password2) back('/nouveau-mot-de-passe', 'e', 'Les deux mots de passe ne correspondent pas.');
  const err = await auth.completeReset(f.password); if (err) back('/nouveau-mot-de-passe', 'e', err);
  back('/connexion', 'ok', 'Mot de passe modifié. Connectez-vous.');
}

/* ---------------- Commande et paiement ---------------- */
export async function checkoutAction(fd: FormData) {
  const f = F(fd), user = await auth.currentUser();
  if (!f.cgv) back('/commande', 'e', 'Vous devez accepter les conditions générales de vente.');
  if (f.provider === 'solde' ? !user : !providerReady(f.provider)) back('/commande', 'e', 'Ce mode de paiement n\'est pas encore disponible. Choisissez-en un autre.');
  const phone = phoneOf(f.phone_cc, f.phone_num), whatsapp = phoneOf(f.wa_cc, f.wa_num);
  if (!phone || !whatsapp) back('/commande', 'e', 'Indiquez un numéro d\'appel et un numéro WhatsApp valides, avec le pays.');
  const firstName = auth.capWords(clean(f.firstName, 50)), lastName = auth.capWords(clean(f.lastName, 50));
  const r = await createOrder({ name: `${firstName} ${lastName}`.trim(), whatsapp: whatsapp!, email: clean(f.email, 120), phone: phone!, country: clean(f.country, 60), address: clean(f.address, 200), zone: clean(f.zone, 40), note: clean(f.note, 800), provider: f.provider, promo: clean(f.promo, 30), ref: clean(f.ref, 8) }, user);
  if (r.error || !r.order) back('/commande', 'e', r.error || 'Commande impossible.');
  if (r.order!.payMethod === 'tranches') redirect(`/commande/${r.order!.id}`);
  if (r.order!.payMethod === 'solde') {
    let ok = '';
    try { await payOrderWithBalance(user!.id, r.order!.id); ok = 'Commande payée avec votre solde. Votre quittance vous a été envoyée par e-mail.'; }
    catch (e) { redirect(`/commande/${r.order!.id}?e=${encodeURIComponent(e instanceof FinanceError ? e.message : 'Paiement avec le solde impossible pour le moment.')}`); }
    const [o] = await db.select().from(schema.orders).where(eq(schema.orders.id, r.order!.id));
    await sendEmail(o.buyerEmail, `Quittance Dolvebi — ${o.ref}`, receiptEmail({ ...o, payMethod: 'Solde Dolvebi' }, true));
    redirect(`/commande/${o.id}?ok=${encodeURIComponent(ok)}`);
  }
  let url = '';
  try { url = await initPayment(r.order!); } catch (e) { console.error(e); redirect(`/commande/${r.order!.id}?e=${encodeURIComponent('Le prestataire de paiement ne répond pas. Réessayez depuis cette page.')}`); }
  redirect(url);
}
export async function retryPaymentAction(fd: FormData) {
  const id = F(fd).id, [o] = await db.select().from(schema.orders).where(eq(schema.orders.id, id));
  if (!o || o.status !== 'en_attente_paiement') redirect('/');
  const prov = F(fd).provider;
  if (prov && PROVIDERS[prov] && providerReady(prov) && prov !== o.payMethod) await db.update(schema.orders).set({ payMethod: prov }).where(eq(schema.orders.id, o.id));
  const [oo] = await db.select().from(schema.orders).where(eq(schema.orders.id, id));
  let url = ''; try { url = await initPayment(oo); } catch { back(`/commande/${id}`, 'e', 'Le prestataire de paiement ne répond pas.'); }
  redirect(url);
}
export async function simulatePaymentAction(fd: FormData) {
  if (!sandbox()) redirect('/');
  const r = await confirmPayment(F(fd).tx, { simulated: true });
  const [p] = await db.select().from(schema.payments).where(eq(schema.payments.txRef, F(fd).tx));
  redirect(p ? `/commande/${p.orderId}?ok=${encodeURIComponent(r.ok ? 'Paiement confirmé. Votre quittance vous a été envoyée par e-mail.' : 'Paiement non confirmé.')}` : '/');
}

/* ---------------- Espace membre ---------------- */
export async function transferAction(fd: FormData) {
  const u = await member(), f = F(fd);
  if (!(await auth.checkPassword(u, f.password))) back('/espace/transfert', 'e', 'Mot de passe incorrect.');
  try { await transferPoints(u.id, clean(f.to, 8), toCents(f.amount)); } catch (e) { back('/espace/transfert', 'e', errMsg(e)); }
  back('/espace/transfert', 'ok', 'Transfert effectué.');
}
export async function withdrawAction(fd: FormData) {
  const u = await member(), f = F(fd);
  if (!(await auth.checkPassword(u, f.password))) back('/espace/retrait', 'e', 'Mot de passe incorrect.');
  try { await requestWithdrawal(u.id, Number(f.amount.replace(',', '.')), u.currency, clean(f.method, 60), clean(f.account, 300)); } catch (e) { back('/espace/retrait', 'e', errMsg(e)); }
  back('/espace/retrait', 'ok', 'Demande de retrait envoyée. Le montant est réservé jusqu\'à son traitement.');
}
/* ---------------- Paiement échelonné (iPhone) : demande → validation par la direction → collaborateur délégué ---------------- */
export async function installmentRequestAction(fd: FormData) {
  const f = F(fd), slug = clean(f.slug, 120), back_ = `/echelonnement/${slug}`;
  const p = await productBySlug(slug);
  if (!p || !isEchelonnable(p)) back('/rayons', 'e', 'Le paiement échelonné n\'est proposé que pour les iPhone.');
  if (await limited('echelon:' + (await clientIp()), 5, 3600)) back(back_, 'e', 'Trop de demandes. Réessayez plus tard.');
  const phone = phoneOf(f.phone_cc, f.phone_num), wa = phoneOf(f.wa_cc, f.wa_num), email = clean(f.email, 120).toLowerCase();
  if (!f.ok || !phone || !wa || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || !f.firstName || !f.address) back(back_, 'e', 'Renseignez vos coordonnées complètes, dont vos numéros d\'appel et WhatsApp.');
  const sel: Record<string, string> = {}; for (const g of p!.variants) { const v = f['v:' + g.k]; if (g.o.some(o => o[0] === v && !(o.length > 2 && o[2] === 0))) sel[g.k] = v; }
  const cash = unitPrice(p!.priceXaf, p!.variants, sel), unit = echelonPrice(cash);
  const user = await auth.currentUser(), aff = await readAffiliate();
  let affiliateId: string | null = null;
  if (aff?.code) { const [a] = await db.select().from(schema.users).where(eq(schema.users.code, aff.code)); if (a && a.partnerAt && !a.blocked && a.id !== user?.id) affiliateId = a.id; }
  const id = newId(), ref = orderRef(), name = `${auth.capWords(f.firstName)} ${auth.capWords(f.lastName || '')}`.trim();
  await db.insert(schema.orders).values({ id, ref, userId: user?.id || null, buyerName: name, buyerEmail: email, buyerPhone: phone!, buyerWhatsapp: wa!, buyerCountry: clean(f.country, 60), address: clean(f.address, 200), zone: '', note: `Paiement échelonné demandé (+${ECHELON_PCT} %, prix comptant ${cash} FCFA). ${clean(f.note, 800)}`.trim(),
    items: [{ productId: p!.id, slug: p!.slug, name: p!.name, sel, qty: 1, unitXaf: unit, costXaf: p!.costXaf, pointsCents: p!.pointsCents }], subtotalXaf: unit, totalXaf: unit, payMethod: 'tranches', status: 'rdv_a_fixer',
    affiliateId, via: affiliateId ? 'lien' : '', linkId: aff?.linkId || null, pointsCents: p!.pointsCents, buyerIp: await clientIp(), tracking: { steps: [{ st: 'recue', d: new Date().toISOString() }] } });
  const bosses = await db.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.role, 'superadmin'));
  for (const b of bosses) await db.insert(schema.notifications).values({ userId: b.id, body: `Nouvelle demande de paiement échelonné ${ref} : ${p!.name} pour ${name}. À valider dans Gestion → Paiements échelonnés.` });
  await sendEmail(email, `Votre demande de paiement échelonné ${ref}`, simpleEmail(`Demande ${ref} reçue`, `Bonjour ${auth.capWords(f.firstName)},\nNous avons bien reçu votre demande de paiement échelonné pour ${p!.name} (${unit.toLocaleString('fr-FR')} FCFA, soit le prix comptant majoré de ${ECHELON_PCT} %).\nElle est en cours d'étude. Si elle est acceptée, un conseiller Dolvebi vous contactera pour convenir des échéances et signer le contrat.\nAucun paiement en espèces n'est jamais demandé.`));
  await audit(user?.id || null, 'Demande de paiement échelonné', ref, { produit: p!.name, total: unit });
  redirect(`/suivi/${ref}?e=${encodeURIComponent(email)}`);
}
export async function installmentDecisionAction(fd: FormData) {
  const u = await staff('orders.view'), f = F(fd), back_ = '/admin/echelonnements';
  const [o] = await db.select().from(schema.orders).where(eq(schema.orders.id, f.id));
  if (!o || o.payMethod !== 'tranches') back(back_, 'e', 'Demande introuvable.');
  const boss = auth.can(u, 'roles');
  if (f.op === 'valider' || f.op === 'refuser' || f.op === 'deleguer') {
    if (!boss) back(back_, 'e', 'Seul le super administrateur valide et délègue les demandes.');
    if (f.op === 'refuser') { try { await setOrderStatus(u.id, o!.id, 'annulee', await clientIp()); } catch (e) { back(back_, 'e', errMsg(e)); } back(back_, 'ok', `Demande ${o!.ref} refusée.`); }
    const [d] = f.agent ? await db.select().from(schema.users).where(eq(schema.users.id, f.agent)) : [];
    if (!d || d.role === 'membre') back(back_, 'e', 'Choisissez le collaborateur qui contactera le client.');
    if (o!.status === 'rdv_a_fixer') { try { await setOrderStatus(u.id, o!.id, 'contrat_signe', await clientIp()); } catch (e) { back(back_, 'e', errMsg(e)); } }
    await db.update(schema.orders).set({ assignedTo: d!.id }).where(eq(schema.orders.id, o!.id));
    await db.insert(schema.notifications).values({ userId: d!.id, body: `Paiement échelonné ${o!.ref} : contactez ${o!.buyerName} (${o!.buyerPhone}, WhatsApp ${o!.buyerWhatsapp}) pour ${o!.items[0]?.name || 'sa commande'}. Détails dans Gestion → Paiements échelonnés.` });
    await audit(u.id, 'Paiement échelonné délégué', o!.ref, { a: d!.code });
    back(back_, 'ok', `Demande ${o!.ref} validée et confiée à ${d!.firstName || d!.name}.`);
  }
  if (f.op === 'payee') {
    if (!boss && o!.assignedTo !== u.id) back(back_, 'e', 'Cette demande n\'est pas la vôtre.');
    try { await setOrderStatus(u.id, o!.id, 'payee', await clientIp()); } catch (e) { back(back_, 'e', errMsg(e)); }
    back(back_, 'ok', `Commande ${o!.ref} marquée payée.`);
  }
  back(back_, 'ok', 'Aucune modification.');
}
/* ---------------- Campagnes (Black Friday, soldes…) ---------------- */
export async function campaignAction(fd: FormData) {
  const u = await staff('products.edit'), f = F(fd), back_ = '/admin/campagne';
  const cur = await getCampaign();
  if (f.op === 'off') { await setSetting('campaign', { ...cur, active: false }); await audit(u.id, 'Campagne arrêtée', cur.name); revalidatePath('/', 'layout'); back(back_, 'ok', `${cur.name} arrêtée : les prix habituels sont rétablis.`); }
  const pct = Math.round(Number(f.pct) || 0), name = clean(f.name && f.name !== cur.name ? f.name : (f.preset || f.name), 40) || 'Promotion';
  if (pct < 1 || pct > 90) back(back_, 'e', 'Indiquez une remise entre 1 et 90 %.');
  const iso = (s: string) => s && !isNaN(Date.parse(s)) ? new Date(s).toISOString() : '';
  const from = iso(f.from), until = iso(f.until);
  if (from && until && Date.parse(until) <= Date.parse(from)) back(back_, 'e', 'La date de fin doit suivre la date de début.');
  const next = { active: true, name, pct, from, until, cats: fd.getAll('cats').map(String).slice(0, 50), banner: clean(f.banner, 140) };
  await setSetting('campaign', next); await audit(u.id, 'Campagne activée', name, next);
  revalidatePath('/', 'layout'); back(back_, 'ok', `${name} enregistrée : −${pct} %.`);
}
/* ---------------- Installation : catalogue de départ ---------------- */
export async function starterCatalogAction() {
  const u = await staff('roles');
  const r = await importStarterCatalog();
  await audit(u.id, 'Catalogue de départ chargé', '', r);
  revalidatePath('/', 'layout');
  back('/admin', 'ok', r.cats ? `Catalogue chargé : ${r.cats} rayons et ${r.products} produits.` : 'Le catalogue était déjà en place.');
}
/* ---------------- Paiement Orange Money / MTN MoMo (InTouch) ---------------- */
export async function mobilePayAction(fd: FormData) {
  const f = F(fd), tx = clean(f.tx, 60), back_ = `/paiement/mobile/${encodeURIComponent(tx)}`;
  const [p] = await db.select().from(schema.payments).where(eq(schema.payments.txRef, tx));
  if (!p || p.provider !== 'intouch' || p.status === 'reussi') back(back_, 'e', 'Paiement introuvable ou déjà effectué.');
  const phone = (f.phone || '').replace(/\D/g, '').replace(/^237/, ''), op = f.op === 'MTN' ? 'MTN' : 'OM';
  if (!/^6\d{8}$/.test(phone)) back(back_, 'e', 'Indiquez un numéro camerounais à 9 chiffres commençant par 6.');
  if (await limited('mobilepay:' + tx, 5, 600)) back(back_, 'e', 'Trop de tentatives. Patientez quelques minutes.');
  const [o] = await db.select().from(schema.orders).where(eq(schema.orders.id, p!.orderId));
  const [first, ...rest] = (o!.buyerName || 'Client').split(' ');
  if (sandbox()) { await db.update(schema.payments).set({ raw: { op, phone } }).where(eq(schema.payments.id, p!.id)); redirect(`/paiement/recette/${encodeURIComponent(tx)}`); }
  try {
    const r = await intouchCollect({ txRef: tx, amount: p!.amountXaf, phone, op, email: o!.buyerEmail, first, last: rest.join(' ') || first, callback: `${baseUrl()}/api/webhooks/intouch?tx=${encodeURIComponent(tx)}&t=${callbackToken(tx)}` });
    await db.update(schema.payments).set({ status: 'initie', raw: { op, phone, init: r.raw } as never }).where(eq(schema.payments.id, p!.id));
  } catch (e) { back(back_, 'e', 'La demande de paiement n\'a pas pu être envoyée : ' + (e instanceof Error ? e.message : 'opérateur indisponible') + '. Réessayez.'); }
  redirect(back_ + '?att=1');
}
export async function distributorAction(fd: FormData) {
  const u = await member(), f = F(fd), back_ = '/espace/partenaire';
  if (!f.ok) back(back_, 'e', 'Acceptez la politique d\'affiliation et la politique de commissions.');
  const phone = phoneOf(f.phone_cc, f.phone_num), whatsapp = phoneOf(f.wa_cc, f.wa_num);
  if (!phone || !whatsapp) back(back_, 'e', 'Indiquez un numéro d\'appel et un numéro WhatsApp valides.');
  await db.update(schema.users).set({ phone: phone!, whatsapp: whatsapp! }).where(eq(schema.users.id, u.id));
  try { await activateDistributor(u.id, clean(f.sponsor, 8)); } catch (e) { back(back_, 'e', errMsg(e)); }
  revalidatePath('/', 'layout'); back('/espace', 'ok', 'Bienvenue parmi les distributeurs Dolvebi : votre tableau de bord est ouvert.');
}
export async function proAction(fd: FormData) {
  const u = await member(), f = F(fd), back_ = '/espace/partenaire';
  if (!u.partnerAt) back(back_, 'e', 'Devenez d\'abord distributeur (gratuit).');
  if (u.proAt) back(back_, 'ok', 'Vous êtes déjà Distributeur Pro certifié.');
  if (!f.ok) back(back_, 'e', 'Acceptez la politique de commissions.');
  const prov = PROVIDERS[f.method] && providerReady(f.method) ? f.method : Object.keys(PROVIDERS).find(providerReady);
  if (!prov) back(back_, 'e', 'Le paiement en ligne n\'est pas encore disponible. Réessayez plus tard.');
  const o = await createProOrder(u, prov!); let url = '';
  try { url = await initPayment(o); } catch { back(back_, 'e', 'Le prestataire de paiement ne répond pas.'); }
  redirect(url);
}
export async function topupAction(fd: FormData) {
  const u = await member(), f = F(fd), back_ = '/espace/recharge';
  const amount = Math.round(Number(String(f.amount || '').replace(/[\s.,]/g, '')));
  if (!(amount >= 1000)) back(back_, 'e', 'Montant minimum : 1 000 FCFA.');
  if (amount > 5_000_000) back(back_, 'e', 'Montant maximum par recharge : 5 000 000 FCFA.');
  const prov = PROVIDERS[f.provider] && providerReady(f.provider) ? f.provider : '';
  if (!prov) back(back_, 'e', 'Choisissez un moyen de paiement disponible.');
  if (await limited('topup:' + u.id, 10, 3600)) back(back_, 'e', 'Trop de demandes de recharge. Réessayez dans une heure.');
  const o = await createTopupOrder(u, amount, prov); let url = '';
  await audit(u.id, 'Recharge demandée', o.ref, { amount, provider: prov });
  try { url = await initPayment(o); } catch { back(back_, 'e', 'Le prestataire de paiement ne répond pas. Réessayez.'); }
  redirect(url);
}
export async function linkAction(fd: FormData) {
  const u = await member(), pid = Number(F(fd).product);
  const [p] = await db.select().from(schema.products).where(eq(schema.products.id, pid)); if (!p) back('/espace/liens', 'e', 'Produit introuvable.');
  await db.insert(schema.links).values({ userId: u.id, productId: pid }).onConflictDoNothing();
  back('/espace/liens', 'ok', 'Lien créé : copiez-le et partagez-le.');
}
export async function unlinkAction(fd: FormData) {
  const u = await member(); await db.delete(schema.links).where(and(eq(schema.links.id, Number(F(fd).id)), eq(schema.links.userId, u.id)));
  revalidatePath('/espace/liens');
}
export async function profileAction(fd: FormData) {
  const u = await member(), f = F(fd);
  const firstName = auth.capWords(clean(f.firstName, 50)), lastName = auth.capWords(clean(f.lastName, 50)), phone = phoneOf(f.phone_cc, f.phone_num), whatsapp = phoneOf(f.wa_cc, f.wa_num);
  if (!firstName || !lastName) back('/espace/profil', 'e', 'Renseignez votre prénom et votre nom.');
  if (!phone || !whatsapp) back('/espace/profil', 'e', 'Indiquez un numéro d\'appel et un numéro WhatsApp valides.');
  await db.update(schema.users).set({ firstName, lastName, name: `${firstName} ${lastName}`, phone: phone!, whatsapp: whatsapp!, country: clean(f.country, 60) }).where(eq(schema.users.id, u.id));
  back('/espace/profil', 'ok', 'Profil enregistré.');
}
export async function avatarAction(fd: FormData) {
  const u = await member();
  if (F(fd).op === 'remove') { await dropLocal(u.avatar); await db.update(schema.users).set({ avatar: null }).where(eq(schema.users.id, u.id)); back('/espace/profil', 'ok', 'Photo retirée.'); }
  let url = '';
  try { url = await saveImage(fd.get('photo') as File | null, { owner: u.id, folder: 'avatars', size: 320, square: true }); } catch (e) { back('/espace/profil', 'e', e instanceof UploadError ? e.message : 'Envoi impossible. Réessayez.'); }
  await dropLocal(u.avatar);
  await db.update(schema.users).set({ avatar: url }).where(eq(schema.users.id, u.id));
  revalidatePath('/', 'layout'); back('/espace/profil', 'ok', 'Photo de profil mise à jour.');
}
export async function passwordAction(fd: FormData) {
  const u = await member(), f = F(fd); if (f.next !== f.next2) back('/espace/parametres', 'e', 'Les deux mots de passe ne correspondent pas.');
  const err = await auth.changePassword(u, f.current, f.next); back('/espace/parametres', err ? 'e' : 'ok', err || 'Mot de passe modifié.');
}
export async function readAllAction() { const u = await member(); await db.update(schema.notifications).set({ readAt: new Date() }).where(eq(schema.notifications.userId, u.id)); revalidatePath('/espace/notifications'); }

/* ---------------- Administration ---------------- */
export async function orderStatusAction(fd: FormData) {
  const u = await staff('orders.status'), f = F(fd);
  try { await setOrderStatus(u.id, f.id, f.status, await clientIp()); } catch (e) { back('/admin/commandes', 'e', e instanceof Error ? e.message : 'Erreur'); }
  back('/admin/commandes', 'ok', 'Statut mis à jour.');
}
export async function releaseAction(fd: FormData) { const u = await staff('commissions'); const n = await releaseNow(u.id, F(fd).id); back('/admin/commissions', 'ok', `${n} commission(s) libérée(s).`); }
export async function withdrawalAction(fd: FormData) {
  const u = await staff('finance'), f = F(fd);
  if (f.ok === '1' && !f.reference) back('/admin/retraits', 'e', 'Indiquez la référence du versement effectué.');
  try { await processWithdrawal(u.id, f.id, f.ok === '1', clean(f.reference, 80), clean(f.note, 200)); } catch (e) { back('/admin/retraits', 'e', errMsg(e)); }
  back('/admin/retraits', 'ok', 'Retrait traité.');
}
export async function memberAction(fd: FormData) {
  const u = await staff('members.view'), f = F(fd), [t] = await db.select().from(schema.users).where(eq(schema.users.id, f.id));
  if (!t) back('/admin/membres', 'e', 'Membre introuvable.');
  if (f.op === 'block' && (t.id === u.id || t.role === 'superadmin')) back(`/admin/membres/${t.id}`, 'e', 'Ce compte ne peut pas être bloqué : c\'est le compte du super administrateur.');
  if (f.op === 'role' && t.role === 'superadmin') back('/admin/membres', 'e', 'Le rôle du super administrateur ne se modifie pas ici.');
  if (f.op === 'block' && auth.can(u, '*')) { await db.update(schema.users).set({ blocked: !t.blocked }).where(eq(schema.users.id, t.id)); if (!t.blocked) await db.delete(schema.sessions).where(eq(schema.sessions.userId, t.id)); await audit(u.id, t.blocked ? 'Compte débloqué' : 'Compte bloqué', t.code); }
  if (f.op === 'role' && auth.can(u, 'roles') && (f.role === 'membre' || auth.allRoles()[f.role]) && f.role !== 'superadmin') { await db.update(schema.users).set({ role: f.role }).where(eq(schema.users.id, t.id)); await audit(u.id, 'Rôle attribué', t.code, { role: f.role }); }
  if (f.op === 'partner' && auth.can(u, '*')) { if (t.partnerAt) { await db.update(schema.users).set({ partnerAt: null, proAt: null }).where(eq(schema.users.id, t.id)); await db.insert(schema.notifications).values({ userId: t.id, body: 'Votre statut de distributeur a été suspendu par l\'administration.' }); await audit(u.id, 'Statut distributeur retiré', t.code); } else { try { await activateDistributor(t.id, clean(f.sponsor, 8) || ROOT_CODE); } catch (e) { back(`/admin/membres/${t.id}`, 'e', errMsg(e)); } await audit(u.id, 'Distributeur activé par l\'administration', t.code); } }
  if (f.op === 'pro' && auth.can(u, '*')) { if (!t.partnerAt) back(`/admin/membres/${t.id}`, 'e', 'Activez d\'abord le statut distributeur.'); const plan = await getPlan(); await db.transaction(tx => activatePro(tx, t.id, 'ADM-' + t.code, plan, f.paid === '1')); await audit(u.id, 'Pro certifié par l\'administration', t.code, { paye: f.paid === '1' }); }
  if (f.op === 'zone' && auth.can(u, '*') && f.zone in ZONES) { await db.update(schema.users).set({ currency: f.zone }).where(eq(schema.users.id, t.id)); await audit(u.id, 'Zone monétaire modifiée', t.code, { zone: f.zone }); }
  if (f.op === 'msg' && auth.can(u, 'messages') && f.body) { await db.insert(schema.notifications).values({ userId: t.id, body: clean(f.body, 600) }); await sendEmail(t.email, 'Message de Dolvebi', simpleEmail('Message de Dolvebi', clean(f.body, 600))); await audit(u.id, 'Message envoyé', t.code); }
  const ret = f.ret === 'fiche' ? `/admin/membres/${t.id}` : `/admin/membres?q=${encodeURIComponent(t.code)}`;
  if (f.op === 'adjust' && auth.can(u, 'roles')) { const c = toCents(f.amount); if (!c || !f.reason) back(ret, 'e', 'Montant et motif requis.'); try { await adjust(u.id, t.id, c, clean(f.reason, 200), f.unit === 'usd' ? 'usd' : 'pt'); } catch (e) { back(ret, 'e', errMsg(e)); } }
  if (f.op === 'identity' && auth.can(u, '*')) {
    const firstName = auth.capWords(clean(f.firstName, 50)), lastName = auth.capWords(clean(f.lastName, 50)), email = clean(f.email, 120).toLowerCase();
    if (!firstName || !lastName || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) back(ret, 'e', 'Prénom, nom et e-mail valides requis.');
    if (email !== t.email) { const [x] = await db.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.email, email)); if (x) back(ret, 'e', 'Cette adresse e-mail est déjà utilisée.'); }
    const phone = phoneOf(f.phone_cc, f.phone_num) || t.phone, whatsapp = phoneOf(f.wa_cc, f.wa_num) || t.whatsapp;
    await db.update(schema.users).set({ firstName, lastName, name: `${firstName} ${lastName}`, email, phone, whatsapp, country: clean(f.country, 60) || t.country, staffNote: clean(f.note, 600) }).where(eq(schema.users.id, t.id));
    await audit(u.id, 'Compte modifié', t.code, email !== t.email ? { email: 'corrigé' } : null);
  }
  back(ret, 'ok', 'Opération enregistrée.');
}
export async function stockAction(fd: FormData) {
  const u = await staff('products.stock'), f = F(fd), id = Number(f.id) || 0, n = Math.max(0, Math.floor(Number(f.stock) || 0));
  const [p] = await db.select({ name: schema.products.name, stock: schema.products.stock }).from(schema.products).where(eq(schema.products.id, id));
  const ret = /^\/admin\//.test(f.ret) ? f.ret : '/admin/stock';
  if (!p) back(ret, 'e', 'Produit introuvable.');
  await db.update(schema.products).set({ stock: n }).where(eq(schema.products.id, id));
  await audit(u.id, 'Stock modifié', p!.name, { avant: p!.stock, apres: n });
  revalidatePath('/', 'layout'); back(ret, 'ok', `${p!.name} : ${n ? n + ' en stock' : 'en rupture'}.`);
}
export async function productDeleteAction(fd: FormData) {
  const u = await staff('products.edit'), id = Number(F(fd).id) || 0;
  const [p] = await db.select({ name: schema.products.name, slug: schema.products.slug }).from(schema.products).where(eq(schema.products.id, id));
  if (!p) back('/admin/produits', 'e', 'Produit introuvable.');
  await db.delete(schema.links).where(eq(schema.links.productId, id));
  await db.delete(schema.products).where(eq(schema.products.id, id));      // les commandes gardent leur copie du produit
  await audit(u.id, 'Produit supprimé', p!.name, { id });
  revalidatePath('/', 'layout'); back('/admin/produits', 'ok', `« ${p!.name} » supprimé.`);
}
export async function productAction(fd: FormData) {
  const u = await staff('products.stock'), f = F(fd), id = Number(f.id) || 0, full = auth.can(u, 'products.edit');
  if (f.op === 'stock') { await db.update(schema.products).set({ stock: Math.max(0, Number(f.stock) || 0), ...(full && f.price ? { priceXaf: Math.max(0, Number(f.price) || 0) } : {}), ...(full && f.points !== undefined && f.points !== '' ? { pointsCents: Math.max(0, toCents(f.points) || 0) } : {}), updatedAt: new Date() }).where(eq(schema.products.id, id)); await audit(u.id, 'Produit mis à jour', String(id), { stock: f.stock, price: f.price }); back('/admin/produits' + (f.q ? '?q=' + encodeURIComponent(f.q) : ''), 'ok', 'Enregistré.'); }
  if (!full) back('/admin/produits', 'e', 'Droits insuffisants.');
  if (f.op === 'delete') {
    const [p] = await db.select().from(schema.products).where(eq(schema.products.id, id)); if (!p) back('/admin/produits', 'e', 'Produit introuvable.');
    const used = await db.select({ id: schema.orders.id }).from(schema.orders).where(sql`${schema.orders.items} @> ${JSON.stringify([{ productId: id }])}::jsonb`).limit(1);
    if (used.length) { await db.update(schema.products).set({ active: false, updatedAt: new Date() }).where(eq(schema.products.id, id)); await audit(u.id, 'Produit retiré (conservé : présent dans des commandes)', p!.name); back('/admin/produits', 'ok', 'Ce produit figure dans des commandes : il a été retiré des rayons et conservé pour l\'historique.'); }
    await db.delete(schema.links).where(eq(schema.links.productId, id));
    await db.delete(schema.products).where(eq(schema.products.id, id));
    for (const im of p!.images) await dropLocal(im);
    await audit(u.id, 'Produit supprimé', p!.name, { slug: p!.slug }); back('/admin/produits', 'ok', 'Produit supprimé définitivement.');
  }
  const specs = (f.specs || '').split('\n').map(l => l.split(/\s*:\s*/)).filter(a => a[0] && a.length > 1).map(a => [a[0].trim(), a.slice(1).join(' : ').trim()] as [string, string]);
  const variants = (f.variants || '').split('\n').map(l => { const i = l.indexOf(':'); if (i < 0) return null; return { k: l.slice(0, i).trim(), o: l.slice(i + 1).split('|').map(o => { const out = /\[(épuisé|epuise|rupture)\]/i.test(o), t = o.replace(/\[(épuisé|epuise|rupture)\]/ig, '').trim(), mm = t.match(/^(.*?)\s*\(([+-]?\d+)\)$/), r = (mm ? [mm[1], Number(mm[2])] : [t, 0]) as [string, number] | [string, number, number]; if (out) (r as unknown as number[]).push(0); return r; }).filter(o => o[0]) }; }).filter(Boolean) as SchemaT.Variant[];
  const zones = fd.getAll('zones').map(String).filter(z => z in ZONES);
  const images = (f.images || '').split('\n').map(s => s.trim()).filter(isImageUrl);
  for (let i = 0; i < images.length; i++) if (/^https:\/\//.test(images[i]) && !/res\.cloudinary\.com/.test(images[i])) {   // lien externe : la photo est copiée chez Dolvebi
    try { images[i] = await importImageUrl(images[i], { owner: u.id, folder: 'produits', size: 1200 }); } catch { /* lien conservé tel quel */ }
  }
  for (const file of fd.getAll('photos')) {
    if (!(file instanceof File) || !file.size || images.length >= 8) continue;
    try { images.push(await saveImage(file, { owner: u.id, folder: 'produits', size: 1200 })); } catch (e) { back(`/admin/produits/${id || 'nouveau'}`, 'e', e instanceof UploadError ? e.message : 'Envoi d\'une photo impossible.'); }
  }
  images.splice(8);
  const variantImages: Record<string, string[]> = {}; for (const l of (f.vimg || '').split('\n')) { const i = l.indexOf(':'); if (i < 1) continue; const k = l.slice(0, i).trim(), urls = l.slice(i + 1).split(/[,\s]+/).map(s => s.trim()).filter(isImageUrl).slice(0, 6); if (k && urls.length) variantImages[k] = urls; }
  let supplierId: string | null = f.supplier || null;
  if (supplierId) { const [sp] = await db.select({ st: schema.suppliers.status }).from(schema.suppliers).where(eq(schema.suppliers.userId, supplierId)); if (sp?.st !== 'valide') supplierId = null; }
  const v = { variantImages, zones: zones.length === Object.keys(ZONES).length ? [] : zones, supplierId, commissionPct: Math.min(90, Math.max(0, Math.round(Number(f.commission) || 10))), name: clean(f.name, 160), brand: clean(f.brand, 60), model: clean(f.model, 60), categoryId: f.category, description: String(f.description ?? '').trim(), specs, variants, images, priceXaf: Number(f.price) || 0, oldPriceXaf: Number(f.old) || null, costXaf: Number(f.cost) || 0, costEstimated: !!f.estimated, pointsCents: f.points ? toCents(f.points) || 0 : defaultPointsCents(Number(f.price) || 0, await getPlan()), stock: Number(f.stock) || 0, warrantyMonths: Number(f.warranty) || 0, active: !!f.active, updatedAt: new Date() };
  if (!zones.length) back(`/admin/produits/${id || 'nouveau'}`, 'e', 'Choisissez au moins une zone de vente.');
  if (!v.name || !v.brand || !v.categoryId || !v.priceXaf) back(`/admin/produits/${id || 'nouveau'}`, 'e', 'Nom, marque, catégorie et prix sont obligatoires.');
  if (id) await db.update(schema.products).set(v).where(eq(schema.products.id, id));
  else { const base = v.name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60); await db.insert(schema.products).values({ ...v, slug: base + '-' + Math.random().toString(36).slice(2, 6) }); }
  await audit(u.id, id ? 'Produit modifié' : 'Produit créé', v.name, { price: v.priceXaf }); back('/admin/produits', 'ok', 'Produit enregistré.');
}
export async function categoryAction(fd: FormData) {
  const u = await staff('categories'), f = F(fd), [c] = f.id ? await db.select().from(schema.categories).where(eq(schema.categories.id, f.id)) : [undefined];
  if (f.op === 'add' && c && c.level < 5 && f.name) { const id = c.id + '-' + f.name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').slice(0, 20) + Math.random().toString(36).slice(2, 4); await db.insert(schema.categories).values({ id, name: clean(f.name, 80), parentId: c.id, level: c.level + 1, position: 9999 }); }
  if (f.op === 'add-root' && f.name) await db.insert(schema.categories).values({ id: f.name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').slice(0, 40), name: clean(f.name, 80), level: 1, icon: 'grid', position: 9999 }).onConflictDoNothing();
  if (f.op === 'rename' && c && f.name) await db.update(schema.categories).set({ name: clean(f.name, 80) }).where(eq(schema.categories.id, c.id));
  if (f.op === 'toggle' && c) await db.update(schema.categories).set({ hidden: !c.hidden }).where(eq(schema.categories.id, c.id));
  if (f.op === 'image' && c) { let url = ''; try { url = await saveImage(fd.get('photo') as File | null, { owner: u.id, folder: 'rayons', size: 1200 }); } catch (e) { back('/admin/categories', 'e', e instanceof UploadError ? e.message : 'Envoi impossible.'); } await dropLocal(c.image); await db.update(schema.categories).set({ image: url }).where(eq(schema.categories.id, c.id)); }
  if (f.op === 'delete' && c) { const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.products).where(eq(schema.products.categoryId, c.id)); const [{ k }] = await db.select({ k: sql<number>`count(*)::int` }).from(schema.categories).where(eq(schema.categories.parentId, c.id)); if (n || k) back('/admin/categories', 'e', 'Cette catégorie contient encore des produits ou des sous-catégories.'); await db.delete(schema.categories).where(eq(schema.categories.id, c.id)); }
  await audit(u.id, 'Catégorie : ' + f.op, f.id || f.name); revalidatePath('/', 'layout'); back('/admin/categories', 'ok', 'Catégories mises à jour.');
}
export async function promoAction(fd: FormData) {
  const u = await staff('categories'), f = F(fd);
  if (f.op === 'add') { const pct = Number(f.percent); if (!f.code || !(pct > 0 && pct <= 90)) back('/admin/promotions', 'e', 'Code et pourcentage (1 à 90) requis.'); await db.insert(schema.promoCodes).values({ code: f.code.toUpperCase(), percent: pct }).onConflictDoUpdate({ target: schema.promoCodes.code, set: { percent: pct, active: true } }); }
  if (f.op === 'toggle') { const [p] = await db.select().from(schema.promoCodes).where(eq(schema.promoCodes.code, f.code)); if (p) await db.update(schema.promoCodes).set({ active: !p.active }).where(eq(schema.promoCodes.code, f.code)); }
  if (f.op === 'delete') await db.delete(schema.promoCodes).where(eq(schema.promoCodes.code, f.code));
  await audit(u.id, 'Code promo : ' + f.op, f.code); back('/admin/promotions', 'ok', 'Promotions mises à jour.');
}
export async function messageAction(fd: FormData) {
  const u = await staff('messages'), f = F(fd), site = await getSite();
  if (f.op === 'news' && f.body) await db.insert(schema.notifications).values({ userId: null, body: clean(f.body, 600) });
  if (f.op === 'banner') await setSetting('site', { ...site, banner: clean(f.banner, 160) });
  if (f.op === 'testi' && f.body && f.author) await db.insert(schema.testimonials).values({ body: clean(f.body, 500), author: clean(f.author, 80) });
  if (f.op === 'testi-del') await db.delete(schema.testimonials).where(eq(schema.testimonials.id, Number(f.id)));
  if (f.op === 'news-del') await db.delete(schema.notifications).where(eq(schema.notifications.id, Number(f.id)));
  await audit(u.id, 'Messages : ' + f.op); back('/admin/messages', 'ok', 'Enregistré.');
}
export async function planAction(fd: FormData) {
  const u = await staff('commissions'), f = F(fd), plan = await getPlan(), num = (v: string) => Math.max(0, Number(String(v || '').replace(',', '.')) || 0);
  const next = { ...DEFAULT_PLAN, ...plan, partnerFee: num(f.partnerFee) || plan.partnerFee, partnerBonus: Math.min(num(f.partnerBonus), num(f.partnerFee) || plan.partnerFee), distPct: num(f.distPct) || plan.distPct, gens: [0, 1, 2].map(i => num(f['gen' + i])), releaseDays: num(f.releaseDays), transferDailyCapCents: toCents(f.cap) || plan.transferDailyCapCents, minWithdrawUsdCents: toCents(f.minw) || plan.minWithdrawUsdCents };
  await setSetting('plan', next); await audit(u.id, 'Plan de gains modifié', '', next);
  if (f.apply === '1' && auth.can(u, 'products.edit')) { const ps = await db.select({ id: schema.products.id, pr: schema.products.priceXaf }).from(schema.products); for (const p of ps) await db.update(schema.products).set({ pointsCents: defaultPointsCents(p.pr, next) }).where(eq(schema.products.id, p.id)); await audit(u.id, 'Points recalculés', `${ps.length} produits à ${next.distPct} % du prix`); }
  back('/admin/plan', 'ok', 'Plan enregistré.');
}
/* ---------------- Suivi de livraison ---------------- */
export async function trackingAction(fd: FormData) {
  const u = await staff('orders.status'), f = F(fd), [o] = await db.select().from(schema.orders).where(eq(schema.orders.id, f.id));
  if (!o) back('/admin/commandes', 'e', 'Commande introuvable.');
  const t: Tracking = { ...(o!.tracking || {}), carrier: clean(f.carrier, 60), no: clean(f.no, 60), eta: /^\d{4}-\d{2}-\d{2}$/.test(f.eta) ? f.eta : '', url: /^https:\/\//.test(f.url) ? clean(f.url, 300) : '', note: clean(f.note, 300) };
  await db.update(schema.orders).set({ tracking: t }).where(eq(schema.orders.id, o!.id));
  if (t.note && o!.userId) await db.insert(schema.notifications).values({ userId: o!.userId, body: `Commande ${o!.ref} : ${t.note}` });
  if (t.note) await sendEmail(o!.buyerEmail, `Commande ${o!.ref} : suivi de livraison`, simpleEmail(`Commande ${o!.ref}`, `${t.note}${t.carrier ? `\nTransporteur : ${t.carrier}` : ''}${t.no ? `\nN° de suivi : ${t.no}` : ''}`));
  await audit(u.id, 'Suivi de livraison', o!.ref, { no: t.no });
  back('/admin/commandes', 'ok', 'Suivi enregistré.');
}
/* ---------------- Équipe : rôles et identifiants (super administrateur) ---------------- */
export async function staffAction(fd: FormData) {
  const u = await staff('roles'), f = F(fd), back_ = '/admin/equipe';
  if (f.op === 'create') {
    // Poste de gestion : le super administrateur crée directement le compte de son collaborateur
    const email = clean(f.email, 120).toLowerCase(), first = auth.capWords(f.first || ''), last = auth.capWords(f.last || '');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || !first) back(back_, 'e', 'Indiquez au moins le prénom et une adresse e-mail valide.');
    if (!auth.allRoles()[f.role] || f.role === 'superadmin') back(back_, 'e', 'Choisissez un rôle.');
    const pw = auth.passwordIssue(f.password || ''); if (pw) back(back_, 'e', 'Mot de passe provisoire : ' + pw);
    const [ex] = await db.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.email, email));
    if (ex) back(back_, 'e', 'Un compte existe déjà avec cette adresse : utilisez « Attribuer un rôle » avec son identifiant.');
    let code = memberCode(); for (let i = 0; i < 5; i++) { const [c] = await db.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.code, code)); if (!c && code !== 'DREX0001') break; code = memberCode(); }
    const id = newId();
    await db.insert(schema.users).values({ id, email, passwordHash: await bcrypt.hash(f.password, 12), name: `${first} ${last}`.trim(), firstName: first, lastName: last, phone: clean(f.phone, 30), whatsapp: clean(f.phone, 30), code, role: f.role, mode: 'client', emailVerifiedAt: new Date(), country: '' });
    await db.insert(schema.wallets).values({ userId: id, weekStart: mondayISO() }).onConflictDoNothing();
    await db.insert(schema.notifications).values({ userId: id, body: `Bienvenue dans l'équipe Dolvebi : ${auth.roleName(f.role)}. Changez votre mot de passe provisoire dans Paramètres.` });
    await audit(u.id, 'Compte d\'équipe créé', code, { role: f.role, email });
    back(back_, 'ok', `Compte créé : ${first} · ${code} · ${auth.roleName(f.role)}. Communiquez-lui son adresse e-mail et son mot de passe provisoire.`);
  }
  if (f.op === 'assign') {
    const [t] = await db.select().from(schema.users).where(eq(schema.users.code, clean(f.code, 8).toUpperCase()));
    if (!t) back(back_, 'e', 'Identifiant introuvable : la personne doit d\'abord créer son compte Dolvebi.');
    if (t!.role === 'superadmin') back(back_, 'e', 'Le super administrateur a déjà tous les droits.');
    if (!auth.allRoles()[f.role] || f.role === 'superadmin') back(back_, 'e', 'Rôle inconnu.');
    await db.update(schema.users).set({ role: f.role }).where(eq(schema.users.id, t!.id));
    await db.insert(schema.notifications).values({ userId: t!.id, body: `Vous faites désormais partie de l'équipe Dolvebi : ${auth.roleName(f.role)}. Le menu Gestion est disponible.` });
    await audit(u.id, 'Rôle attribué', t!.code, { role: f.role });
  }
  if (f.op === 'remove') { await db.update(schema.users).set({ role: 'membre' }).where(and(eq(schema.users.id, f.id), sql`${schema.users.role} <> 'superadmin'`)); await audit(u.id, 'Retiré de l\'équipe', f.id); }
  if (f.op === 'role-add' || f.op === 'role-del') {
    const [s] = await db.select().from(schema.settings).where(eq(schema.settings.key, 'roles')), roles = { ...((s?.value as Record<string, { n: string; p: string[] }>) || {}) };
    if (f.op === 'role-add') { const n = clean(f.name, 40), p = fd.getAll('perms').map(String).filter(x => x in auth.PERM_LABELS); if (!n || !p.length) back(back_, 'e', 'Donnez un nom au rôle et cochez au moins une permission.'); roles['r' + Math.random().toString(36).slice(2, 8)] = { n, p }; }
    else { const [x] = await db.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.role, f.key)).limit(1); if (x) back(back_, 'e', 'Ce rôle est encore attribué.'); delete roles[f.key]; }
    await setSetting('roles', roles); auth.setCustomRoles(roles); await audit(u.id, f.op === 'role-add' ? 'Rôle créé' : 'Rôle supprimé', f.name || f.key);
  }
  back(back_, 'ok', 'Équipe mise à jour.');
}
export async function siteAction(fd: FormData) {
  const u = await staff('*'), f = F(fd), site = await getSite();
  const fees: Record<string, number> = {}; Object.keys(f).filter(k => k.startsWith('fee:')).forEach(k => fees[k.slice(4)] = Number(f[k]) || 0);
  const rates = site.rates;
  const url = (v: string) => /^https:\/\//.test(v) ? v : '';
  const delays: Record<string, string> = {}; Object.keys(f).filter(k => k.startsWith('dl:')).forEach(k => delays[k.slice(3)] = clean(f[k], 40));
  await setSetting('site', { ...site, orderWa: clean(f.orderWa, 24), availTel: clean(f.availTel, 24), availWa: url(f.availWa), office: clean(f.office, 200), delays, wa: clean(f.wa, 20), remise: Math.max(0, Math.min(50, Number(f.remise) || 0)), fees, rates, bank: clean(f.bank, 400), video: url(f.video), poster: url(f.poster), lowStock: Math.max(0, Number(f.lowStock) || 5) });
  await audit(u.id, 'Paramètres modifiés'); back('/admin/parametres', 'ok', 'Paramètres enregistrés.');
}
export async function fraudAction(fd: FormData) { const u = await staff('finance'); await db.update(schema.fraudFlags).set({ resolved: true }).where(eq(schema.fraudFlags.id, Number(F(fd).id))); await audit(u.id, 'Alerte traitée', F(fd).id); back('/admin/fraude', 'ok', 'Alerte marquée comme traitée.'); }

export async function refundAction(fd: FormData) {
  const u = await staff('finance'), f = F(fd);
  try { await setOrderStatus(u.id, f.id, 'remboursee', await clientIp()); } catch (e) { back('/admin/remboursements', 'e', e instanceof Error ? e.message : 'Erreur'); }
  const r = f.provider === '1' ? await refundAtProvider(f.id) : { ok: true, info: 'remboursement effectué hors plateforme' };
  await audit(u.id, 'Remboursement', f.id, r);
  back('/admin/remboursements', r.ok ? 'ok' : 'e', r.ok ? `Commande remboursée (${r.info}). Les commissions liées ont été annulées.` : `Commande passée en « Remboursée », commissions annulées, mais le prestataire n'a pas remboursé : ${r.info}. Effectuez-le manuellement.`);
}
export async function recheckPaymentAction(fd: FormData) {
  await staff('finance'); const r = await confirmPayment(F(fd).tx);
  back('/admin/paiements', r.ok ? 'ok' : 'e', r.ok ? 'Paiement confirmé par le prestataire.' : 'Le prestataire ne confirme pas ce paiement.');
}

/* ---------------- Vérification d'identité (membre) ---------------- */
export async function kycAction(fd: FormData) {
  const u = await member(), f = F(fd), back_ = '/espace/identite';
  const type = ['cni', 'passeport', 'permis'].includes(f.docType) ? f.docType : '';
  const number = clean(f.number, 40), exp = /^\d{4}-\d{2}-\d{2}$/.test(f.expires) ? f.expires : '';
  if (!type || !number || !exp) back(back_, 'e', 'Renseignez le type, le numéro et la date d\'expiration de la pièce.');
  if (exp <= new Date().toISOString().slice(0, 10)) back(back_, 'e', 'La pièce doit être en cours de validité.');
  const [cur] = await db.select().from(schema.kyc).where(eq(schema.kyc.userId, u.id));
  if (cur?.status === 'en_attente') back(back_, 'e', 'Une pièce est déjà en cours de vérification.');
  let recto = '', verso: string | null = null;
  try {
    recto = await savePrivate(fd.get('recto') as File | null, u.id, 'kyc', false);
    if (type !== 'passeport') verso = await savePrivate(fd.get('verso') as File | null, u.id, 'kyc', false);
  } catch (e) { await dropPrivate(recto); back(back_, 'e', e instanceof UploadError ? e.message : 'Envoi impossible. Réessayez.'); }
  if (cur) { await dropPrivate(cur.rectoId); await dropPrivate(cur.versoId); }
  const row = { docType: type, docNumber: number, expiresOn: exp, rectoId: recto, versoId: verso, status: 'en_attente', note: '', submittedAt: new Date(), decidedAt: null, decidedBy: null };
  await db.insert(schema.kyc).values({ userId: u.id, ...row }).onConflictDoUpdate({ target: schema.kyc.userId, set: row });
  await audit(u.id, 'Pièce d\'identité envoyée', u.code, { type });
  back(back_, 'ok', 'Pièce envoyée : l\'administration va la vérifier.');
}

/* ---------------- Option Fournisseur (membre) ---------------- */
export async function supplierAction(fd: FormData) {
  const u = await member(), f = F(fd), back_ = '/espace/fournisseur';
  const v = { shop: clean(f.shop, 120), rccm: clean(f.rccm, 60), nif: clean(f.nif, 40), country: clean(f.country, 60), city: clean(f.city, 60), products: clean(f.products, 200) };
  const phone = phoneOf(f.phone_cc, f.phone_num);
  if (Object.values(v).some(x => !x) || !phone) back(back_, 'e', 'Renseignez tous les champs, dont le NIF et le registre de commerce.');
  const [cur] = await db.select().from(schema.suppliers).where(eq(schema.suppliers.userId, u.id));
  if (cur && cur.status !== 'refuse') back(back_, 'e', 'Votre demande est déjà enregistrée.');
  let docId = '';
  try { docId = await savePrivate(fd.get('doc') as File | null, u.id, 'registre', true); } catch (e) { back(back_, 'e', e instanceof UploadError ? e.message : 'Envoi impossible. Réessayez.'); }
  if (cur) await dropPrivate(cur.docId);
  const file = fd.get('doc') as File | null, row = { ...v, phone: phone!, docId, docName: (file?.name || '').slice(0, 120), status: 'en_attente', note: '', submittedAt: new Date(), decidedAt: null, decidedBy: null };
  await db.insert(schema.suppliers).values({ userId: u.id, ...row }).onConflictDoUpdate({ target: schema.suppliers.userId, set: row });
  await audit(u.id, 'Demande fournisseur', v.shop, { rccm: v.rccm, nif: v.nif });
  back(back_, 'ok', 'Demande envoyée : l\'administration va la vérifier.');
}

/* ---------------- Décisions de l'administration : identité et fournisseurs ---------------- */
export async function kycDecisionAction(fd: FormData) {
  const u = await staff('members.view'), f = F(fd), ok = f.op === 'valider';
  if (!auth.can(u, '*') && !auth.can(u, 'finance')) back('/admin/identites', 'e', 'Droits insuffisants.');
  const [k] = await db.select().from(schema.kyc).where(eq(schema.kyc.userId, f.id)); if (!k) back('/admin/identites', 'e', 'Pièce introuvable.');
  if (ok && String(k!.expiresOn) < new Date().toISOString().slice(0, 10)) back('/admin/identites', 'e', 'Pièce expirée : validation impossible.');
  const note = clean(f.note, 300); if (!ok && !note) back('/admin/identites', 'e', 'Indiquez le motif communiqué au membre.');
  await db.update(schema.kyc).set({ status: ok ? 'valide' : 'refuse', note, decidedAt: new Date(), decidedBy: u.id }).where(eq(schema.kyc.userId, f.id));
  await db.insert(schema.notifications).values({ userId: f.id, body: ok ? 'Votre identité est vérifiée : vous pouvez transférer et retirer vos commissions.' : `Votre pièce d'identité n'a pas été acceptée : ${note}. Envoyez une pièce valide depuis « Vérification d'identité ».` });
  await audit(u.id, ok ? 'Identité vérifiée' : 'Identité refusée', f.id, { note });
  back(f.ret || '/admin/identites', 'ok', ok ? 'Identité validée.' : 'Pièce refusée.');
}
export async function supplierDecisionAction(fd: FormData) {
  const u = await staff('members.view'), f = F(fd), op = f.op;
  if (!auth.can(u, '*')) back('/admin/fournisseurs', 'e', 'Droits insuffisants.');
  const [s] = await db.select().from(schema.suppliers).where(eq(schema.suppliers.userId, f.id)); if (!s) back('/admin/fournisseurs', 'e', 'Demande introuvable.');
  const note = clean(f.note, 300); if (op !== 'valider' && !note) back('/admin/fournisseurs', 'e', 'Indiquez le motif communiqué au membre.');
  const status = op === 'valider' ? 'valide' : 'refuse';
  await db.update(schema.suppliers).set({ status, note, decidedAt: new Date(), decidedBy: u.id }).where(eq(schema.suppliers.userId, f.id));
  if (status !== 'valide') await db.update(schema.products).set({ active: false }).where(eq(schema.products.supplierId, f.id));
  await db.insert(schema.notifications).values({ userId: f.id, body: status === 'valide' ? `Vous êtes Fournisseur Dolvebi : « ${s!.shop} » est validé. Notre équipe vous contacte pour publier vos produits.` : `Votre statut de fournisseur n'a pas été retenu : ${note}. Votre compte distributeur reste actif.` });
  await audit(u.id, status === 'valide' ? 'Fournisseur validé' : 'Fournisseur refusé ou retiré', s!.shop, { note });
  back(f.ret || '/admin/fournisseurs', 'ok', 'Décision enregistrée.');
}
