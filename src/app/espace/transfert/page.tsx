import { PasswordInput } from '@/components/fields';
import { KycWarn } from '@/components/kycwarn';
import { desc, eq, or } from 'drizzle-orm';
import { db, schema } from '@/db';
import { Notice, PageTitle, dTime } from '@/components/ui';
import { Submit } from '@/components/client';
import { PT } from '@/lib/shared';
import { transferAction } from '../../actions';
import { me } from '../data';
export default async function Transfert({ searchParams }: { searchParams: Promise<{ ok?: string; e?: string }> }) {
  const { u, w, plan, local } = await me();
  const list = await db.select().from(schema.transfers).where(or(eq(schema.transfers.fromId, u.id), eq(schema.transfers.toId, u.id))).orderBy(desc(schema.transfers.createdAt)).limit(30);
  return <><PageTitle t="Transfert" /><Notice sp={await searchParams} /><KycWarn userId={u.id} />
    <form className="form cl" action={transferAction} style={{ padding: 18, maxWidth: 620 }}><h3>Transférer à un membre</h3><p className="mut" style={{ margin: 0, fontSize: 14 }}>Envoyez une partie de votre solde disponible à un autre membre grâce à son identifiant (exemple : DREXXXXX). Disponible : <b>{local(w.cashCents)}</b> ({PT(w.cashCents)}). Plafond sur 24 h : {PT(plan.transferDailyCapCents)}.</p>
      <label>Identifiant du bénéficiaire<input name="to" required pattern="[Dd][Rr][Ee][A-Za-z0-9]{5}" placeholder="DRE…" style={{ textTransform: 'uppercase' }} /></label>
      <label>Montant (PT)<input name="amount" required inputMode="decimal" /></label>
      <label>Mot de passe (confirmation)<PasswordInput name="password" required autoComplete="current-password" /></label>
      <label className="fl"><input type="checkbox" required />Je confirme le bénéficiaire et le montant. Un transfert est définitif.</label><Submit>Transférer</Submit></form>
    {list.length ? <><div className="sec-h" style={{ marginTop: 18 }}><h2>Derniers transferts</h2></div><div className="list">{list.map(t => <div className="row" key={t.id}><span className="rt"><b>{t.fromId === u.id ? 'Envoyé' : 'Reçu'} · {t.id}</b><small>{dTime(t.createdAt)}</small></span><span className={t.fromId === u.id ? 'amt-m' : 'amt-p'}>{t.fromId === u.id ? '−' : '+'}{PT(t.amountCents)}</span></div>)}</div></> : null}</>;
}
