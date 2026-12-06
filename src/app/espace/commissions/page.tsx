import { desc, eq } from 'drizzle-orm';
import { db, schema } from '@/db';
import { Empty, PageTitle, dDate } from '@/components/ui';
import { PT } from '@/lib/shared';
import { me } from '../data';
export default async function Comms() {
  const { u, w } = await me();
  const rows = await db.select({ c: schema.commissions, ref: schema.orders.ref, st: schema.orders.status }).from(schema.commissions).innerJoin(schema.orders, eq(schema.orders.id, schema.commissions.orderId)).where(eq(schema.commissions.beneficiaryId, u.id)).orderBy(desc(schema.commissions.id)).limit(300);
  const avail = rows.filter(r => r.c.status === 'disponible').reduce((a, r) => a + r.c.amountCents, 0), sales = rows.filter(r => r.c.generation === 1 && r.c.status !== 'annulee').length;
  return <><PageTitle t="Commissions" /><div className="kpis"><div className="kpi"><small>En attente</small><b>{PT(w.pendingCents)}</b></div><div className="kpi"><small>Devenues disponibles</small><b>{PT(avail)}</b></div><div className="kpi"><small>Ventes attribuées à mes liens</small><b>{sales}</b></div></div>
    <p className="mut">Une commission est placée en attente au paiement de la commande, puis devient disponible après la livraison et la vérification de la vente.</p>
    {rows.length ? <div className="tbl-w"><table className="tbl"><thead><tr><th>Commande</th><th className="n">Génération</th><th className="n">Taux</th><th className="n">Montant</th><th>Statut</th></tr></thead><tbody>
      {rows.map(({ c, ref }) => <tr key={c.id}><td><b>{ref}</b><br /><small className="mut">{dDate(c.createdAt)}{c.availableAt && c.status === 'en_attente' ? ` · disponible le ${dDate(c.availableAt)}` : ''}</small></td><td className="n">G{c.generation}</td><td className="n">{Number(c.rate)} %</td><td className="n">{PT(c.amountCents)}</td><td><span className={'pill-st ' + (c.status === 'en_attente' ? 'wait' : c.status === 'annulee' ? 'ko' : '')}>{c.status.replace('_', ' ')}</span></td></tr>)}</tbody></table></div>
      : <Empty icon="i-tag" title="Aucune commission pour le moment" text="Créez un lien affilié et partagez-le pour réaliser vos premières ventes." />}</>;
}
