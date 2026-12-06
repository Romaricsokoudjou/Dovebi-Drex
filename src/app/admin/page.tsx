import { catalogEmpty } from '@/server/catalog-seed';
import { starterCatalogAction } from '../actions';
import { Submit } from '@/components/client';
import { count, eq, sql, and, isNotNull } from 'drizzle-orm';
import { db, schema } from '@/db';
import { PageTitle, Notice } from '@/components/ui';
import { can } from '@/server/auth';
import { PT, fcfa, fmt2 } from '@/lib/shared';
import { getStats } from '@/server/settings';
import { guard } from './guard';
import Link from 'next/link';
import { Icon } from '@/components/ui';
import { badges } from './badges';
import { fmt } from '@/lib/shared';
export default async function Dash({ searchParams }: { searchParams: Promise<{ ok?: string; e?: string }> }) {
  const me = await guard('dashboard'), sp = await searchParams, empty = await catalogEmpty();
  const [stats] = await Promise.all([getStats()]);
  const [[o], [m], [w], [wd], [fr], [gr], [low]] = await Promise.all([
    db.select({ n: count(), ca: sql<number>`coalesce(sum(case when ${schema.orders.paidAt} is not null and ${schema.orders.status} not in ('annulee','remboursee') then ${schema.orders.totalXaf} else 0 end),0)::bigint`, wait: sql<number>`count(*) filter (where ${schema.orders.status} = 'en_attente_paiement')::int` }).from(schema.orders),
    db.select({ n: count() }).from(schema.users),
    db.select({ p: sql<number>`coalesce(sum(${schema.wallets.pendingCents}),0)::bigint`, a: sql<number>`coalesce(sum(${schema.wallets.weekCents} + ${schema.wallets.availableCents}),0)::bigint`, c: sql<number>`coalesce(sum(${schema.wallets.cashCents} + ${schema.wallets.reservedCents}),0)::bigint` }).from(schema.wallets),
    db.select({ n: count() }).from(schema.withdrawals).where(eq(schema.withdrawals.status, 'en_attente')),
    db.select({ n: count() }).from(schema.fraudFlags).where(eq(schema.fraudFlags.resolved, false)),
    db.select({ c: sql<number>`count(*) filter (where ${schema.users.partnerAt} is null)::int`, d: sql<number>`count(*) filter (where ${schema.users.partnerAt} is not null and ${schema.users.proAt} is null)::int`, p: sql<number>`count(*) filter (where ${schema.users.proAt} is not null)::int` }).from(schema.users),
    db.select({ n: count() }).from(schema.products).where(and(eq(schema.products.active, true), sql`${schema.products.stock} <= 0`)),
  ]);
  void isNotNull;
  const b = await badges(), [pro] = await db.select().from(schema.settings).where(eq(schema.settings.key, 'pro')), dx = (pro?.value || {}) as { adminXaf?: number; count?: number };
  const todo: [string, string, string, number, string][] = [['/admin/fournisseurs', 'i-store', 'Fournisseurs à vérifier', b['/admin/fournisseurs'], 'NIF et registre de commerce reçus'], ['/admin/identites', 'i-user', 'Identités à vérifier', b['/admin/identites'], 'Pièces officielles reçues'], ['/admin/commandes', 'i-truck', 'Commandes à traiter', b['/admin/commandes'], 'À expédier ou rendez-vous 3 tranches'], ['/admin/retraits', 'i-split', 'Retraits à payer', b['/admin/retraits'], 'Demandes des membres'], ['/admin/stock', 'i-box', 'Produits en rupture', b['/admin/produits'], 'Stock à zéro']];
  const parts: [string, number][] = [['Clients', Number(gr.c)], ['Distributeurs', Number(gr.d)], ['Distributeurs Pro', Number(gr.p)]], tot = parts.reduce((a, x) => a + x[1], 0) || 1;
  return <><PageTitle t="Gestion" /><Notice sp={sp} />
    {empty && can(me, 'roles') ? <form action={starterCatalogAction} className="cl" style={{ padding: 18, marginBottom: 14, display: 'grid', gap: 10 }}><h3>Première mise en service</h3><span className="mut">La boutique est vide. Chargez le catalogue de départ : les rayons et les produits préparés pour Dolvebi. Vous pourrez ensuite tout modifier depuis Produits.</span><Submit className="btn pri">Charger le catalogue de départ</Submit></form> : null}
    <div className="ctl-head"><div><h2>Centre de contrôle</h2><span className="mut">{new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })} · {m.n} comptes</span></div>
      <div className="chips"><Link className="btn sm pri" href="/admin/produits/nouveau"><Icon id="i-plus" />Nouveau produit</Link><Link className="btn sm" href="/admin/messages"><Icon id="i-mail" />Écrire à tous</Link><Link className="btn sm" href="/admin/parametres"><Icon id="i-gear" />Configurer</Link></div></div>
    <div className="todo">{todo.map(([h, i, t, n, sub]) => <Link key={h} href={h} className={'td' + (n ? ' hot' : '')}><span className="ci"><Icon id={i} /></span><b>{n}</b><span>{t}</span><small>{sub}</small></Link>)}</div>
    <div className="kpis"><div className="kpi"><small>Compte administrateur · certifications Pro</small><b>{fmt(Number(dx.adminXaf || 0))} FCFA</b><small>{dx.count || 0} certification(s)</small></div>
    <div className="kpi"><small>Chiffre d&apos;affaires encaissé</small><b>{fcfa(Number(o.ca))}</b></div><div className="kpi"><small>Commandes</small><b>{o.n}</b><small>{o.wait} en attente de paiement</small></div>
    <div className="kpi"><small>Membres</small><b>{m.n}</b></div><div className="kpi"><small>Volume réseau total</small><b>{PT(stats.totalCents)}</b></div>
    <div className="kpi"><small>Points en attente de livraison</small><b>{PT(Number(w.p))}</b></div><div className="kpi"><small>Points des semaines en cours</small><b>{PT(Number(w.a))}</b></div>
    <div className="kpi"><small>Soldes convertis à payer</small><b>{fmt2(Number(w.c) / 100)} $</b></div><div className="kpi"><small>Retraits à traiter</small><b>{wd.n}</b><small>{fr.n} alertes · {low.n} stocks bas</small></div></div>
    <h3 style={{ marginBottom: 10 }}>Répartition des comptes</h3><div className="cl" style={{ padding: '12px 16px', display: 'grid', gap: 9, maxWidth: 640 }}>{parts.map(([l, n]) => <div key={l}><div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14 }}><span>{l}</span><b>{n}</b></div><div className="bar"><i style={{ width: Math.max(2, n / tot * 100) + '%' }} /></div></div>)}</div></>;
}
