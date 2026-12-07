import Link from 'next/link';
import { desc } from 'drizzle-orm';
import { db, schema } from '@/db';
import { ctx } from '@/server/ctx';
import { activeProducts } from '@/server/catalog';
import { Icon, Rail, Visual, off } from '@/components/ui';
import { AddToCart } from '@/components/client';
import { fmt, fmt2, RATE_XAF } from '@/lib/shared';
import { LEGAL } from '@/lib/legal';

export default async function Landing() {
  const { tree, site, plan, user, m } = await ctx();
  const ps = await activeProducts();
  const testis = await db.select().from(schema.testimonials).orderBy(desc(schema.testimonials.id)).limit(6);
  const root = (c: string) => tree.path(c)[0]?.id || '';
  const tops = tree.children(null).map(r => { const ids = new Set(tree.descendants(r.id)), l = ps.filter(p => ids.has(p.categoryId)); return { r, n: l.length, min: l.length ? Math.min(...l.map(p => p.priceXaf)) : 0 }; }).filter(x => x.n).sort((a, b) => b.n - a.n);
  const seen = new Set<string>(), fresh = [...ps].filter(p => p.priceXaf >= 40000 && p.stock > 0).sort((a, b) => b.id - a.id).filter(p => { const r = root(p.categoryId); if (seen.has(r)) return false; seen.add(r); return true; }).slice(0, 10);
  const feat = [...ps].filter(p => p.stock > 0).sort((a, b) => (b.images.length ? 1 : 0) - (a.images.length ? 1 : 0) || b.priceXaf - a.priceXaf).slice(0, 2);
  const deals = ps.filter(p => off(p)).sort((a, b) => off(b) - off(a)).slice(0, 10);
  const acc = ps.filter(p => p.priceXaf < 30000 && p.stock > 0).sort((a, b) => b.pointsCents - a.pointsCents).slice(0, 10);
  const waNum = (site.orderWa || site.availTel || '').replace(/\D/g, '');
  const faq: [string, string][] = [
    ['Faut-il un compte pour acheter ?', "Non. Tout visiteur peut commander dans les rayons. Un client qui arrive par le lien d'un distributeur accède directement au produit et commande en renseignant simplement ses coordonnées."],
    ['Dans quelle devise sont affichés les prix ?', 'Dans celle de votre zone (FCFA, euro ou dollar), détectée automatiquement. Seuls les produits disponibles dans votre zone sont présentés.'],
    ["Qu'est-ce qu'un POINT ?", `L'unité de récompense des distributeurs : 1 POINT = 1 dollar = ${RATE_XAF} FCFA, une équivalence fixe. Chaque fiche produit affiche les points qu'elle rapporte.`],
    ['Quand les points sont-ils disponibles ?', 'Ils sont en attente au paiement de la commande, validés à la livraison, puis convertis chaque semaine sur votre solde disponible, dans votre devise.'],
    ['Comment retirer mes gains ?', 'Depuis votre espace, vers un compte bancaire, PayPal ou un portefeuille mobile, via nos partenaires de paiement internationaux.'],
    ['Peut-on payer en espèces ?', "Non. Pour votre sécurité, aucun paiement n'est remis en espèces à qui que ce soit. Tous les règlements passent par nos partenaires de paiement, et une quittance vous est envoyée par e-mail."],
  ];
  return <div className="lp">
    {/* Onglets de catégories à icônes, défilants */}
    <nav className="cat-tabs" aria-label="Catégories"><Link href="/" className="on"><Icon id="i-home" />Populaires</Link><Link href="/promotions"><Icon id="i-tag" />Promos</Link>
      {tops.slice(0, 12).map(x => <Link key={x.r.id} href={`/rayons/${x.r.id}`}><Icon id={'c-' + x.r.icon} />{x.r.name.split(/ et | & |,/)[0]}</Link>)}<Link href="/rayons"><Icon id="i-grid" />Tout</Link></nav>
    <section className="promo-hero"><div><small>Dolvebi</small><h1>Achetez. Recommandez. <em>Gagnez sur chaque vente.</em></h1>
      <div className="lp-cta"><Link className="btn pri sm" href="/rayons">Voir les rayons</Link>{user ? null : <Link className="btn ghost sm" href="/inscription">Créer mon compte</Link>}</div></div></section>
    <Rail title="Les nouveautés" href="/recherche" list={fresh} iconOf={tree.icon} m={m} icon="i-play" />
    {tops.slice(0, 6).map(x => { const ids = new Set(tree.descendants(x.r.id)), l = ps.filter(p => ids.has(p.categoryId) && p.stock > 0).sort((a, b) => b.id - a.id).slice(0, 10); return l.length >= 3 ? <Rail key={x.r.id} title={x.r.name} href={`/rayons/${x.r.id}`} list={l} iconOf={tree.icon} m={m} icon={'c-' + x.r.icon} /> : null; })}
    {feat.length ? <section className="sec"><div className="sec-h"><h2>Mises en avant.</h2></div><div className="feat2">{feat.map((p, k) => <article key={p.id} className={'feat' + (k ? '' : ' dk')}><div className="ft-t"><small>{p.brand}</small><h3>{p.name}</h3><p>À partir de {m(p.priceXaf)}</p>
      <div className="ft-b"><AddToCart id={p.id} /><Link className="btn ghost" href={`/produit/${p.slug}`}>En savoir plus</Link></div></div><Link className="ft-v" href={`/produit/${p.slug}`}><Visual p={p} icon={tree.icon(p.categoryId)} /></Link></article>)}</div></section> : null}
    {deals.length ? <h2 className="big-h">Le meilleur en promotions</h2> : null}
    <Rail title="Promotions" href="/promotions" list={deals} iconOf={tree.icon} m={m} icon="i-tag" />
    <section className="sec"><div className="sec-h"><h2>Dolvebi. <span>Nos services et plus encore.</span></h2></div><div className="svc">
      <Link className="sv" href="/suivi"><span><Icon id="i-truck" /></span><b>Livraison suivie</b><small>Chaque étape de votre colis, en temps réel.</small></Link>
      <Link className="sv" href="/legal/cgv"><span><Icon id="i-split" /></span><b>Paiement sécurisé</b><small>Une seule fois, en ligne, avec quittance par e-mail.</small></Link>
      <Link className="sv" href="/legal/remboursement"><span><Icon id="i-check" /></span><b>Garantie et service après-vente</b><small>Produits neufs, quittance par e-mail.</small></Link>
      {waNum.length >= 8 ? <a className="sv" target="_blank" rel="noopener" href={`https://wa.me/${waNum}`}><span><Icon id="i-chat" /></span><b>Conseil sur WhatsApp</b><small>Une question avant d&apos;acheter ? Écrivez-nous.</small></a> : null}
      <Link className="sv" href="/vendre"><span><Icon id="i-store" /></span><b>Devenir fournisseur</b><small>Nous vendons, vous livrez le stock.</small></Link></div></section>
    <h2 className="big-h">Le meilleur en accessoires</h2>
    <Rail title="Petits prix" href="/recherche" list={acc} iconOf={tree.icon} m={m} icon="i-cart" />
    <section className="sec"><div className="sec-h"><h2>Pourquoi acheter chez Dolvebi.</h2></div><div className="why">
      <div><b><Icon id="i-split" />Paiement sécurisé</b><small>Carte, mobile money ou virement via nos partenaires. Jamais d&apos;espèces.</small></div>
      <div><b><Icon id="i-coin" />Prix dans votre devise</b><small>FCFA, euro ou dollar, détectés automatiquement.</small></div>
      <div><b><Icon id="i-truck" />Expédition rapide</b><small>Sous 24 à 72 h pour les produits en stock.</small></div>
      <div><b><Icon id="i-mail" />Quittance par e-mail</b><small>Pour chaque commande, sans exception.</small></div></div></section>
    <section className="sec"><div className="sec-h"><h2>Gagnez avec Dolvebi. <span>Vendez, parrainez, développez.</span></h2><Link href={user ? '/espace/partenaire' : '/inscription'}>En savoir plus</Link></div><div className="earn3">
      <Link className="earn" href={user ? '/espace/partenaire' : '/inscription'}><small>Distributeur</small><b>Gratuit</b><p>Un lien affilié sur chaque produit et des points fixes sur chacune de vos ventes.</p><span>Commencer <Icon id="i-chev" /></span></Link>
      <Link className="earn" href={user ? '/espace/partenaire' : '/inscription'}><small>Distributeur Pro certifié</small><b>{fmt(plan.partnerFee)} FCFA</b><p>{plan.gens.map(fmt2).join(' · ')} % sur les ventes de vos {plan.gens.length} générations de filleuls.</p><span>Découvrir <Icon id="i-chev" /></span></Link>
      <Link className="earn dk" href="/legal/commissions"><small>Chaque semaine</small><b>Convertis</b><p>Vos points de la semaine rejoignent votre solde disponible, dans votre devise.</p><span>Comment ça marche <Icon id="i-chev" /></span></Link></div></section>
    {testis.length ? <section className="sec"><div className="sec-h"><h2>Ils nous font confiance.</h2></div><div className="testis">{testis.map(t => <figure key={t.id} className="testi" style={{ margin: 0 }}><p>« {t.body} »</p><small>{t.author}</small></figure>)}</div></section> : null}
    <section className="sec faq"><div className="sec-h"><h2>Questions fréquentes. <span>Tout ce qu&apos;il faut savoir.</span></h2></div>{faq.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</section>
    <footer className="lp-foot"><div><img src="/img/badge.webp" alt="Dolvebi" /><p style={{ fontSize: 14 }}>La boutique qui vient vers vous. Marketplace, affiliation et parrainage.</p>
      <div className="lang-sw set-lang" data-noi18n aria-label="Langue"><button data-lang="fr">FR</button><button data-lang="en">EN</button><button data-lang="es">ES</button></div></div>
      <div><h4>Rayons</h4><Link href="/rayons">Tous les rayons</Link><Link href="/recherche">Recherche</Link><Link href="/panier">Panier</Link><Link href="/suivi">Suivre une commande</Link></div>
      <div><h4>Distributeurs</h4><Link href="/inscription">Créer mon compte</Link><Link href="/espace/partenaire">Devenir distributeur</Link><Link href="/espace">Mon espace</Link><Link href="/vendre">Fournisseur</Link><Link href="/legal/affiliation">Affiliation</Link><Link href="/legal/commissions">Commissions</Link><Link href="/legal/retrait">Retraits</Link></div>
      <div><h4>Informations</h4>{LEGAL.filter((_, i) => ![6, 7, 8].includes(i)).map(([k, t]) => <Link key={k} href={`/legal/${k}`}>{t}</Link>)}<Link href="/aide">Aide</Link><Link href="/a-propos">À propos</Link></div></footer>
  </div>;
}
