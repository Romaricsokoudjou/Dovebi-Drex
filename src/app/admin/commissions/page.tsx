import { desc, eq } from 'drizzle-orm';
import { db, schema } from '@/db';
import { Empty, Notice, PageTitle, dDate } from '@/components/ui';
import { PT, ORDER_STATUS } from '@/lib/shared';
import { releaseAction } from '../../actions';
import { guard } from '../guard';
export default async function Comms({ searchParams }: { searchParams: Promise<{ ok?: string; e?: string }> }) {
  await guard('commissions');
  const rows = await db.select({ c: schema.commissions, ref: schema.orders.ref, st: schema.orders.status, oid: schema.orders.id, name: schema.users.name, code: schema.users.code }).from(schema.commissions).innerJoin(schema.orders, eq(schema.orders.id, schema.commissions.orderId)).innerJoin(schema.users, eq(schema.users.id, schema.commissions.beneficiaryId)).orderBy(desc(schema.commissions.id)).limit(300);
  const releasable = [...new Set(rows.filter(r => r.c.status === 'en_attente' && r.st === 'livree').map(r => r.oid))];
  return <><PageTitle t="Commissions" /><Notice sp={await searchParams} />
    {rows.length ? <div className="tbl-w"><table className="tbl"><thead><tr><th>Commande</th><th>Bénéficiaire</th><th className="n">Génération</th><th className="n">Montant</th><th>Statut</th><th></th></tr></thead><tbody>
      {rows.map(r => <tr key={r.c.id}><td><b>{r.ref}</b><br /><small className="mut">{dDate(r.c.createdAt)} · {ORDER_STATUS[r.st]}</small></td><td>{r.name}<br /><small className="mut">{r.code}</small></td><td className="n">G{r.c.generation} · {Number(r.c.rate)} %</td><td className="n">{PT(r.c.amountCents)}</td>
        <td><span className={'pill-st ' + (r.c.status === 'en_attente' ? 'wait' : r.c.status === 'annulee' ? 'ko' : '')}>{r.c.status.replace('_', ' ')}</span>{r.c.availableAt && r.c.status === 'en_attente' ? <><br /><small className="mut">le {dDate(r.c.availableAt)}</small></> : null}</td>
        <td>{releasable.includes(r.oid) && r.c.generation === 1 ? <form action={releaseAction}><input type="hidden" name="id" value={r.oid} /><button className="btn sm">Libérer maintenant</button></form> : null}</td></tr>)}</tbody></table></div> : <Empty icon="i-tag" title="Aucune commission calculée" text="Les commissions apparaissent dès qu'une commande liée à un affilié est payée." />}</>;
}
