import Link from 'next/link';
import { count, desc, eq } from 'drizzle-orm';
import { db, schema } from '@/db';
import { Icon, PageTitle, Avatar, Empty, dDate } from '@/components/ui';
import { PT, ORDER_STATUS, fmt } from '@/lib/shared';
import { me, ledgerOf } from './data';
import { WalletCard } from './wal';
import { WeekChart, ClosesTable, closesOf } from './weeks';
import { KycWarn } from '@/components/kycwarn';
import { LedgerList } from './ledger';
export default async function Dashboard() {
  const { u, w, stats, local, week, partner, pro, plan } = await me();
  const hello = <Link href="/espace/profil" className="dash-hello"><Avatar src={u.avatar} name={u.name} size={52} /><span><b>Bonjour {u.firstName || u.name.split(' ')[0]}</b><small>{u.code} · {u.role === 'superadmin' ? 'Super administrateur · racine du réseau' : pro ? 'Distributeur Pro certifié' : partner ? 'Distributeur' : 'Client'}</small></span></Link>;
  if (!partner) {
    const orders = await db.select().from(schema.orders).where(eq(schema.orders.userId, u.id)).orderBy(desc(schema.orders.createdAt)).limit(5);
    return <><PageTitle t="Mon compte" />{hello}
      <div className="cl promo-dist" style={{ padding: 20, display: 'grid', gap: 10 }}><small className="mut">Programme distributeur · gratuit</small><b style={{ fontSize: 22 }}>Recommandez nos produits et gagnez des points sur chaque vente.</b>
        <span className="mut">Chaque produit affiche les points qu&apos;il vous rapporte. Ils sont convertis chaque semaine sur votre solde, retirable à tout moment.</span>
        <Link className="btn pri" href="/espace/partenaire" style={{ justifySelf: 'start' }}>Devenir distributeur</Link></div>
      <div className="sec-h"><h2>Mes commandes</h2><Link href="/espace/commandes">Tout voir</Link></div>
      {orders.length ? <div className="list">{orders.map(o => <Link className="row" key={o.id} href={`/suivi/${o.ref}`}><span className="ri"><Icon id="i-box" /></span><span className="rt"><b>{o.ref}</b><small>{dDate(o.createdAt)} · {fmt(o.totalXaf)} FCFA</small></span><span className="pill-st">{ORDER_STATUS[o.status] || o.status}</span></Link>)}</div>
        : <Empty icon="i-cart" title="Aucune commande pour le moment" text="Vos achats et leur suivi de livraison apparaîtront ici." />}</>;
  }
  const [[{ n }], led, closes] = await Promise.all([db.select({ n: count() }).from(schema.users).where(eq(schema.users.sponsorId, u.id)), ledgerOf(u.id, 6), closesOf(u.id, 12)]);
  return <><PageTitle t="Tableau de bord" />{hello}
    <KycWarn userId={u.id} />
    {!u.emailVerifiedAt ? <div className="notice warn" style={{ marginBottom: 12 }}>Adresse e-mail non vérifiée.</div> : null}
    <div className="trio">
      <div className="kpi"><small>Points depuis le début</small><b>{PT(w.earnedCents)}</b><small>{local(w.earnedCents)}</small></div>
      <div className="kpi hot"><small>Points de la semaine</small><b>{PT(week)}</b><small>Clôture lundi 00 h (UTC) · remise à zéro</small></div>
      <div className="kpi"><small>Solde disponible</small><b>{local(w.cashCents)}</b><small>{PT(w.pendingCents)} en attente de livraison</small></div></div>
    <div className="acts4 acts5" style={{ marginTop: 14 }}><Link className="act" href="/espace/recharge"><span className="act-wd"><Icon id="i-topup" /></span>Recharger</Link><Link className="act" href="/rayons"><span><Icon id="i-store" /></span>Créer un lien</Link><Link className="act" href="/espace/transfert"><span><Icon id="i-split" /></span>Transférer</Link><Link className="act" href="/espace/retrait"><span className="act-wd"><Icon id="i-withdraw" /></span>Retirer</Link><Link className="act" href="/espace/historique"><span><Icon id="i-clock" /></span>Historique</Link></div>
    <div className="home-top" style={{ marginTop: 14 }}><WeekChart closes={closes} week={week} />
      <div className="cl" style={{ padding: 18, display: 'grid', gap: 10, alignContent: 'start' }}><small className="mut">Votre statut</small><b style={{ fontSize: 20 }}>{pro ? 'Distributeur Pro certifié' : 'Distributeur'}</b>
        <small className="mut">{pro ? `Vous percevez ${plan.gens.map((p, i) => p + ' % en G' + (i + 1)).join(', ')} sur les ventes de votre réseau.` : 'Vous gagnez les points de vos propres ventes.'}</small>
        {!pro ? <Link href="/espace/partenaire" className="btn">Devenir Pro certifié · {fmt(plan.partnerFee)} FCFA</Link> : null}
        <div className="g2" style={{ gap: 8 }}><div className="kpi" style={{ padding: 10 }}><small>Filleuls directs</small><b>{Number(n)}</b></div><div className="kpi" style={{ padding: 10 }}><small>Réseau Dolvebi</small><b style={{ fontSize: 15 }}>{PT(stats.totalCents)}</b></div></div></div></div>
    <div className="sec-h"><h2>Semaines clôturées</h2><Link href="/espace/portefeuille">Portefeuille</Link></div><div className="cl" style={{ padding: 14 }}><ClosesTable closes={closes.slice(0, 6)} local={local} /></div>
    <div className="sec-h"><h2>Dernières opérations</h2><Link href="/espace/historique">Tout voir</Link></div><LedgerList list={led} local={local} /></>;
}
