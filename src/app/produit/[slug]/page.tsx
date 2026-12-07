import { productDeleteAction } from '../../actions';
import { can } from '@/server/auth';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cookies } from 'next/headers';
import { eq } from 'drizzle-orm';
import { db, schema } from '@/db';
import type { Metadata } from 'next';
import { ctx } from '@/server/ctx';
import { productBySlug, productsIn } from '@/server/catalog';
import { Icon, PageTitle, Rail, Stock, Visual, off, distributor, myLink } from '@/components/ui';
import { BuyBox, Copy, Share, Gallery, ConfirmButton } from '@/components/client';
import { PT, productRef, ECHELON_PCT, echelonPrice, isEchelonnable } from '@/lib/shared';
import { baseUrl } from '@/server/util';

type P = { params: Promise<{ slug: string }>; searchParams: Promise<{ onglet?: string; img?: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const p = await productBySlug((await params).slug); if (!p) return {};
  return { title: p.name, description: p.description.slice(0, 155), openGraph: { title: p.name, description: p.description.slice(0, 155), images: p.images[0] ? [p.images[0]] : ['/img/badge.png'] }, alternates: { canonical: `/produit/${p.slug}` } };
}
const garantie = (w: number) => w ? (w >= 12 ? (w / 12) + ' an' + (w >= 24 ? 's' : '') : w + ' mois') : '';

export default async function Produit({ params, searchParams }: P) {
  const { slug } = await params, sp = await searchParams;
  const p = await productBySlug(slug); if (!p) notFound();
  const { tree, site, user, m, rate, sym, dec, zone } = await ctx();
  if (tree.hidden(p.categoryId) || (p.zones.length && !p.zones.includes(zone))) notFound();
  const aff = !user && !!(await cookies()).get('dv_aff')?.value;
  const tab = sp.onglet === 'spec' || sp.onglet === 'liv' ? sp.onglet : 'pres', img = Math.min(Number(sp.img) || 0, Math.max(0, p.images.length - 1));
  const path = tree.path(p.categoryId), o = off(p);
  const parent = path.length > 1 ? path[path.length - 2].id : p.categoryId;
  const similar = aff ? [] : (await productsIn(parent)).filter(x => x.id !== p.id).slice(0, 8);
  const d = await distributor(), ref = productRef(p.id);
  const firstColor = p.variants.find(v => /^(couleur|coloris)/i.test(v.k))?.o.find(o => !(o.length > 2 && o[2] === 0))?.[0], gal = (firstColor && p.variantImages[firstColor]?.length) ? p.variantImages[firstColor] : p.images;
  const waNum = site.orderWa.replace(/\D/g, ''), waOrder = waNum.length >= 8 ? `https://wa.me/${waNum}?text=${encodeURIComponent(`Bonjour Dolvebi, je souhaite commander :\n${p.name}\nIdentifiant : ${ref}\nPrix : ${m(p.priceXaf)}`)}` : '';
  const supplier = p.supplierId ? (await db.select({ shop: schema.suppliers.shop }).from(schema.suppliers).where(eq(schema.suppliers.userId, p.supplierId)))[0]?.shop : null;
  const jsonLd = { '@context': 'https://schema.org', '@type': 'Product', name: p.name, brand: { '@type': 'Brand', name: p.brand }, sku: p.model, description: p.description, image: p.images, offers: { '@type': 'Offer', priceCurrency: 'XAF', price: p.priceXaf, availability: p.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/PreOrder' } };
  return <div className="pg"><PageTitle t={p.brand} />
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
    {can(user, 'products.edit') ? <div className="adm-quick" data-noi18n><span><Icon id="i-gear" />Gestion du produit</span><Link className="btn sm pri" href={`/admin/produits/${p.id}`}>Modifier (prix, description, photos, stock…)</Link><Link className="btn sm" href="/admin/produits/nouveau">Ajouter un produit</Link>
      <form action={productDeleteAction}><input type="hidden" name="id" value={p.id} /><ConfirmButton className="btn sm danger" message={`Supprimer définitivement « ${p.name} » ? Les commandes déjà passées restent intactes.`}>Supprimer</ConfirmButton></form></div> : null}
    <nav className="lvl-path" aria-label="Niveaux">{path.map((x, i) => <span key={x.id} style={{ display: 'contents' }}>{i ? <Icon id="i-chev" /> : null}<Link href={`/rayons/${x.id}`}>{x.name}</Link></span>)}</nav>
    <div className="pp"><div className="gal"><Gallery images={gal} alt={p.name} fallback={<Visual p={p} icon={tree.icon(p.categoryId)} i={img} />} /></div>
      <div className="pi"><span className="brand">{p.brand}</span><h1>{p.name}</h1><span className="pid">Identifiant <b>{ref}</b><Copy text={ref} /></span><span className="ref">Réf. fabricant {p.model}{p.warrantyMonths ? ' · Garantie ' + garantie(p.warrantyMonths) : ''}</span>
        <span className="sold-by"><Icon id="i-store" />{supplier ? `Vendu par ${supplier} · paiement et quittance Dolvebi` : 'Vendu et expédié par Dolvebi'}</span>
        {o ? <div><span className="pr-old" style={{ marginLeft: 0 }}>{m(p.oldPriceXaf!)}</span>{d ? <span className="pts-chip">{PT(p.pointsCents)}</span> : null}</div> : d ? <div><span className="pts-chip" style={{ marginLeft: 0 }}>{PT(p.pointsCents)} par vente</span></div> : null}
        {o ? <span className="promo-tag" style={{ marginTop: 6 }}><Icon id="i-tag" />Promotion -{o} % sur le prix habituel</span> : null}
        <BuyBox id={p.id} base={p.priceXaf} variants={p.variants} vimg={p.variantImages} rate={rate} sym={sym} dec={dec} />
        {isEchelonnable(p) ? <Link href={`/echelonnement/${p.slug}`} className="echelon-card"><Icon id="i-split" /><span><b>Paiement échelonné possible</b><small>{m(echelonPrice(p.priceXaf))} au total (+{ECHELON_PCT} %), sur demande validée par Dolvebi. Un conseiller vous contacte.</small></span><Icon id="i-chev" /></Link> : null}
        <Stock p={p} />
        <div style={{ display: 'grid', gap: 10, marginTop: 12 }}>
          {waOrder ? <a className="btn full wa-btn" target="_blank" rel="noopener noreferrer" href={waOrder}><Icon id="i-chat" />Commander via WhatsApp</a> : null}
                    {d ? <div className="mylink"><b><Icon id="i-coin" />Votre lien pour ce produit</b><small>Chaque vente passée par ce lien vous rapporte {PT(p.pointsCents)}, validés à la livraison.</small>
            <div className="code-box"><span>{myLink(d.code, p.slug)}</span><Copy text={myLink(d.code, p.slug)} /></div>
            <div className="chips"><a className="chip" target="_blank" rel="noopener noreferrer" href={`https://wa.me/?text=${encodeURIComponent(p.name + ' — ' + m(p.priceXaf) + ' sur Dolvebi : ' + myLink(d.code, p.slug))}`}>WhatsApp</a><a className="chip" target="_blank" rel="noopener noreferrer" href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(myLink(d.code, p.slug))}`}>Facebook</a><a className="chip" target="_blank" rel="noopener noreferrer" href={`https://x.com/intent/post?text=${encodeURIComponent(p.name + ' : ' + myLink(d.code, p.slug))}`}>X</a></div></div> : null}
          <div className="p-assure"><div><Icon id="i-truck" /><span><b>Livraison</b><small>{Object.entries(site.fees).map(([z, f]) => `${z} : ${m(f)}${site.delays?.[z] ? ' · ' + site.delays[z] : ''}`).join(' — ')}</small></span></div>
            <div><Icon id="i-check" /><span><b>{p.warrantyMonths ? 'Garantie ' + garantie(p.warrantyMonths) : 'Échange sous 7 jours'}</b><small>Produit neuf, quittance par e-mail, service après-vente Dolvebi. <Link href="/legal/remboursement">Politique de retour</Link></small></span></div>
            <div><Icon id="i-split" /><span><b>Paiement sécurisé</b><small>Carte, mobile money ou virement via nos partenaires. Aucun paiement en espèces.</small></span></div></div>
          <Share url={d ? myLink(d.code, p.slug) : `${baseUrl()}/produit/${p.slug}`} title={`${p.name} · ${ref}`} /></div></div></div>
    <div className="seg" role="tablist">{[['pres', 'Présentation'], ['spec', 'Caractéristiques'], ['liv', 'Livraison et paiement']].map(([k, l]) => <Link key={k} role="tab" href={`?onglet=${k}${img ? '&img=' + img : ''}`} scroll={false} className={'seg-b' + (tab === k ? ' on' : '')}>{l}</Link>)}</div>
    {tab === 'pres' ? <p className="desc">{p.description}</p> : null}
    {tab === 'spec' ? <table className="specs"><tbody><tr><th>Marque</th><td>{p.brand}</td></tr><tr><th>Modèle / référence</th><td>{p.model}</td></tr>{p.specs.map(([k, v]) => <tr key={k}><th>{k}</th><td>{v}</td></tr>)}{p.variants.map(v => <tr key={v.k}><th>{v.k} disponibles</th><td>{v.o.filter(x => !(x.length > 2 && x[2] === 0)).map(x => x[0]).join(', ')}</td></tr>)}<tr><th>Rayon</th><td>{path.map(x => x.name).join(' › ')}</td></tr></tbody></table> : null}
    {tab === 'liv' ? <div className="perks"><div><Icon id="i-truck" /><span><b>Livraison</b> {Object.entries(site.fees).map(([z, f]) => `${z} ${m(f)}`).join(', ')}. </span></div>
      <div><Icon id="i-check" /><span><b>{p.warrantyMonths ? 'Garantie ' + garantie(p.warrantyMonths) : 'Échange sous 7 jours'}</b> — produit neuf, quittance envoyée par e-mail, service après-vente Dolvebi.</span></div>
      <div><Icon id="i-split" /><span><b>Paiement en ligne sécurisé</b> : carte bancaire, mobile money ou virement via Flutterwave, Stripe ou CinetPay. Aucun paiement en espèces.</span></div>
      {d ? <div><Icon id="i-coin" /><span><b>Programme distributeur :</b> ce produit vous rapporte {PT(p.pointsCents)} par vente.</span></div> : null}</div> : null}
    <Rail title="Dans le même rayon" href={`/rayons/${parent}?vue=produits`} list={similar} iconOf={tree.icon} m={m} />
  </div>;
}
