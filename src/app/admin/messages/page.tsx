import { desc, isNull } from 'drizzle-orm';
import { db, schema } from '@/db';
import { Notice, PageTitle, dTime } from '@/components/ui';
import { getSite } from '@/server/settings';
import { messageAction } from '../../actions';
import { guard } from '../guard';
export default async function Msg({ searchParams }: { searchParams: Promise<{ ok?: string; e?: string }> }) {
  await guard('messages'); const site = await getSite();
  const [news, testis] = await Promise.all([db.select().from(schema.notifications).where(isNull(schema.notifications.userId)).orderBy(desc(schema.notifications.id)).limit(30), db.select().from(schema.testimonials).orderBy(desc(schema.testimonials.id))]);
  return <><PageTitle t="Messages" /><Notice sp={await searchParams} />
    <form className="form cl" action={messageAction} style={{ padding: 16 }}><input type="hidden" name="op" value="news" /><h3>Annonce à tous les membres</h3><label>Message<textarea name="body" required /></label><button className="btn pri sm">Publier</button></form>
    <form className="form cl" action={messageAction} style={{ padding: 16, marginTop: 14 }}><input type="hidden" name="op" value="banner" /><h3>Bandeau en haut de l&apos;application</h3><label>Texte<input name="banner" defaultValue={site.banner} placeholder="Ex. Livraison offerte ce week-end" /></label><button className="btn pri sm">Enregistrer</button></form>
    <form className="form cl" action={messageAction} style={{ padding: 16, marginTop: 14 }}><input type="hidden" name="op" value="testi" /><h3>Témoignages clients</h3><p className="mut" style={{ margin: 0, fontSize: 14 }}>Publiez uniquement des avis réels, avec l&apos;accord de leur auteur.</p><div className="g2"><label>Témoignage<textarea name="body" required /></label><label>Auteur (prénom, ville, pays)<input name="author" required /></label></div><button className="btn pri sm">Ajouter</button></form>
    {testis.length ? <div className="list" style={{ marginTop: 10 }}>{testis.map(t => <div className="row" key={t.id}><span className="rt"><span>« {t.body} »</span><small>{t.author}</small></span><form action={messageAction}><input type="hidden" name="op" value="testi-del" /><input type="hidden" name="id" value={t.id} /><button className="btn sm">Retirer</button></form></div>)}</div> : null}
    <h3 style={{ margin: '18px 0 8px' }}>Annonces publiées</h3><div className="list">{news.map(n => <div className="row" key={n.id}><span className="rt"><span>{n.body}</span><small>{dTime(n.createdAt)}</small></span><form action={messageAction}><input type="hidden" name="op" value="news-del" /><input type="hidden" name="id" value={n.id} /><button className="btn sm">Retirer</button></form></div>)}</div></>;
}
