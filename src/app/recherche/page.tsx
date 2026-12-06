import Link from 'next/link';
import type { Metadata } from 'next';
import { ctx } from '@/server/ctx';
import { activeProducts, searchProducts } from '@/server/catalog';
import { redirect } from 'next/navigation';
import { Empty, PageTitle, Row } from '@/components/ui';
import { parseProductRef } from '@/lib/shared';
import { db, schema } from '@/db';
import { and, eq } from 'drizzle-orm';
const Box = ({ q }: { q: string }) => <form className="ab-search pg-search" action="/aller" role="search" autoComplete="off"><svg className="s-ic"><use href="#i-search" /></svg><input name="q" type="search" defaultValue={q} placeholder="Produit, marque ou identifiant (DV-10001)" aria-label="Rechercher" autoFocus /></form>;
import { Listing, type SP } from '@/components/listing';
export const metadata: Metadata = { title: 'Recherche' };
export default async function Recherche({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams, q = String(sp.q || '').trim().slice(0, 80);
  const { tree, m, cur, rate } = await ctx();
  const pid = parseProductRef(q);
  if (pid) { const [p] = await db.select({ slug: schema.products.slug }).from(schema.products).where(and(eq(schema.products.id, pid), eq(schema.products.active, true))); if (p) redirect(`/produit/${p.slug}`); }
  if (!q) { const all = await activeProducts(), brands = [...new Set(all.map(p => p.brand))].slice(0, 16);
    return <div className="pg"><PageTitle t="Recherche" /><Box q="" /><div className="sec-h"><h2>Marques populaires</h2></div><div className="chips">{brands.map(b => <Link key={b} className="chip" href={`/recherche?q=${encodeURIComponent(b)}`}>{b}</Link>)}</div></div>; }
  const n = q.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const cats = tree.cats.filter(c => !c.hidden && !tree.hidden(c.id) && c.name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').includes(n)).slice(0, 6);
  const list = await searchProducts(q);
  return <div className="pg"><PageTitle t={`« ${q} »`} /><Box q={q} />
    {cats.length ? <div className="list" style={{ marginBottom: 16 }}>{cats.map(c => <Row key={c.id} href={`/rayons/${c.id}`} icon={'c-' + tree.icon(c.id)} title={c.name} sub={tree.path(c.id).slice(0, -1).map(x => x.name).join(' › ') || 'Rayon principal'} />)}</div> : null}
    {list.length ? <Listing list={list} sp={sp} action={`/recherche`} iconOf={tree.icon} m={m} cur={cur} rate={rate} /> : <Empty icon="i-search" title={`Aucun résultat pour « ${q} »`} text="Vérifiez l'orthographe ou explorez les rayons."><Link className="btn" href="/rayons">Voir les rayons</Link></Empty>}</div>;
}
