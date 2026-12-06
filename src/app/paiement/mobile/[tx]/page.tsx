import Link from 'next/link';
import { notFound } from 'next/navigation';
import { eq } from 'drizzle-orm';
import { db, schema } from '@/db';
import { Icon, Notice } from '@/components/ui';
import { Submit } from '@/components/client';
import { fcfa } from '@/lib/shared';
import { OPERATORS, operatorOf } from '@/server/intouch';
import { mobilePayAction } from '../../../actions';
export const metadata = { title: 'Paiement mobile', robots: { index: false } };
export const dynamic = 'force-dynamic';
/* Paiement Orange Money / MTN MoMo : le client confirme son numéro, puis valide la demande sur son téléphone. */
export default async function MobilePay({ params, searchParams }: { params: Promise<{ tx: string }>; searchParams: Promise<{ e?: string; ok?: string; att?: string }> }) {
  const tx = decodeURIComponent((await params).tx), sp = await searchParams;
  const [p] = await db.select().from(schema.payments).where(eq(schema.payments.txRef, tx)); if (!p || p.provider !== 'intouch') notFound();
  const [o] = await db.select().from(schema.orders).where(eq(schema.orders.id, p.orderId)); if (!o) notFound();
  if (o.paidAt) return <div className="pg" style={{ maxWidth: 520 }}><div className="cl" style={{ padding: 24, display: 'grid', gap: 12, textAlign: 'center' }}><span className="ci" style={{ margin: '0 auto' }}><Icon id="i-check" /></span><h1>Paiement reçu</h1><p className="mut">Commande {o.ref} · {fcfa(o.totalXaf)}. Votre quittance vous a été envoyée par e-mail.</p><Link className="btn pri" href={`/suivi/${o.ref}?e=${encodeURIComponent(o.buyerEmail)}`}>Suivre ma commande</Link></div></div>;
  const waiting = sp.att === '1' && p.status !== 'echoue';
  const local = (o.buyerPhone || '').replace(/\D/g, '').replace(/^237/, '').slice(-9), op = operatorOf(local) || 'OM';
  return <div className="pg" style={{ maxWidth: 520 }}>
    {waiting ? <meta httpEquiv="refresh" content="6" /> : null}
    <div className="cl" style={{ padding: 24, display: 'grid', gap: 14 }}><small className="mut">Commande {o.ref}</small><h1 style={{ margin: 0 }}>{fcfa(o.totalXaf)}</h1><Notice sp={sp} />
      {waiting ? <><div className="notice"><b>Validez le paiement sur votre téléphone.</b><br />Vous allez recevoir une demande de confirmation ({p.raw && (p.raw as { op?: string }).op === 'MTN' ? 'MTN MoMo' : 'Orange Money'}). Saisissez votre code secret pour valider. Cette page se met à jour toute seule.</div>
        <div className="spin" aria-hidden="true" style={{ justifySelf: 'center' }} /><small className="mut" style={{ textAlign: 'center' }}>Rien reçu ? Composez <b>#150*50#</b> (Orange) ou <b>*126#</b> (MTN) pour afficher les validations en attente.</small>
        <Link className="btn" href={`/paiement/mobile/${encodeURIComponent(tx)}`}>Changer de numéro ou d&apos;opérateur</Link></>
      : <form action={mobilePayAction} className="form" style={{ gap: 12 }}><input type="hidden" name="tx" value={tx} />
        <fieldset className="pays" style={{ border: 0, padding: 0, margin: 0 }}>{(Object.keys(OPERATORS) as (keyof typeof OPERATORS)[]).map(k => <label key={k}><input type="radio" name="op" value={k} defaultChecked={k === op} required /><span>{OPERATORS[k]}</span></label>)}</fieldset>
        <label>Numéro qui va payer<div style={{ display: 'flex', gap: 8, alignItems: 'center' }}><span className="mut">+237</span><input name="phone" inputMode="numeric" required pattern="6[0-9]{8}" maxLength={9} defaultValue={local} placeholder="6XXXXXXXX" style={{ flex: 1 }} /></div></label>
        <Submit className="btn pri full">Payer {fcfa(o.totalXaf)}</Submit>
        <small className="mut">Aucun paiement en espèces n&apos;est accepté. Une quittance vous est envoyée par e-mail dès la confirmation.</small></form>}
    </div></div>;
}
