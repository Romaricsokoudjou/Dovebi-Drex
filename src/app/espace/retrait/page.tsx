import { PasswordInput } from '@/components/fields';
import { Icon } from '@/components/ui';
import { KycWarn } from '@/components/kycwarn';
import { desc, eq } from 'drizzle-orm';
import { db, schema } from '@/db';
import { Notice, PageTitle, dTime } from '@/components/ui';
import { Submit } from '@/components/client';
import { fmt2 } from '@/lib/shared';
import { withdrawAction } from '../../actions';
import { me } from '../data';
export default async function Retrait({ searchParams }: { searchParams: Promise<{ ok?: string; e?: string }> }) {
  const { u, w, local, cur, plan } = await me();
  const list = await db.select().from(schema.withdrawals).where(eq(schema.withdrawals.userId, u.id)).orderBy(desc(schema.withdrawals.createdAt)).limit(30);
  const pending = list.some(r => r.status === 'en_attente');
  return <><PageTitle t="Retraits" /><Notice sp={await searchParams} /><KycWarn userId={u.id} />
    <form className="form cl" action={withdrawAction} style={{ padding: 18, maxWidth: 620 }}><div className="wd-head"><span className="wd-badge"><Icon id="i-withdraw" /></span><h3 style={{ margin: 0 }}>Demander un retrait</h3></div>
      <p className="mut" style={{ margin: 0, fontSize: 14 }}>Depuis votre solde converti ({local(w.cashCents)}), via nos agrégateurs de paiement internationaux. Minimum : {fmt2(plan.minWithdrawUsdCents / 100)} $.</p>
      {pending ? <div className="notice warn">Une demande de retrait est déjà en cours de traitement.</div> : null}
      <label>Montant ({cur})<input name="amount" required inputMode="decimal" /></label>
      <label>Méthode<select name="method"><option>Mobile money (agrégateur)</option><option>Virement bancaire</option><option>PayPal</option></select></label>
      <label>Coordonnées du compte de réception<textarea name="account" required placeholder="Numéro de portefeuille, IBAN, adresse PayPal…" /></label>
      <label>Mot de passe (confirmation)<PasswordInput name="password" required autoComplete="current-password" /></label>
      <Submit disabled={pending || !w.cashCents}>Envoyer la demande</Submit></form>
    {list.length ? <><div className="sec-h" style={{ marginTop: 18 }}><h2>Mes demandes</h2></div><div className="list">{list.map(r => <div className="row" key={r.id}><span className="rt"><b>{r.id} · {local(r.amountUsdCents)}</b><small>{dTime(r.createdAt)} · {r.method}{r.reference ? ' · réf. ' + r.reference : ''}{r.note ? ' · ' + r.note : ''}</small></span><span className={'pill-st ' + (r.status === 'en_attente' ? 'wait' : r.status === 'refusee' ? 'ko' : '')}>{r.status === 'en_attente' ? 'en attente' : r.status === 'payee' ? 'payée' : 'refusée'}</span></div>)}</div></> : null}</>;
}
