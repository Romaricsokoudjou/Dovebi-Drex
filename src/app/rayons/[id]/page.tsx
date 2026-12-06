import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { ctx } from '@/server/ctx';
import { countsByCategory, getTree, productsIn } from '@/server/catalog';
import { Empty, Icon, PageTitle, Rail, Row } from '@/components/ui';
import { Listing, type SP } from '@/components/listing';

type P = { params: Promise<{ id: string }>; searchParams: Promise<SP> };
export async function generateMetadata({ params }: P): Promise<Metadata> { const t = await getTree(), c = t.byId.get((await params).id); return c ? { title: c.name, description: `${c.name} : sélection Dolvebi, prix en ligne, livraison partout dans le monde.` } : {}; }

export default async function Rayon({ params, searchParams }: P) {
  const id = (await params).id, sp = await searchParams;
  const { tree, m, cur, rate, site } = await ctx();
  const c = tree.byId.get(id); if (!c || tree.hidden(id)) notFound();
  const [list, counts] = await Promise.all([productsIn(id), countsByCategory()]);
  const ks = tree.children(id), path = tree.path(id);
  const crumbs = <nav className="lvl-path" aria-label="Niveaux"><Link href="/rayons">Rayons</Link>{path.slice(0, -1).map(x => <span key={x.id} style={{ display: 'contents' }}><Icon id="i-chev" /><Link href={`/rayons/${x.id}`}>{x.name}</Link></span>)}</nav>;
  const showList = !ks.length || sp.vue === 'produits' || Object.keys(sp).some(k => k !== 'vue');
  return <div className="pg"><PageTitle t={c.name} />{crumbs}
    {tree.path(id)[0]?.image ? <div className="ray-cover"><img src={tree.path(id)[0]!.image!} alt="" /></div> : null}
    <div className="page-h"><span className="ci"><Icon id={'c-' + tree.icon(id)} /></span><div><h1>{c.name}</h1><span className="mut">{ks.length ? `${ks.length} sous-rayons · ` : ''}{list.length} produits</span></div></div>
    {ks.length ? (showList ? <div className="subs">{ks.map(k => <Link key={k.id} href={`/rayons/${k.id}`}>{k.name}<small>{counts.get(k.id) || 0}</small></Link>)}</div>
      : <>{list.length ? <Link className="btn pri full" href={`/rayons/${id}?vue=produits`} style={{ marginBottom: 14 }}>Voir les {list.length} produits du rayon</Link> : null}
        <div className="list">{ks.map(k => { const kk = tree.children(k.id); return <Row key={k.id} href={`/rayons/${k.id}`} icon={'c-' + tree.icon(k.id)} title={k.name} sub={kk.length ? kk.slice(0, 4).map(x => x.name).join(', ') + (kk.length > 4 ? '…' : '') : (counts.get(k.id) ? 'Voir les produits' : 'Sur commande')} right={String(counts.get(k.id) || 0)} />; })}</div>
        <Rail title="Sélection du rayon" href={list.length > 8 ? `/rayons/${id}?vue=produits` : undefined} list={list.slice(0, 10)} iconOf={tree.icon} m={m} /></>) : null}
    {showList ? (list.length ? <Listing list={list} sp={sp} action={`/rayons/${id}`} iconOf={tree.icon} m={m} cur={cur} rate={rate} />
      : <Empty icon={'c-' + tree.icon(id)} title="Ce rayon est en cours de réassort" text="Indiquez-nous le produit recherché : nos acheteurs le sourcent pour vous.">{site.wa ? <a className="btn wa" target="_blank" rel="noopener" href={`https://wa.me/${site.wa.replace(/\D/g, '')}?text=${encodeURIComponent('Bonjour Dolvebi, je recherche un produit du rayon « ' + c.name + ' ».')}`}>Nous écrire</a> : <Link className="btn" href="/aide">Nous contacter</Link>}</Empty>) : null}
  </div>;
}
