import { desc, eq, isNull, or } from 'drizzle-orm';
import { db, schema } from '@/db';
import { Empty, Icon, PageTitle, dTime } from '@/components/ui';
import { readAllAction } from '../../actions';
import { me } from '../data';
export default async function Notifs() {
  const { u } = await me(), list = await db.select().from(schema.notifications).where(or(eq(schema.notifications.userId, u.id), isNull(schema.notifications.userId))).orderBy(desc(schema.notifications.createdAt)).limit(100);
  return <><PageTitle t="Notifications" /><form action={readAllAction} style={{ marginBottom: 12 }}><button className="btn sm">Tout marquer comme lu</button></form>
    {list.length ? <div className="list">{list.map(n => <div className="row" key={n.id} style={{ alignItems: 'flex-start', opacity: n.userId && n.readAt ? .7 : 1 }}><span className="ri"><Icon id={n.userId ? 'i-mail' : 'i-tag'} /></span><span className="rt"><small>{dTime(n.createdAt)}{n.userId ? '' : ' · Annonce'}</small><span>{n.body}</span></span></div>)}</div> : <Empty icon="i-mail" title="Aucune notification" />}</>;
}
