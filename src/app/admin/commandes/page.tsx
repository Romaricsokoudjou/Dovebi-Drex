import { desc, eq, ilike, or } from 'drizzle-orm';
import { db, schema } from '@/db';
import { Notice, PageTitle, dTime } from '@/components/ui';
import { can } from '@/server/auth';
import { nextStatuses } from '@/server/admin';
import { ORDER_STATUS, PROVIDERS, fcfa, PT , PAY_LABEL } from '@/lib/shared';
import { orderStatusAction, trackingAction } from '../../actions';
import { guard } from '../guard';
import { Pager, PER, pageOf } from '@/components/pager';
export default async function Cmds({ searchParams }: { searchParams: Promise<{ q?: string; s?: string; ok?: string; e?: string; page?: string }> }) {
  const me = await guard('orders.view'), sp = await searchParams;
  const list = await db.select({ o: schema.orders, aff: schema.users.code }).from(schema.orders).leftJoin(schema.users, eq(schema.users.id, schema.orders.affiliateId))
    .where(sp.q ? or(ilike(schema.orders.ref, `%${sp.q}%`), ilike(schema.orders.buyerEmail, `%${sp.q}%`), ilike(schema.orders.buyerName, `%${sp.q}%`)) : sp.s ? eq(schema.orders.status, sp.s) : undefined).orderBy(desc(schema.orders.createdAt)).limit(PER + 1).offset((pageOf(sp.page) - 1) * PER);
  return <><PageTitle t="Commandes" /><Notice sp={sp} /><form className="adm-bar"><input className="inp" name="q" defaultValue={sp.q} placeholder="Référence, client, e-mail…" /><select className="inp" name="s" defaultValue={sp.s || ''}><option value="">Tous les statuts</option>{Object.entries(ORDER_STATUS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select><button className="btn sm">Filtrer</button></form>
    <div className="tbl-w"><table className="tbl"><thead><tr><th>Commande</th><th>Client</th><th>Articles</th><th className="n">Total</th><th>Affilié</th><th>Statut</th></tr></thead><tbody>
      {list.slice(0, PER).map(({ o, aff }) => <tr key={o.id}><td><b>{o.ref}</b><br /><small className="mut">{dTime(o.createdAt)}<br />{PAY_LABEL(o.payMethod)?.split(' — ')[0]}{o.kind === 'pro' ? ' · certification Pro' : ''}</small></td>
        <td>{o.buyerName}<br /><small className="mut">{o.buyerEmail} · {o.buyerPhone}{o.buyerWhatsapp && o.buyerWhatsapp !== o.buyerPhone ? ` · WhatsApp ${o.buyerWhatsapp}` : ""}<br />{o.address}{o.address ? ', ' : ''}{o.buyerCountry}</small>{o.note ? <><br /><small>« {o.note} »</small></> : null}</td>
        <td>{o.items.map((i, k) => <div key={k}>{i.name} x{i.qty}</div>)}</td><td className="n">{fcfa(o.totalXaf)}</td>
        <td>{aff ? <>{aff}<br /><small className="mut">{PT(o.pointsCents)} · {o.commissionState.replace('_', ' ')}{o.via ? ' · ' + o.via : ''}</small></> : '—'}</td>
        <td><span className="st">{ORDER_STATUS[o.status]}</span>{can(me, 'orders.status') && nextStatuses(o.status).length ? <form action={orderStatusAction} style={{ display: 'flex', gap: 6, marginTop: 6 }}><input type="hidden" name="id" value={o.id} /><select className="inp" name="status" style={{ height: 36 }}>{nextStatuses(o.status).map(s => <option key={s} value={s}>{ORDER_STATUS[s]}</option>)}</select><button className="btn sm">OK</button></form> : null}
          {can(me, 'orders.status') && o.kind === 'vente' && o.paidAt ? <details style={{ marginTop: 6 }}><summary className="chip">Suivi{o.tracking?.no ? ' · ' + o.tracking.no : ''}</summary><form action={trackingAction} className="form" style={{ gap: 6, marginTop: 6, minWidth: 240 }}><input type="hidden" name="id" value={o.id} />
            <input className="inp" name="carrier" defaultValue={o.tracking?.carrier || ''} placeholder="Transporteur" /><input className="inp" name="no" defaultValue={o.tracking?.no || ''} placeholder="N° de suivi" />
            <input className="inp" name="eta" type="date" defaultValue={o.tracking?.eta || ''} /><input className="inp" name="url" defaultValue={o.tracking?.url || ''} placeholder="Lien du transporteur (https://…)" />
            <input className="inp" name="note" placeholder="Message au client (facultatif)" /><button className="btn sm">Enregistrer</button></form></details> : null}</td></tr>)}</tbody></table></div>
    <Pager page={pageOf(sp.page)} more={list.length > PER} base={`/admin/commandes?q=${encodeURIComponent(sp.q || '')}&s=${sp.s || ''}`} />
    <p className="mut" style={{ fontSize: 14, marginTop: 12 }}>Les paiements en ligne passent automatiquement au statut « Payée » après vérification auprès du prestataire. Le passage manuel à « Payée » est réservé aux paiements vérifiés hors ligne. « Livrée » valide les points des distributeurs ; « Annulée » et « Remboursée » les annulent.</p></>;
}
