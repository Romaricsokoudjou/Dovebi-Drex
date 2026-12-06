import Link from 'next/link';
import { notFound } from 'next/navigation';
import { eq } from 'drizzle-orm';
import { db, schema } from '@/db';
import { currentUser, can } from '@/server/auth';
import { Icon, PageTitle, dTime, dDate } from '@/components/ui';
import { ORDER_STATUS, TRACK_STEPS, trackIndex, fcfa } from '@/lib/shared';
export const metadata = { title: 'Suivi de commande', robots: { index: false } };
const ICON: Record<string, string> = { recue: 'i-cart', payee: 'i-check', en_preparation: 'i-box', expediee: 'i-truck', en_livraison: 'i-truck', livree: 'i-home' };
export default async function Track({ params, searchParams }: { params: Promise<{ ref: string }>; searchParams: Promise<{ e?: string }> }) {
  const ref = (await params).ref.toUpperCase(), sp = await searchParams, u = await currentUser();
  const [o] = await db.select().from(schema.orders).where(eq(schema.orders.ref, ref));
  // Accès : le client connecté, l'équipe, ou toute personne qui connaît la référence ET l'e-mail de la commande
  if (!o || !(o.userId && o.userId === u?.id || can(u, 'orders.view') || (sp.e && sp.e.toLowerCase() === o.buyerEmail.toLowerCase()))) notFound();
  const t = o.tracking || {}, at = new Map((t.steps || []).map(s => [s.st, s.d])), cur = trackIndex(o.status), stopped = ['annulee', 'remboursee'].includes(o.status);
  return <div className="pg" style={{ maxWidth: 720 }}><PageTitle t="Suivi" />
    <div className="cl trk"><div className="trk-h"><div><small>Commande</small><b>{o.ref}</b></div><span className={'pill-st ' + (stopped ? 'ko' : o.status === 'livree' ? 'ok' : 'wait')}>{ORDER_STATUS[o.status] || o.status}</span></div>
      {stopped ? <div className="notice warn">Cette commande a été {o.status === 'annulee' ? 'annulée' : 'remboursée'}. Pour toute question, contactez l&apos;assistance.</div> : <ol className="trk-line">{TRACK_STEPS.map(([k, l], i) => <li key={k} className={i < cur || (i === cur && k === 'livree') ? 'done' : i === cur ? 'now' : ''}><span className="dot"><Icon id={ICON[k]} /></span><div><b>{l}</b><small>{at.get(k) ? dTime(at.get(k)!) : i === 0 ? dTime(o.createdAt) : i === cur + 1 && t.eta && k !== 'livree' ? '' : k === 'livree' && t.eta && cur < 5 ? `Prévue le ${dDate(t.eta)}` : ''}</small></div></li>)}</ol>}
      {t.carrier || t.no || t.eta ? <div className="trk-info">{t.carrier ? <div><small>Transporteur</small><b>{t.carrier}</b></div> : null}{t.no ? <div><small>N° de suivi</small><b>{t.url ? <a href={t.url} target="_blank" rel="noopener noreferrer">{t.no}</a> : t.no}</b></div> : null}{t.eta ? <div><small>Livraison estimée</small><b>{dDate(t.eta)}</b></div> : null}</div> : null}
      {t.note ? <div className="notice">{t.note}</div> : null}
      <div className="trk-items">{o.items.map((i, k) => <span key={k}>{i.name}{i.qty > 1 ? ' ×' + i.qty : ''}</span>)}<b>{fcfa(o.totalXaf)}</b></div>
      <Link className="btn" href={u ? '/espace/commandes' : '/aide'}>{u ? 'Mes commandes' : "Besoin d'aide ?"}</Link></div></div>;
}
