import { desc, eq, inArray } from 'drizzle-orm';
import { db, schema } from '@/db';
import { Empty, Notice, PageTitle, dTime } from '@/components/ui';
import { ConfirmButton } from '@/components/client';
import { fcfa, ORDER_STATUS, PROVIDERS , PAY_LABEL } from '@/lib/shared';
import { refundAction } from '../../actions';
import { guard } from '../guard';
export default async function Remb({ searchParams }: { searchParams: Promise<{ ok?: string; e?: string }> }) {
  await guard('finance');
  const [open, done] = await Promise.all([
    db.select().from(schema.orders).where(inArray(schema.orders.status, ['payee', 'expediee', 'livree'])).orderBy(desc(schema.orders.paidAt)).limit(100),
    db.select().from(schema.orders).where(eq(schema.orders.status, 'remboursee')).orderBy(desc(schema.orders.createdAt)).limit(50)]);
  return <><PageTitle t="Remboursements" /><Notice sp={await searchParams} />
    <p className="mut" style={{ fontSize: 14 }}>Un remboursement annule les commissions liées (même déjà disponibles), restitue le stock et retire le volume réseau. Avec Stripe et Flutterwave, le remboursement peut être déclenché directement chez le prestataire.</p>
    <h3 style={{ margin: '12px 0 8px' }}>Commandes payées</h3>
    {open.length ? <div className="tbl-w"><table className="tbl"><thead><tr><th>Commande</th><th>Client</th><th className="n">Total</th><th>Statut</th><th>Rembourser</th></tr></thead><tbody>
      {open.map(o => <tr key={o.id}><td><b>{o.ref}</b><br /><small className="mut">payée {dTime(o.paidAt)} · {PAY_LABEL(o.payMethod)?.split(' — ')[0]}</small></td><td>{o.buyerName}<br /><small className="mut">{o.buyerEmail}</small></td><td className="n">{fcfa(o.totalXaf)}</td><td>{ORDER_STATUS[o.status]}</td>
        <td><form action={refundAction} style={{ display: 'grid', gap: 6 }}><input type="hidden" name="id" value={o.id} /><label className="fl" style={{ fontSize: 13 }}><input type="checkbox" name="provider" value="1" defaultChecked={o.payMethod !== 'cinetpay'} />Rembourser via le prestataire</label><ConfirmButton className="btn sm" message="Confirmer le remboursement">Rembourser</ConfirmButton></form></td></tr>)}</tbody></table></div> : <Empty icon="i-back" title="Aucune commande payée à rembourser" />}
    {done.length ? <><h3 style={{ margin: '18px 0 8px' }}>Remboursées</h3><div className="list">{done.map(o => <div className="row" key={o.id}><span className="rt"><b>{o.ref}</b><small>{o.buyerName} · {fcfa(o.totalXaf)}</small></span><span className="pill-st ko">remboursée</span></div>)}</div></> : null}</>;
}
