import Link from 'next/link';
import type { Metadata } from 'next';
import { ctx } from '@/server/ctx';
import { quote } from '@/server/orders';
import { Empty, PageTitle, Visual } from '@/components/ui';
import { CartQty } from '@/components/client';
import { Summary, Steps } from './summary';
export const metadata: Metadata = { title: 'Mon panier', robots: { index: false } };
export default async function Panier() {
  const { tree, m } = await ctx(), q = await quote('', '');
  if (!q.L.length) return <div className="pg"><PageTitle t="Mon panier" /><Empty icon="i-cart" title="Votre panier est vide" text="Parcourez les rayons et ajoutez vos produits préférés."><Link className="btn pri" href="/rayons">Explorer les rayons</Link></Empty></div>;
  return <div className="pg"><PageTitle t="Mon panier" /><Steps n={1} /><div className="cart-l"><div className="cl">
    {q.L.map((l, i) => <div className="ci-row" key={i}><Link href={`/produit/${l.product.slug}`}><Visual p={l.product} icon={tree.icon(l.product.categoryId)} /></Link><div><h3>{l.product.name}</h3><small>{Object.entries(l.s).map(([k, v]) => `${k} : ${v}`).join(' · ') || l.product.brand}</small><small>{m(l.unit)} l&apos;unité</small></div>
      <div className="ci-r"><b>{m(l.unit * l.q)}</b><CartQty i={i} q={l.q} /></div></div>)}</div>
    <Summary q={q} m={m} zone={q.zones[0]}><Link className="btn pri full" href="/commande">Passer la commande</Link></Summary></div></div>;
}
