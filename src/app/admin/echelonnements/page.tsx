import { and, desc, eq, ne } from 'drizzle-orm';
import { db, schema } from '@/db';
import { Empty, Notice, PageTitle, dTime } from '@/components/ui';
import { Submit } from '@/components/client';
import { can, roleName } from '@/server/auth';
import { ORDER_STATUS, fcfa } from '@/lib/shared';
import { installmentDecisionAction } from '../../actions';
import { guard } from '../guard';
/* Paiements échelonnés (iPhone) : le super administrateur valide et délègue ; le collaborateur délégué contacte le client. */
export default async function Echelonnements({ searchParams }: { searchParams: Promise<{ ok?: string; e?: string }> }) {
  const me = await guard('orders.view'), sp = await searchParams, boss = can(me, 'roles');
  const all = await db.select().from(schema.orders).where(and(eq(schema.orders.payMethod, 'tranches'), boss ? undefined : eq(schema.orders.assignedTo, me.id))).orderBy(desc(schema.orders.createdAt)).limit(200);
  const team = boss ? await db.select({ id: schema.users.id, name: schema.users.name, code: schema.users.code, role: schema.users.role }).from(schema.users).where(ne(schema.users.role, 'membre')) : [];
  const byId = new Map(team.map(t => [t.id, t]));
  const H = (id: string, op: string) => <><input type="hidden" name="id" value={id} /><input type="hidden" name="op" value={op} /></>;
  return <><PageTitle t="Paiements échelonnés" /><Notice sp={sp} />
    <p className="mut" style={{ marginTop: 0 }}>{boss ? 'Validez chaque demande et confiez-la au collaborateur qui contactera le client. Le prix inclut la majoration de 40 %.' : 'Les demandes qui vous ont été confiées : contactez le client, puis signalez le paiement une fois reçu.'}</p>
    {all.length ? <div className="list" style={{ gap: 12 }}>{all.map(o => { const ag = o.assignedTo ? byId.get(o.assignedTo) : null; return <div key={o.id} className="cl" style={{ padding: 16, display: 'grid', gap: 8 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}><b>{o.ref} · {o.items[0]?.name}{o.items[0] && Object.keys(o.items[0].sel || {}).length ? ` (${Object.values(o.items[0].sel).join(', ')})` : ''}</b><span className="pill-st">{ORDER_STATUS[o.status] || o.status}</span></div>
      <span><b>{fcfa(o.totalXaf)}</b> <small className="mut">· demandé le {dTime(o.createdAt)}</small></span>
      <span>{o.buyerName} · <a href={`tel:${o.buyerPhone.replace(/[^\d+]/g, '')}`}>{o.buyerPhone}</a> · <a target="_blank" rel="noopener" href={`https://wa.me/${o.buyerWhatsapp.replace(/\D/g, '')}`}>WhatsApp</a> · {o.buyerEmail}</span>
      <small className="mut">{o.buyerCountry}{o.address ? ` · ${o.address}` : ''}{o.note ? ` · ${o.note}` : ''}</small>
      {ag || o.assignedTo ? <small>Confiée à <b>{ag ? `${ag.name} (${roleName(ag.role)})` : 'vous'}</b></small> : null}
      {boss && ['rdv_a_fixer', 'contrat_signe'].includes(o.status) ? <div className="chips">
        <form action={installmentDecisionAction} style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{H(o.id, 'deleguer')}<select className="inp" name="agent" defaultValue={o.assignedTo || ''} required><option value="">Collaborateur…</option>{team.map(t => <option key={t.id} value={t.id}>{t.name} · {roleName(t.role)}</option>)}</select><Submit className="btn sm pri">{o.status === 'rdv_a_fixer' ? 'Valider et déléguer' : 'Changer de collaborateur'}</Submit></form>
        <form action={installmentDecisionAction}>{H(o.id, 'refuser')}<Submit className="btn sm">Refuser</Submit></form></div> : null}
      {o.status === 'contrat_signe' && (boss || o.assignedTo === me.id) ? <form action={installmentDecisionAction}>{H(o.id, 'payee')}<Submit className="btn sm">Paiement reçu : marquer payée</Submit></form> : null}
    </div>; })}</div> : <Empty icon="i-split" title="Aucune demande" text="Les demandes de paiement échelonné des clients (iPhone) apparaîtront ici." />}</>;
}
