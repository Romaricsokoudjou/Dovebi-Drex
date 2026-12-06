import { desc, eq } from 'drizzle-orm';
import { db, schema } from '@/db';
import { Empty, PageTitle, dDate } from '@/components/ui';
import { ORDER_STATUS, PT } from '@/lib/shared';
import { me } from '../data';
export default async function Ventes() {
  const { u } = await me();
  const os = await db.select().from(schema.orders).where(eq(schema.orders.affiliateId, u.id)).orderBy(desc(schema.orders.createdAt)).limit(200);
  const paid = os.filter(o => o.paidAt && !['annulee', 'remboursee'].includes(o.status));
  return <><PageTitle t="Mes ventes" /><div className="kpis"><div className="kpi"><small>Ventes payées</small><b>{paid.length}</b></div><div className="kpi"><small>Points générés</small><b>{PT(paid.reduce((a, o) => a + o.pointsCents, 0))}</b></div><div className="kpi"><small>En attente de livraison</small><b>{PT(os.filter(o => o.commissionState === 'en_attente').reduce((a, o) => a + o.pointsCents, 0))}</b></div></div>
    {os.length ? <div className="list">{os.map(o => <div className="row" key={o.id} style={{ alignItems: 'flex-start' }}><span className="rt"><b>{o.ref}</b><small>{dDate(o.createdAt)} · {o.items.map(i => `${i.name} x${i.qty}`).join(', ')} · {o.via === 'lien' ? 'via votre lien' : 'via votre code'}</small><small>{PT(o.pointsCents)} générés</small></span><span className="st">{ORDER_STATUS[o.status]}</span></div>)}</div>
      : <Empty icon="i-cart" title="Aucune vente pour le moment" text="Les commandes passées avec vos liens ou votre code apparaîtront ici." />}</>;
}
