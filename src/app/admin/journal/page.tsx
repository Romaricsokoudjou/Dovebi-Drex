import { desc, eq } from 'drizzle-orm';
import { db, schema } from '@/db';
import { Empty, PageTitle, dTime } from '@/components/ui';
import { guard } from '../guard';
export default async function Journal() {
  await guard('finance'); const rows = await db.select({ a: schema.auditLogs, who: schema.users.code }).from(schema.auditLogs).leftJoin(schema.users, eq(schema.users.id, schema.auditLogs.actorId)).orderBy(desc(schema.auditLogs.id)).limit(300);
  return <><PageTitle t="Journal" />{rows.length ? <div className="tbl-w"><table className="tbl"><thead><tr><th>Date</th><th>Auteur</th><th>Action</th><th>Cible</th><th>Détails</th></tr></thead><tbody>{rows.map(({ a, who }) => <tr key={a.id}><td style={{ whiteSpace: 'nowrap' }}>{dTime(a.createdAt)}</td><td>{who || 'Système'}</td><td><b>{a.action}</b></td><td>{a.target}</td><td><small className="mut">{a.details ? JSON.stringify(a.details).slice(0, 160) : ''}{a.ip ? ' · ' + a.ip : ''}</small></td></tr>)}</tbody></table></div> : <Empty icon="i-clock" title="Journal vide" />}</>;
}
