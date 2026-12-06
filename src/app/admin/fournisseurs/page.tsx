import Link from 'next/link';
import { count, desc, eq, sql } from 'drizzle-orm';
import { db, schema } from '@/db';
import { Avatar, Empty, Icon, Notice, PageTitle, dTime } from '@/components/ui';
import { supplierDecisionAction } from '../../actions';
import { guard } from '../guard';
const LAB: Record<string, [string, string]> = { en_attente: ['wait', 'À vérifier'], valide: ['ok', 'Fournisseur validé'], refuse: ['ko', 'Refusé'] };
export default async function Fournisseurs({ searchParams }: { searchParams: Promise<{ ok?: string; e?: string }> }) {
  await guard('members.view'); const sp = await searchParams;
  const [rows, pc] = await Promise.all([
    db.select({ s: schema.suppliers, u: { id: schema.users.id, name: schema.users.name, code: schema.users.code, email: schema.users.email, avatar: schema.users.avatar } }).from(schema.suppliers).innerJoin(schema.users, eq(schema.users.id, schema.suppliers.userId)).orderBy(sql`case when ${schema.suppliers.status} = 'en_attente' then 0 else 1 end`, desc(schema.suppliers.submittedAt)).limit(300),
    db.select({ s: schema.products.supplierId, n: count() }).from(schema.products).where(eq(schema.products.active, true)).groupBy(schema.products.supplierId)]);
  const n = (id: string) => Number(pc.find(x => x.s === id)?.n || 0);
  return <><PageTitle t="Fournisseurs" /><Notice sp={sp} />
    <p className="mut" style={{ fontSize: 14 }}>Vérifiez le NIF et le registre de commerce avant de valider. Dolvebi prélève 10 % sur chaque vente d&apos;un fournisseur (modifiable par produit). Tant qu&apos;une demande n&apos;est pas validée, le membre reste distributeur.</p>
    {rows.length ? <div className="list">{rows.map(({ s, u }) => <div key={s.userId} className="row" style={{ flexWrap: 'wrap', alignItems: 'flex-start' }}><Avatar src={u.avatar} name={u.name} size={40} />
      <span className="rt"><b>{s.shop}</b> <span className={'pill-st ' + LAB[s.status][0]}>{LAB[s.status][1]}</span><small>RC n° {s.rccm} · NIF {s.nif} · {s.city}, {s.country} · {s.phone}</small><small>{u.name} ({u.code}) · {u.email} · reçue le {dTime(s.submittedAt)}</small><small>Produits : {s.products}</small>{s.note ? <small>Motif : {s.note}</small> : null}</span>
      <div className="chips" style={{ flexBasis: '100%' }}><a className="chip" href={`/api/prive/${s.docId}`} target="_blank" rel="noopener"><Icon id="i-box" />Voir le registre</a>
        {s.status === 'en_attente' ? <form action={supplierDecisionAction}><input type="hidden" name="id" value={u.id} /><input type="hidden" name="op" value="valider" /><button className="btn sm pri">Valider le fournisseur</button></form> : null}
        {s.status === 'valide' ? <><Link className="btn sm pri" href={`/admin/produits/nouveau?fournisseur=${u.id}`}><Icon id="i-plus" />Ajouter un produit</Link><Link className="btn sm" href={`/admin/produits?fournisseur=${u.id}`}>{n(u.id)} produit(s) en ligne</Link></> : null}
        {s.status !== 'refuse' ? <form action={supplierDecisionAction} style={{ display: 'flex', gap: 6 }}><input type="hidden" name="id" value={u.id} /><input type="hidden" name="op" value="refuser" /><input className="inp" name="note" required placeholder="Motif communiqué au membre" /><button className="btn sm">{s.status === 'valide' ? 'Retirer le statut' : 'Refuser'}</button></form> : null}
        <Link className="btn sm" href={`/admin/membres/${u.id}`}>Fiche du compte</Link></div></div>)}</div>
      : <Empty icon="i-store" title="Aucune demande de fournisseur" text="Les demandes déposées par les distributeurs apparaîtront ici avec leur NIF et leur registre de commerce." />}</>;
}
