import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { productBySlug } from '@/server/catalog';
import { ctx } from '@/server/ctx';
import { Icon, Notice, PageTitle } from '@/components/ui';
import { Submit } from '@/components/client';
import { PhoneField } from '@/components/fields';
import { ECHELON_PCT, echelonPrice, isEchelonnable } from '@/lib/shared';
import { installmentRequestAction } from '../../actions';
export const metadata: Metadata = { title: 'Paiement échelonné', robots: { index: false } };
/* Demande de paiement échelonné (iPhone uniquement) : validée par la direction, qui charge un collaborateur de contacter le client. */
export default async function Echelonnement({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ e?: string; ok?: string }> }) {
  const p = await productBySlug((await params).slug); if (!p || !isEchelonnable(p)) notFound();
  const { user, m } = await ctx(), sp = await searchParams;
  return <div className="pg" style={{ maxWidth: 640 }}><PageTitle t="Paiement échelonné" /><Notice sp={sp} />
    <div className="cl" style={{ padding: 18, display: 'grid', gap: 8, marginBottom: 14 }}><small className="mut">{p.brand}</small><b style={{ fontSize: 20 }}>{p.name}</b>
      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'baseline' }}><span className="mut">Prix comptant : {m(p.priceXaf)}</span><span><b style={{ fontSize: 22 }}>{m(echelonPrice(p.priceXaf))}</b> <small className="mut">en paiement échelonné (+{ECHELON_PCT} %)</small></span></div>
      <small className="mut"><Icon id="i-info" /> Votre demande est étudiée par la direction Dolvebi. Si elle est acceptée, un conseiller vous contacte pour convenir des échéances et signer le contrat. Aucun paiement n&apos;est demandé maintenant, et jamais en espèces.</small></div>
    <form action={installmentRequestAction} className="form cl" style={{ padding: 18 }}><input type="hidden" name="slug" value={p.slug} />
      {p.variants.map(g => <label key={g.k}>{g.k}<select name={'v:' + g.k} required>{g.o.filter(o => !(o.length > 2 && o[2] === 0)).map(o => <option key={o[0]} value={o[0]}>{o[0]}{o[1] ? ` (${o[1] > 0 ? '+' : '−'}${m(Math.abs(o[1]))})` : ''}</option>)}</select></label>)}
      <div className="g2"><label>Prénom<input name="firstName" required defaultValue={user?.firstName || ''} autoComplete="given-name" /></label><label>Nom<input name="lastName" required defaultValue={user?.lastName || ''} autoComplete="family-name" /></label></div>
      <label>Adresse e-mail<input name="email" type="email" required defaultValue={user?.email || ''} autoComplete="email" /></label>
      <div className="g2"><PhoneField name="phone" label="Téléphone" value={user?.phone || ''} country={user?.country || ''} /><PhoneField name="wa" label="WhatsApp" value={user?.whatsapp || ''} country={user?.country || ''} /></div>
      <div className="g2"><label>Pays<input name="country" required defaultValue={user?.country || ''} /></label><label>Ville et quartier<input name="address" required /></label></div>
      <label>Situation professionnelle et message (facultatif)<textarea name="note" rows={3} placeholder="Ex. salarié, commerçant… nombre d'échéances souhaité" /></label>
      <label className="fl"><input type="checkbox" name="ok" value="1" required /><span>J&apos;ai compris que le prix en paiement échelonné est majoré de {ECHELON_PCT} % et que ma demande doit être validée.</span></label>
      <Submit>Envoyer ma demande</Submit>
      <Link href={`/produit/${p.slug}`} className="btn">Payer comptant à la place</Link></form></div>;
}
