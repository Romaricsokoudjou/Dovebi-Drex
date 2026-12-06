import { desc, eq } from 'drizzle-orm';
import { db, schema } from '@/db';
import { Empty, Notice, PageTitle, dTime } from '@/components/ui';
import { fmt2 } from '@/lib/shared';
import { withdrawalAction } from '../../actions';
import { guard } from '../guard';
export default async function Retraits({ searchParams }: { searchParams: Promise<{ ok?: string; e?: string }> }) {
  await guard('finance');
  const rows = await db.select({ r: schema.withdrawals, name: schema.users.name, code: schema.users.code }).from(schema.withdrawals).innerJoin(schema.users, eq(schema.users.id, schema.withdrawals.userId)).orderBy(desc(schema.withdrawals.createdAt)).limit(200);
  return <><PageTitle t="Retraits" /><Notice sp={await searchParams} /><p className="mut" style={{ fontSize: 14 }}>Effectuez le versement via votre agrégateur (Flutterwave, CinetPay, PayPal…), puis saisissez sa référence. Un refus restitue le montant au membre.</p>
    {rows.length ? <div className="tbl-w"><table className="tbl"><thead><tr><th>Demande</th><th>Membre</th><th className="n">Montant</th><th>Compte de réception</th><th>Traitement</th></tr></thead><tbody>
      {rows.map(({ r, name, code }) => <tr key={r.id}><td><b>{r.id}</b><br /><small className="mut">{dTime(r.createdAt)}</small></td><td>{name}<br /><small className="mut">{code}</small></td><td className="n">{fmt2(r.amountUsdCents / 100)} $<br /><small className="mut">{Number(r.localAmount).toLocaleString('fr-FR')} {r.currency}</small></td><td><small>{r.method}<br />{r.account}</small></td>
        <td>{r.status === 'en_attente' ? <div style={{ display: 'grid', gap: 6 }}><form action={withdrawalAction} style={{ display: 'flex', gap: 6 }}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="ok" value="1" /><input className="inp" name="reference" placeholder="Référence du versement" style={{ height: 36 }} required /><button className="btn sm pri">Payé</button></form>
          <form action={withdrawalAction} style={{ display: 'flex', gap: 6 }}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="ok" value="0" /><input className="inp" name="note" placeholder="Motif du refus" style={{ height: 36 }} /><button className="btn sm">Refuser</button></form></div>
          : <span className={'pill-st ' + (r.status === 'refusee' ? 'ko' : '')}>{r.status === 'payee' ? 'payée · ' + (r.reference || '') : 'refusée'}</span>}</td></tr>)}</tbody></table></div> : <Empty icon="i-truck" title="Aucune demande de retrait" />}</>;
}
