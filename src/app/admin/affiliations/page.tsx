import { sql } from 'drizzle-orm';
import { db } from '@/db';
import { Empty, PageTitle } from '@/components/ui';
import { fcfa, PT } from '@/lib/shared';
import { guard } from '../guard';
type R = { code: string; name: string; links: number; clicks: number; orders: number; sales: number; comm: number };
export default async function Aff() {
  await guard('commissions');
  const res = await db.execute(sql`select u.code, u.name,
    (select count(*)::int from links l where l.user_id = u.id) as links,
    (select coalesce(sum(l.clicks),0)::int from links l where l.user_id = u.id) as clicks,
    (select count(*)::int from orders o where o.affiliate_id = u.id and o.paid_at is not null and o.status not in ('annulee','remboursee')) as orders,
    (select coalesce(sum(o.total_xaf),0)::bigint from orders o where o.affiliate_id = u.id and o.paid_at is not null and o.status not in ('annulee','remboursee')) as sales,
    (select coalesce(sum(c.amount_cents),0)::bigint from commissions c where c.beneficiary_id = u.id and c.status <> 'annulee') as comm
    from users u where exists (select 1 from links l where l.user_id = u.id) or exists (select 1 from orders o where o.affiliate_id = u.id)
    order by sales desc limit 200`);
  const rows = ((res as unknown as { rows?: R[] }).rows || (res as unknown as R[])) as R[];
  return <><PageTitle t="Affiliations" /><p className="mut" style={{ fontSize: 14 }}>Performance des liens affiliés : visites, commandes payées attribuées, chiffre d&apos;affaires apporté et commissions perçues (toutes générations).</p>
    {rows.length ? <div className="tbl-w"><table className="tbl"><thead><tr><th>Affilié</th><th className="n">Liens</th><th className="n">Visites</th><th className="n">Ventes</th><th className="n">Taux de conversion</th><th className="n">CA apporté</th><th className="n">Commissions</th></tr></thead><tbody>
      {rows.map(r => <tr key={r.code}><td><b>{r.name}</b><br /><small className="mut">{r.code}</small></td><td className="n">{r.links}</td><td className="n">{r.clicks}</td><td className="n">{r.orders}</td><td className="n">{r.clicks ? (Number(r.orders) / Number(r.clicks) * 100).toFixed(1) + ' %' : '—'}</td><td className="n">{fcfa(Number(r.sales))}</td><td className="n">{PT(Number(r.comm))}</td></tr>)}</tbody></table></div> : <Empty icon="i-store" title="Aucune activité d'affiliation" />}</>;
}
