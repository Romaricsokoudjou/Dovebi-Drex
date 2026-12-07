import Link from 'next/link';
import type { Metadata } from 'next';
import { ctx } from '@/server/ctx';
import { quote, readAffiliate } from '@/server/orders';
import { providerReady } from '@/server/payments';
import { Empty, Notice, PageTitle } from '@/components/ui';
import { Submit } from '@/components/client';
import { Summary, Steps } from '../panier/summary';
import { checkoutAction } from '../actions';
import { PROVIDERS, RATE_XAF, usdLocal, type Currency } from '@/lib/shared';
import { PhoneField, SameAs, SponsorField } from '@/components/fields';
import { Icon } from '@/components/ui';
import { eq } from 'drizzle-orm';
import { db, schema } from '@/db';
export const metadata: Metadata = { title: 'Commande', robots: { index: false } };
type SP = Promise<{ e?: string; zone?: string; promo?: string }>;
export default async function Commande({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams, { site, user, m, cur } = await ctx(), aff = await readAffiliate();
  const q0 = await quote('', ''), zone = sp.zone && q0.zones.includes(sp.zone) ? sp.zone : q0.zones[0], q = await quote(zone, sp.promo || '');
  if (!q.L.length) return <div className="pg"><PageTitle t="Commande" /><Empty icon="i-cart" title="Votre panier est vide"><Link className="btn pri" href="/rayons">Explorer les rayons</Link></Empty></div>;
  const provs = site.providers.filter(p => PROVIDERS[p] && providerReady(p) && (p !== 'intouch' || cur === 'XAF'));
  const [wal] = user ? await db.select({ c: schema.wallets.cashCents }).from(schema.wallets).where(eq(schema.wallets.userId, user.id)) : [];
  const bal = wal?.c || 0, enough = !!user && bal >= Math.ceil(q.total / RATE_XAF * 100);
  const [sp0] = aff ? await db.select({ f: schema.users.firstName, l: schema.users.lastName }).from(schema.users).where(eq(schema.users.code, aff.code)) : [];
  const spName = sp0 ? `${sp0.f}${sp0.l ? ' ' + sp0.l[0] + '.' : ''}` : '';
  return <div className="pg"><PageTitle t="Commande" />
    {user ? null : <div className="login-bub" role="status"><span className="lb-ic"><Icon id="i-info" /></span><div><b>Vous n&apos;êtes pas connecté</b><p>Connectez-vous ou créez votre compte pour suivre vos commandes et payer plus vite.{aff ? ` Votre parrain${spName ? ', ' + spName + ',' : ''} sera enregistré automatiquement.` : ''}</p>
      <div className="chips"><Link className="btn sm" href="/inscription"><Icon id="i-user" />S&apos;inscrire</Link><Link className="btn sm pri" href="/connexion"><Icon id="i-arrow" />Se connecter</Link></div><small className="mut">Vous pouvez aussi commander directement ci-dessous.</small></div></div>}
    <Steps n={2} /><Notice sp={sp} />
    <form className="cl" action="/commande" style={{ padding: '12px 16px', marginBottom: 12, display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'end' }}>
      <label style={{ display: 'grid', gap: 4, fontSize: 14, fontWeight: 500 }}>Zone de livraison<select className="inp" name="zone" defaultValue={zone}>{q.zones.map(z => <option key={z}>{z}</option>)}</select></label>
      <label style={{ display: 'grid', gap: 4, fontSize: 14, fontWeight: 500 }}>Code promo<input className="inp" name="promo" defaultValue={sp.promo || ''} /></label><button className="btn sm">Recalculer</button></form>
    <div className="cart-l"><form className="form cl" action={checkoutAction} style={{ padding: 18 }}>
      <h3>Vos coordonnées</h3><p className="mut" style={{ margin: 0, fontSize: 14 }}>Renseignez vos coordonnées officielles : elles figureront sur la quittance envoyée par e-mail.</p>
      <div className="g2"><label>Nom<input name="lastName" required maxLength={50} defaultValue={user?.lastName} autoComplete="family-name" /></label><label>Prénom<input name="firstName" required maxLength={50} defaultValue={user?.firstName} autoComplete="given-name" /></label></div>
      <div className="g2"><label>Adresse e-mail<input name="email" type="email" required defaultValue={user?.email} autoComplete="email" /><small className="mut">Votre quittance y sera envoyée.</small></label><label>Pays<input name="country" required defaultValue={user?.country} autoComplete="country-name" /></label></div>
      <div className="g2"><PhoneField name="phone" label="Numéro d'appel" value={user?.phone} country={user?.country} /><div style={{ display: 'grid', gap: 6 }}><PhoneField name="wa" label="Numéro WhatsApp" value={user?.whatsapp} country={user?.country} mirrorOf="phone" /><SameAs from="phone" /></div></div>
      <h3 style={{ marginTop: 6 }}>Adresse de livraison</h3>
      <label>Adresse complète<input name="address" required placeholder="Rue, quartier, ville" autoComplete="street-address" /></label>
      <label>Message (facultatif)<textarea name="note" placeholder="Précisions sur la livraison, la variante, la facture…" /></label>
      <input type="hidden" name="zone" value={zone} /><input type="hidden" name="promo" value={sp.promo || ''} />
      <h3 style={{ marginTop: 6 }}>Paiement en ligne</h3>
      {provs.length || user ? <div className="pays">{user ? <label className="solde-opt"><input type="radio" name="provider" value="solde" defaultChecked={enough} disabled={!enough} required /><span>Solde Dolvebi · {usdLocal(bal, (user.currency || 'XAF') as Currency)}<small>{enough ? 'Paiement immédiat, débité de votre solde.' : <>Solde insuffisant pour cette commande. <Link href="/espace/recharge" style={{ color: 'var(--gd)', textDecoration: 'underline' }}>Recharger mon compte</Link></>}</small></span></label> : null}
        {provs.map((p, i) => <label key={p}><input type="radio" name="provider" value={p} defaultChecked={!i && !enough} required /><span>{PROVIDERS[p]}</span></label>)}
</div> : <div className="notice warn">Le paiement en ligne n&apos;est pas encore configuré. Revenez dans quelques instants.</div>}
      <div className="notice">Aucun paiement n&apos;est remis en espèces, à qui que ce soit. Seuls les paiements effectués via nos prestataires sont valables.</div>
      {aff ? <label>Code de parrainage<span className="sp-wrap"><input value={aff.code} readOnly className="locked" /><span className="sp-name ok">{spName ? '✓ ' + spName : ''}</span></span></label> : <SponsorField name="ref" required={false} label="Code de parrainage (facultatif)" />}
      <label className="fl"><input type="checkbox" name="cgv" required />J&apos;accepte les <Link href="/legal/cgv" style={{ color: 'var(--gd)', textDecoration: 'underline' }}>conditions générales de vente</Link></label>
      <Submit className="btn pri full" disabled={!provs.length && !enough}>Valider ma commande · {m(q.total)}</Submit></form>
      <Summary q={q} m={m} zone={zone} remise={site.remise} /></div></div>;
}
