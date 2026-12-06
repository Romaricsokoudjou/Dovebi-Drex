import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { eq } from 'drizzle-orm';
import { db, schema } from '@/db';
import { Notice, PageTitle, dTime } from '@/components/ui';
import { Submit } from '@/components/client';
import { retryPaymentAction } from '../../actions';
import { ORDER_STATUS, PAY_LABEL, fcfa } from '@/lib/shared';
import { getSite } from '@/server/settings';
import { Icon } from '@/components/ui';
import { Steps } from '../../panier/summary';
export const metadata: Metadata = { title: 'Ma commande', robots: { index: false } };
export default async function Order({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; e?: string }> }) {
  const id = (await params).id; if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [o] = await db.select().from(schema.orders).where(eq(schema.orders.id, id)); if (!o) notFound();
  const sp = await searchParams, paid = !!o.paidAt, site = await getSite(), x3 = o.payMethod === 'tranches', waN = site.orderWa.replace(/\D/g, '');
  return <div className="pg" style={{ maxWidth: 760 }}><PageTitle t={o.ref} /><Steps n={paid ? 3 : 2} /><Notice sp={sp} />
    <div className="cl" style={{ padding: 24, display: 'grid', gap: 12 }}>
      <span className={'st ' + (paid ? '' : 'expediee')} style={{ width: 'max-content' }}>{ORDER_STATUS[o.status]}</span>
      <h1>{paid || x3 ? `Merci ${o.buyerName.split(' ')[0]} !` : 'Commande en attente de paiement'}</h1>
      <p className="mut" style={{ margin: 0 }}>Référence <b>{o.ref}</b> · {fcfa(o.totalXaf)} · {PAY_LABEL(o.payMethod)}</p>
      {x3 && !paid ? <div className="x3-box"><b><Icon id="i-split" />Paiement en 3 tranches : prochaine étape</b>
        <ol><li>Contactez l&apos;administration pour fixer un rendez-vous, en donnant la référence <b>{o.ref}</b>.</li><li>Présentez-vous au bureau Dolvebi avec une pièce d&apos;identité valide pour signer le contrat de paiement échelonné.</li><li>Le premier versement ({fcfa(Math.ceil(o.totalXaf / 3))}) se règle à la signature, par paiement électronique ; les deux suivants suivent l&apos;échéancier du contrat.</li></ol>
        {site.office ? <small><b>Bureau :</b> {site.office}</small> : <small>L&apos;adresse du bureau vous est communiquée lors de la prise de rendez-vous.</small>}
        <div className="chips"><a className="btn pri sm" href={'tel:' + site.availTel.replace(/[^\d+]/g, '')}><Icon id="i-phone" />Appeler le {site.availTel}</a>{waN.length >= 8 ? <a className="btn sm wa-btn" target="_blank" rel="noopener noreferrer" href={`https://wa.me/${waN}?text=${encodeURIComponent(`Bonjour Dolvebi, je souhaite fixer un rendez-vous pour le paiement en 3 tranches de ma commande ${o.ref} (${fcfa(o.totalXaf)}).`)}`}><Icon id="i-chat" />Prendre rendez-vous sur WhatsApp</a> : null}</div>
        <small className="mut">La commande est réservée et sera préparée après la signature du contrat et le premier versement.</small></div> : null}
      {paid ? <div className="notice">Paiement confirmé par notre prestataire. Votre quittance vous a été envoyée à {o.buyerEmail}.</div> :
        o.status === 'en_attente_paiement' ? <form action={retryPaymentAction} className="form"><input type="hidden" name="id" value={o.id} /><div className="notice">Votre commande sera préparée dès la confirmation du paiement en ligne.</div><Submit>Payer {fcfa(o.totalXaf)} maintenant</Submit></form> : null}
      <h3>{paid ? 'Quittance' : 'Récapitulatif'}</h3>
      <table className="specs"><tbody>{o.items.map((i, k) => <tr key={k}><th>{i.name}{Object.keys(i.sel).length ? ` (${Object.values(i.sel).join(', ')})` : ''} x{i.qty}</th><td style={{ textAlign: 'right' }}>{fcfa(i.unitXaf * i.qty)}</td></tr>)}
        {o.kind === 'pro' ? <tr><th>Certification Distributeur Pro</th><td style={{ textAlign: 'right' }}>{fcfa(o.totalXaf)}</td></tr> : null}
        <tr><th>Remises</th><td style={{ textAlign: 'right' }}>−{fcfa(o.discountXaf)}</td></tr><tr><th>Livraison ({o.zone || '—'})</th><td style={{ textAlign: 'right' }}>{fcfa(o.shippingXaf)}</td></tr><tr><th>Total</th><td style={{ textAlign: 'right' }}><b>{fcfa(o.totalXaf)}</b></td></tr></tbody></table>
      <p className="mut" style={{ fontSize: 14, margin: 0 }}>{o.buyerName} · {o.buyerEmail} · {o.buyerPhone}<br />{o.address}{o.address ? ', ' : ''}{o.buyerCountry} · Commande du {dTime(o.createdAt)}</p>
      <Link className="btn" href="/rayons">Continuer mes achats</Link></div></div>;
}
