import { desc, eq } from 'drizzle-orm';
import { db, schema } from '@/db';
import { Empty, Notice, PageTitle, dTime } from '@/components/ui';
import { Pager, PER, pageOf } from '@/components/pager';
import { fcfa, PROVIDERS } from '@/lib/shared';
import { recheckPaymentAction } from '../../actions';
import { guard } from '../guard';
export default async function Paiements({ searchParams }: { searchParams: Promise<{ ok?: string; e?: string; page?: string; s?: string }> }) {
  await guard('finance'); const sp = await searchParams, page = pageOf(sp.page);
  const rows = await db.select({ p: schema.payments, ref: schema.orders.ref, name: schema.orders.buyerName, oid: schema.orders.id }).from(schema.payments).innerJoin(schema.orders, eq(schema.orders.id, schema.payments.orderId))
    .where(sp.s ? eq(schema.payments.status, sp.s) : undefined).orderBy(desc(schema.payments.id)).limit(PER + 1).offset((page - 1) * PER);
  return <><PageTitle t="Paiements" /><Notice sp={sp} /><form className="adm-bar"><select className="inp" name="s" defaultValue={sp.s || ''}><option value="">Tous</option><option value="initie">Initiés</option><option value="reussi">Réussis</option><option value="echoue">Échoués</option></select><button className="btn sm">Filtrer</button></form>
    <p className="mut" style={{ fontSize: 14 }}>Chaque paiement est confirmé par interrogation directe du prestataire. « Revérifier » relance cette vérification (utile si un webhook n&apos;est pas arrivé).</p>
    {rows.length ? <div className="tbl-w"><table className="tbl"><thead><tr><th>Transaction</th><th>Commande</th><th>Prestataire</th><th className="n">Montant</th><th>Statut</th><th></th></tr></thead><tbody>
      {rows.slice(0, PER).map(({ p, ref, name }) => <tr key={p.id}><td><b>{p.txRef}</b><br /><small className="mut">{dTime(p.createdAt)}{p.providerTxId ? ' · ' + p.providerTxId : ''}</small></td><td>{ref}<br /><small className="mut">{name}</small></td><td>{PROVIDERS[p.provider]?.split(' — ')[0]}</td><td className="n">{fcfa(p.amountXaf)}</td>
        <td><span className={'pill-st ' + (p.status === 'reussi' ? '' : p.status === 'echoue' ? 'ko' : 'wait')}>{p.status === 'reussi' ? 'réussi' : p.status === 'initie' ? 'initié' : 'échoué'}</span>{p.verifiedAt ? <><br /><small className="mut">vérifié {dTime(p.verifiedAt)}</small></> : null}</td>
        <td>{p.status !== 'reussi' ? <form action={recheckPaymentAction}><input type="hidden" name="tx" value={p.txRef} /><button className="btn sm">Revérifier</button></form> : null}</td></tr>)}</tbody></table></div> : <Empty icon="i-split" title="Aucun paiement" />}
    <Pager page={page} more={rows.length > PER} base={`/admin/paiements${sp.s ? '?s=' + sp.s : ''}`} /></>;
}
