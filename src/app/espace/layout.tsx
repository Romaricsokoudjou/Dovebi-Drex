import { redirect } from 'next/navigation';
import { and, eq, isNull, count } from 'drizzle-orm';
import { db, schema } from '@/db';
import { currentUser } from '@/server/auth';
import { MemberNav } from './nav';
export default async function EspaceLayout({ children }: { children: React.ReactNode }) {
  const u = await currentUser(); if (!u) redirect('/connexion');
  const [{ n }] = await db.select({ n: count() }).from(schema.notifications).where(and(eq(schema.notifications.userId, u.id), isNull(schema.notifications.readAt)));
  return <div className="pg"><MemberNav unread={Number(n)} partner={!!u.partnerAt} />{children}</div>;
}
