import { liveCampaign } from './settings';
import { getTree } from './catalog';
import { withCampaign } from '@/lib/shared';
import { cookies } from 'next/headers';
import { eq, inArray } from 'drizzle-orm';
import { db, schema } from '@/db';
import { parseCart, unitPrice, CART_COOKIE } from '@/lib/cart';
import { RATE_XAF, PROVIDERS, PAY_LABEL } from '@/lib/shared';
import { getSite, getPlan } from './settings';
import { newId, orderRef, clientIp } from './util';
import { sendEmail, receiptEmail } from './email';
import { audit, flag } from './audit';
import type { OrderItem } from '@/db/schema';
import type { User } from './auth';

export const AFF_COOKIE = 'dv_aff';
export async function readAffiliate() {
  const v = (await cookies()).get(AFF_COOKIE)?.value || ''; const [code, link] = v.split(':');
  return /^DRE[A-Z0-9]{5}$/.test(code || '') ? { code, linkId: Number(link) || null } : null;
}

export async function cartLines() {
  const lines = parseCart((await cookies()).get(CART_COOKIE)?.value);
  if (!lines.length) return [];
  const ps = await db.select().from(schema.products).where(inArray(schema.products.id, [...new Set(lines.map(l => l.p))]));
  const [camp, tree] = await Promise.all([liveCampaign(), getTree()]);
  const by = new Map(ps.map(p => [p.id, withCampaign(p, camp, tree.path(p.categoryId)[0]?.id)]));
  return lines.map(l => ({ ...l, product: by.get(l.p)! })).filter(l => l.product && l.product.active)
    .map(l => ({ ...l, unit: unitPrice(l.product.priceXaf, l.product.variants, l.s) }));
}
export async function quote(zone: string, promo: string) {
  const site = await getSite(), L = await cartLines();
  const sub = L.reduce((a, l) => a + l.unit * l.q, 0), disc = Math.round(sub * (site.remise || 0) / 100);
  let pr: typeof schema.promoCodes.$inferSelect | undefined;
  if (promo) [pr] = await db.select().from(schema.promoCodes).where(eq(schema.promoCodes.code, promo.trim().toUpperCase()));
  const pdisc = pr && pr.active ? Math.round((sub - disc) * pr.percent / 100) : 0;
  const zones = Object.keys(site.fees);
  const fee = !sub ? 0 : zone === 'Retrait en boutique' ? 0 : (site.fees[zone] ?? site.fees[zones[0]] ?? 0);
  return { L, sub, disc, pdisc, promo: pr && pr.active ? pr : null, fee, total: sub - disc - pdisc + fee, zones: [...zones, 'Retrait en boutique'] };
}

export async function createOrder(f: Record<string, string>, user: User | null) {
  const required = ['name', 'email', 'phone', 'whatsapp', 'country', 'address', 'zone', 'provider'];
  if (required.some(k => !f[k])) return { error: 'Renseignez toutes vos coordonnées, dont vos numéros d\'appel et WhatsApp.' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email)) return { error: 'Adresse e-mail invalide.' };
  if (!PROVIDERS[f.provider] && !(f.provider === 'solde' && user)) return { error: 'Choisissez un mode de paiement.' };
  const q = await quote(f.zone, f.promo || '');
  if (!q.L.length) return { error: 'Votre panier est vide.' };
  const aff = await readAffiliate();
  const code = (aff?.code || (f.ref || '').trim().toUpperCase()) || '';
  let affiliateId: string | null = null, via = '';
  if (code) {
    const [a] = await db.select().from(schema.users).where(eq(schema.users.code, code));
    if (a && !a.blocked) {
      if (user && user.id === a.id) return { error: 'Vous ne pouvez pas utiliser votre propre code affilié.' };
      if (a.partnerAt) { affiliateId = a.id; via = aff ? 'lien' : 'code'; }
    }
  }
  const items: OrderItem[] = q.L.map(l => ({ productId: l.product.id, slug: l.product.slug, name: l.product.name, sel: l.s, qty: l.q, unitXaf: l.unit, costXaf: l.product.costXaf, pointsCents: l.product.pointsCents }));
  const id = newId(), ref = orderRef(), ip = await clientIp();
  await db.insert(schema.orders).values({ id, ref, userId: user?.id || null, buyerName: f.name, buyerEmail: f.email.toLowerCase(), buyerPhone: f.phone, buyerWhatsapp: f.whatsapp, buyerCountry: f.country, address: f.address, zone: f.zone, note: (f.note || '').slice(0, 800),
    items, subtotalXaf: q.sub, discountXaf: q.disc + q.pdisc, promoCode: q.promo?.code || null, shippingXaf: q.fee, totalXaf: q.total, payMethod: f.provider, status: f.provider === 'tranches' ? 'rdv_a_fixer' : 'en_attente_paiement', tracking: { steps: [{ st: 'recue', d: new Date().toISOString() }] },
    affiliateId, via, linkId: aff?.linkId || null, pointsCents: items.reduce((a, i) => a + i.pointsCents * i.qty, 0), buyerIp: ip });
  if (affiliateId && user && f.email.toLowerCase() === user.email) await flag('auto_achat', `Commande ${ref} : l'acheteur utilise le code ${code}`, user.id, id);
  await audit(user?.id || null, 'Commande créée', ref, { total: q.total, affiliate: code || null }, ip);
  const [o] = await db.select().from(schema.orders).where(eq(schema.orders.id, id));
  await sendEmail(o.buyerEmail, `Commande Dolvebi ${ref} enregistrée`, receiptEmail({ ...o, payMethod: PAY_LABEL(o.payMethod) }, false));
  (await cookies()).delete('dv_cart');
  return { order: o };
}

export async function createProOrder(user: User, provider: string) {
  const plan = await getPlan();
  const id = newId(), ref = orderRef();
  await db.insert(schema.orders).values({ id, ref, kind: 'pro', userId: user.id, buyerName: user.name, buyerEmail: user.email, buyerPhone: user.phone, buyerWhatsapp: user.whatsapp, buyerCountry: user.country, items: [], subtotalXaf: plan.partnerFee, totalXaf: plan.partnerFee, payMethod: provider });
  const [o] = await db.select().from(schema.orders).where(eq(schema.orders.id, id));
  return o;
}
export async function createTopupOrder(user: User, amountXaf: number, provider: string) {
  const id = newId(), ref = orderRef();
  await db.insert(schema.orders).values({ id, ref, kind: 'recharge', userId: user.id, buyerName: user.name, buyerEmail: user.email, buyerPhone: user.phone, buyerWhatsapp: user.whatsapp, buyerCountry: user.country, items: [], subtotalXaf: amountXaf, totalXaf: amountXaf, payMethod: provider });
  const [o] = await db.select().from(schema.orders).where(eq(schema.orders.id, id));
  return o;
}
export const xafToUsdCents = (xaf: number) => Math.round(xaf / RATE_XAF * 100);
