import Link from 'next/link';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { db, schema } from '@/db';
import { Icon, Notice, PageTitle, dTime } from '@/components/ui';
import { Submit } from '@/components/client';
import { PROVIDERS, fcfa, fmt2, ORDER_STATUS } from '@/lib/shared';
import { providerReady } from '@/server/payments';
import { topupAction } from '../../actions';
import { me } from '../data';
export const metadata = { title: 'Recharger mon compte', robots: { index: false } };
const QUICK = [5000, 10000, 25000, 50000, 100000, 250000];
export default async function Recharge({ searchParams }: { searchParams: Promise<{ ok?: string; e?: string; a?: string }> }) {
  const sp = await searchParams, { u, w, local, site } = await me();
  const provs = site.providers.filter(p => PROVIDERS[p] && providerReady(p));
  const a = Number(sp.a) >= 1000 ? Number(sp.a) : 10000;
  const list = await db.select().from(schema.orders).where(and(eq(schema.orders.userId, u.id), inArray(schema.orders.kind, ['recharge']))).orderBy(desc(schema.orders.createdAt)).limit(20);
  return <><PageTitle t="Recharger mon compte" /><Notice sp={sp} />
    <div className="g2" style={{ alignItems: 'start' }}>
      <form className="form cl" action={topupAction} style={{ padding: 18 }}><div className="wd-head"><span className="wd-badge"><Icon id="i-topup" /></span><h3 style={{ margin: 0 }}>Ajouter de l&apos;argent</h3></div>
        <p className="mut" style={{ margin: 0, fontSize: 14 }}>Le montant payé en ligne est ajouté à votre solde. Vous réglez ensuite vos achats en un clic, en choisissant « Solde Dolvebi » au moment de commander.</p>
        <div className="topup-q">{QUICK.map(q => <Link key={q} className={'btn sm' + (q === a ? ' pri' : '')} href={`/espace/recharge?a=${q}`} scroll={false}>{fcfa(q)}</Link>)}</div>
        <label>Montant (FCFA)<input key={a} name="amount" required inputMode="numeric" defaultValue={a} pattern="[0-9 ]{4,9}" /><small className="mut">Entre 1 000 et 5 000 000 FCFA par recharge. 550 FCFA = 1 $.</small></label>
        <h3 style={{ marginTop: 4 }}>Moyen de paiement</h3>
        {provs.length ? <div className="pays">{provs.map((p, i) => <label key={p}><input type="radio" name="provider" value={p} defaultChecked={!i} required /><span>{PROVIDERS[p]}</span></label>)}</div>
          : <div className="notice warn">Le paiement en ligne n&apos;est pas encore configuré. Revenez dans quelques instants.</div>}
        <div className="notice">Aucun versement en espèces n&apos;est accepté. Votre solde n&apos;est crédité qu&apos;après confirmation du paiement par le prestataire.</div>
        <Submit className="btn pri full" disabled={!provs.length}>Payer et recharger</Submit></form>
      <div className="cl" style={{ padding: 18, display: 'grid', gap: 10 }}><h3>Solde disponible</h3><b style={{ fontSize: 28 }}>{local(w.cashCents)}</b><small className="mut">soit {fmt2(w.cashCents / 100)} $</small>
        <Link className="btn" href="/rayons"><Icon id="i-store" />Faire mes achats</Link>
        <h3 style={{ marginTop: 8 }}>Mes recharges</h3>
        {list.length ? <div className="list">{list.map(o => <div className="row" key={o.id}><span className="rt"><b>{fcfa(o.totalXaf)}</b><small>{o.ref} · {dTime(o.createdAt)}</small></span><span className="st">{o.paidAt ? 'Créditée' : ORDER_STATUS[o.status]}</span></div>)}</div> : <small className="mut">Aucune recharge pour le moment.</small>}</div></div></>;
}
