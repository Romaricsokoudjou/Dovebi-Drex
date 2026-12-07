import Link from 'next/link';
import { desc, ilike, or, eq } from 'drizzle-orm';
import { db, schema } from '@/db';
import { Notice, PageTitle, dDate , Avatar } from '@/components/ui';
import { can, allRoles } from '@/server/auth';
import { PT, fmt2 } from '@/lib/shared';
import { memberAction } from '../../actions';
import { guard } from '../guard';
import { Pager, PER, pageOf } from '@/components/pager';
export default async function Membres({ searchParams }: { searchParams: Promise<{ q?: string; ok?: string; e?: string; page?: string }> }) {
  const me = await guard('members.view'), sp = await searchParams, q = (sp.q || '').trim();
  const rows = await db.select({ u: schema.users, w: schema.wallets }).from(schema.users).leftJoin(schema.wallets, eq(schema.wallets.userId, schema.users.id))
    .where(q ? or(ilike(schema.users.name, `%${q}%`), ilike(schema.users.email, `%${q}%`), ilike(schema.users.code, `%${q}%`), ilike(schema.users.phone, `%${q}%`)) : undefined).orderBy(desc(schema.users.createdAt)).limit(PER + 1).offset((pageOf(sp.page) - 1) * PER);
  return <><PageTitle t="Comptes" /><Notice sp={sp} /><form className="adm-bar"><input className="inp" name="q" defaultValue={q} placeholder="Nom, e-mail, identifiant, téléphone…" /><button className="btn sm">Rechercher</button>{can(me, 'members.view') ? <a className="btn sm" href="/admin/membres/csv">Exporter les contacts (CSV)</a> : null}</form>
    <div className="tbl-w"><table className="tbl"><thead><tr><th>Membre</th><th>Statut</th><th className="n">Semaine</th><th className="n">En attente</th><th className="n">Disponible</th><th>Zone</th><th>Actions</th></tr></thead><tbody>
      {rows.slice(0, PER).map(({ u, w }) => <tr key={u.id}><td><Link className="who" href={`/admin/membres/${u.id}`}><Avatar src={u.avatar} name={u.name} size={34} /><b>{u.name}</b></Link> {u.blocked ? <span className="pill-st ko">Bloqué</span> : null}<br /><small className="mut">{u.code} · {u.email} · {u.phone}{u.whatsapp ? ` · WhatsApp ${u.whatsapp}` : ''} · {u.country} · inscrit le {dDate(u.createdAt)}</small></td>
        <td>{u.proAt ? 'Pro certifié' : u.partnerAt ? 'Distributeur' : 'Client'}<br /><small className="mut">{PT(w?.earnedCents || 0)} gagnés</small></td><td className="n">{PT(w?.weekCents || 0)}</td><td className="n">{PT(w?.pendingCents || 0)}</td><td className="n">{fmt2(((w?.cashCents || 0) + (w?.reservedCents || 0)) / 100)} $</td>
        <td>{u.currency}</td>
        <td style={{ minWidth: 260 }}><Link className="btn sm pri" href={`/admin/membres/${u.id}`}>Fiche complète</Link> <details style={{ display: 'inline-block' }}><summary className="btn sm">Actions rapides</summary><div style={{ display: 'grid', gap: 8, marginTop: 8 }}>
          {can(me, 'messages') ? <form action={memberAction} style={{ display: 'flex', gap: 6 }}><input type="hidden" name="id" value={u.id} /><input type="hidden" name="op" value="msg" /><input className="inp" name="body" placeholder="Message au membre" required /><button className="btn sm">Envoyer</button></form> : null}
          {can(me, '*') ? <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}><form action={memberAction}><input type="hidden" name="id" value={u.id} /><input type="hidden" name="op" value="adhesion" /><button className="btn sm">Adhésion +1 an</button></form><form action={memberAction}><input type="hidden" name="id" value={u.id} /><input type="hidden" name="op" value="block" /><button className="btn sm">{u.blocked ? 'Débloquer' : 'Bloquer'}</button></form></div> : null}
          {u.role === 'superadmin' ? <span className="pill-st ok">Super administrateur</span> : can(me, 'roles') ? <><form action={memberAction} style={{ display: 'flex', gap: 6 }}><input type="hidden" name="id" value={u.id} /><input type="hidden" name="op" value="role" /><select className="inp" name="role" defaultValue={u.role}><option value="membre">Membre</option>{Object.entries(allRoles()).filter(([k]) => k !== 'superadmin').map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select><button className="btn sm">Rôle</button></form>
            <form action={memberAction} style={{ display: 'flex', gap: 6 }}><input type="hidden" name="id" value={u.id} /><input type="hidden" name="op" value="adjust" /><input className="inp" name="amount" placeholder="± PT" style={{ maxWidth: 90 }} required /><input className="inp" name="reason" placeholder="Motif (obligatoire)" required /><button className="btn sm">Ajuster</button></form></> : null}
        </div></details></td></tr>)}</tbody></table></div><Pager page={pageOf(sp.page)} more={rows.length > PER} base={`/admin/membres?q=${encodeURIComponent(q)}`} /></>;
}
