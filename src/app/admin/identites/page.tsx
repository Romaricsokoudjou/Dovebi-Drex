import Link from 'next/link';
import { desc, eq, sql } from 'drizzle-orm';
import { db, schema } from '@/db';
import { Avatar, Empty, Notice, PageTitle, dDate, dTime } from '@/components/ui';
import { kycState } from '@/components/kycwarn';
import { ID_TYPES } from '@/lib/shared';
import { kycDecisionAction } from '../../actions';
import { guard } from '../guard';
const LAB: Record<string, [string, string]> = { en_attente: ['wait', 'À vérifier'], valide: ['ok', 'Identité vérifiée'], refuse: ['ko', 'Refusée'], expire: ['ko', 'Pièce expirée'] };
export default async function Identites({ searchParams }: { searchParams: Promise<{ ok?: string; e?: string; f?: string }> }) {
  await guard('members.view'); const sp = await searchParams;
  const rows = await db.select({ k: schema.kyc, u: { id: schema.users.id, name: schema.users.name, code: schema.users.code, email: schema.users.email, avatar: schema.users.avatar } }).from(schema.kyc).innerJoin(schema.users, eq(schema.users.id, schema.kyc.userId))
    .orderBy(sql`case when ${schema.kyc.status} = 'en_attente' then 0 else 1 end`, desc(schema.kyc.submittedAt)).limit(300);
  return <><PageTitle t="Identités" /><Notice sp={sp} />
    <p className="mut" style={{ fontSize: 14 }}>Comparez le nom, la photo et la date d&apos;expiration avant de valider. Sans identité vérifiée et valide, le membre ne peut ni transférer, ni retirer ses commissions. Chaque consultation de pièce est inscrite au journal d&apos;audit.</p>
    {rows.length ? <div className="list">{rows.map(({ k, u }) => { const st = kycState(k)!; return <div key={k.userId} className="row" style={{ flexWrap: 'wrap', alignItems: 'flex-start' }}><Avatar src={u.avatar} name={u.name} size={40} />
      <span className="rt"><b>{u.name}</b> <span className={'pill-st ' + LAB[st][0]}>{LAB[st][1]}</span><small>{ID_TYPES[k.docType]} n° {k.docNumber} · expire le {dDate(String(k.expiresOn) + 'T12:00:00Z')}</small><small>{u.code} · {u.email} · reçue le {dTime(k.submittedAt)}</small>{k.note ? <small>Motif : {k.note}</small> : null}</span>
      <div className="kyc-ths"><a className="kyc-th" href={`/api/prive/${k.rectoId}`} target="_blank" rel="noopener"><img src={`/api/prive/${k.rectoId}`} alt="Recto" loading="lazy" /><small>{k.docType === 'passeport' ? 'Page photo' : 'Recto'}</small></a>{k.versoId ? <a className="kyc-th" href={`/api/prive/${k.versoId}`} target="_blank" rel="noopener"><img src={`/api/prive/${k.versoId}`} alt="Verso" loading="lazy" /><small>Verso</small></a> : null}</div>
      <div className="chips" style={{ flexBasis: '100%' }}>{st === 'en_attente' ? <form action={kycDecisionAction}><input type="hidden" name="id" value={u.id} /><input type="hidden" name="op" value="valider" /><button className="btn sm pri">Valider l&apos;identité</button></form> : null}
        {st === 'en_attente' || st === 'valide' ? <form action={kycDecisionAction} style={{ display: 'flex', gap: 6 }}><input type="hidden" name="id" value={u.id} /><input type="hidden" name="op" value="refuser" /><input className="inp" name="note" required placeholder="Motif communiqué au membre" /><button className="btn sm">{st === 'valide' ? 'Retirer la validation' : 'Refuser'}</button></form> : null}
        <Link className="btn sm" href={`/admin/membres/${u.id}`}>Fiche du compte</Link></div></div>; })}</div>
      : <Empty icon="i-user" title="Aucune pièce reçue" text="Les pièces d'identité envoyées par les membres apparaîtront ici." />}</>;
}
