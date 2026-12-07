import Link from 'next/link';
import { desc, eq } from 'drizzle-orm';
import { db, schema } from '@/db';
import { Empty, PageTitle, dDate } from '@/components/ui';
import { ORDER_STATUS, fcfa } from '@/lib/shared';
import { me } from '../data';
export default async function Commandes() {
  const { u } = await me(), os = await db.select().from(schema.orders).where(eq(schema.orders.userId, u.id)).orderBy(desc(schema.orders.createdAt)).limit(100);
  return <><PageTitle t="Mes commandes" />{os.length ? <div className="list">{os.map(o => <Link className="row" key={o.id} href={`/commande/${o.id}`} style={{ alignItems: 'flex-start' }}><span className="rt"><b>{o.ref}</b><small>{dDate(o.createdAt)} · {o.kind === 'pro' ? 'Certification Distributeur Pro' : o.kind === 'recharge' ? 'Recharge du solde' : o.items.map(i => `${i.name} x${i.qty}`).join(', ')}</small><small><b style={{ color: 'var(--ink)' }}>{fcfa(o.totalXaf)}</b></small></span><span className="st">{ORDER_STATUS[o.status]}</span></Link>)}</div>
    : <Empty icon="i-box" title="Aucune commande pour le moment"><Link className="btn pri" href="/rayons">Explorer les rayons</Link></Empty>}</>;
}
