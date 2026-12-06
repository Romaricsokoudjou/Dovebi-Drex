import { desc, eq } from 'drizzle-orm';
import { db, schema } from '@/db';
import { Empty, Notice, PageTitle, dDate } from '@/components/ui';
import { Copy, Submit } from '@/components/client';
import { activeProducts, getTree } from '@/server/catalog';
import { baseUrl } from '@/server/util';
import { PT } from '@/lib/shared';
import { linkAction, unlinkAction } from '../../actions';
import { me } from '../data';
export default async function Liens({ searchParams }: { searchParams: Promise<{ ok?: string; e?: string; produit?: string }> }) {
  const sp = await searchParams, { u } = await me(), [ps, tree] = await Promise.all([activeProducts(), getTree()]);
  const links = await db.select({ l: schema.links, p: schema.products }).from(schema.links).innerJoin(schema.products, eq(schema.products.id, schema.links.productId)).where(eq(schema.links.userId, u.id)).orderBy(desc(schema.links.id));
  const sales = await db.select({ linkId: schema.orders.linkId }).from(schema.orders).where(eq(schema.orders.affiliateId, u.id));
  const pre = Number(sp.produit) || 0;
  return <><PageTitle t="Liens affiliés" /><Notice sp={sp} />
    <form className="form cl" action={linkAction} style={{ padding: 18 }}><h3>Créer un lien affilié</h3><p className="mut" style={{ margin: 0, fontSize: 14 }}>Votre lien ouvre directement la fiche du produit, sans demander de compte à l&apos;acheteur.</p>
      <label>Produit<select name="product" required defaultValue={pre || ''}><option value="">Choisir un produit…</option>{tree.children(null).map(r => { const ids = new Set(tree.descendants(r.id)), l = ps.filter(p => ids.has(p.categoryId)); return l.length ? <optgroup key={r.id} label={r.name}>{l.map(p => <option key={p.id} value={p.id}>{p.name} — {PT(p.pointsCents)}</option>)}</optgroup> : null; })}</select></label>
      <Submit>Générer mon lien</Submit></form>
    <div className="sec-h" style={{ marginTop: 18 }}><h2>Mes liens ({links.length})</h2></div>
    {links.length ? <div className="list">{links.map(({ l, p }) => { const url = `${baseUrl()}/a/${u.code}/${p.slug}`, msg = `${p.name} sur Dolvebi : ${url}`, n = sales.filter(s => s.linkId === l.id).length;
      return <div className="row" key={l.id} style={{ flexWrap: 'wrap' }}><span className="rt"><b>{p.name}</b><small>Créé le {dDate(l.createdAt)} · {l.clicks} visite(s) · {n} commande(s) · {PT(p.pointsCents)} générés par vente</small></span>
        <div className="code-box" style={{ flexBasis: '100%' }}><span>{url}</span><Copy text={url} /></div>
        <div className="chips"><a className="chip" target="_blank" rel="noopener" href={`https://wa.me/?text=${encodeURIComponent(msg)}`}>WhatsApp</a><a className="chip" target="_blank" rel="noopener" href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`}>Facebook</a><a className="chip" target="_blank" rel="noopener" href={`https://x.com/intent/post?text=${encodeURIComponent(msg)}`}>X</a>
          <form action={unlinkAction}><input type="hidden" name="id" value={l.id} /><button className="chip">Retirer</button></form></div></div>; })}</div>
      : <Empty icon="i-store" title="Aucun lien pour le moment" text="Créez votre premier lien et partagez-le à votre communauté." />}</>;
}
