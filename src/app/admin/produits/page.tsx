import Link from 'next/link';
import { asc, eq } from 'drizzle-orm';
import { db, schema } from '@/db';
import { Notice, PageTitle } from '@/components/ui';
import { can } from '@/server/auth';
import { getTree, searchProducts } from '@/server/catalog';
import { fcfa, PT, productRef, parseProductRef } from '@/lib/shared';
import { productAction } from '../../actions';
import { ConfirmButton } from '@/components/client';
import { guard } from '../guard';
export default async function Produits({ searchParams }: { searchParams: Promise<{ q?: string; c?: string; ok?: string; e?: string; fournisseur?: string }> }) {
  const me = await guard('products.stock'), sp = await searchParams, tree = await getTree(), full = can(me, 'products.edit');
  let list = sp.q ? await searchProducts(sp.q) : await db.select().from(schema.products).where(eq(schema.products.active, true)).orderBy(asc(schema.products.name));
  const pid = parseProductRef(sp.q || ''); if (pid) list = await db.select().from(schema.products).where(eq(schema.products.id, pid));
  if (sp.fournisseur) list = list.filter(p => sp.fournisseur === 'dolvebi' ? !p.supplierId : p.supplierId === sp.fournisseur);
  const shops = await db.select({ id: schema.suppliers.userId, shop: schema.suppliers.shop }).from(schema.suppliers).where(eq(schema.suppliers.status, 'valide'));
  if (sp.c) { const ids = new Set(tree.descendants(sp.c)); list = list.filter(p => ids.has(p.categoryId)); }
  return <><PageTitle t="Produits" /><Notice sp={sp} /><form className="adm-bar"><input className="inp" name="q" defaultValue={sp.q} placeholder="Nom, marque ou identifiant DV-…" /><select className="inp" name="fournisseur" defaultValue={sp.fournisseur || ''}><option value="">Tous les vendeurs</option><option value="dolvebi">Dolvebi</option>{shops.map(s => <option key={s.id} value={s.id}>{s.shop}</option>)}</select><select className="inp" name="c" defaultValue={sp.c || ''}><option value="">Tous les rayons</option>{tree.children(null).map(r => <option key={r.id} value={r.id}>{r.name}</option>)}</select><button className="btn sm">Filtrer</button>{full ? <Link className="btn pri sm" href="/admin/produits/nouveau">Nouveau produit</Link> : null}<span className="mut">{list.length} produits</span></form>
    <div className="tbl-w"><table className="tbl"><thead><tr><th>Produit</th><th className="n">Coût</th><th className="n">Marge</th><th className="n">Points</th><th>Prix · points · stock</th><th></th></tr></thead><tbody>
      {list.slice(0, 300).map(p => <tr key={p.id}><td><b>{p.name}</b><br /><small className="mut"><b style={{ color: 'var(--gd)' }}>{productRef(p.id)}</b> · {p.brand}{p.supplierId ? ' · ' + (shops.find(s => s.id === p.supplierId)?.shop || 'Fournisseur') : ''} · {tree.path(p.categoryId).slice(1, 3).map(c => c.name).join(' › ')}</small></td>
        <td className="n">{fcfa(p.costXaf)}{p.costEstimated ? <><br /><small className="mut">estimé</small></> : null}</td><td className="n">{p.costXaf ? Math.round((p.priceXaf - p.costXaf) / p.costXaf * 100) + ' %' : '—'}</td><td className="n">{PT(p.pointsCents)}</td>
        <td><form action={productAction} style={{ display: 'flex', gap: 6 }}><input type="hidden" name="op" value="stock" /><input type="hidden" name="id" value={p.id} /><input type="hidden" name="q" value={sp.q || ''} />{full ? <input className="mini" name="price" defaultValue={p.priceXaf} inputMode="numeric" aria-label="Prix" /> : null}{full ? <input className="mini" name="points" defaultValue={(p.pointsCents / 100).toFixed(2)} inputMode="decimal" aria-label="Points (PT)" title="Points par vente" style={{ width: 76 }} /> : null}<input className="mini" style={{ width: 64 }} name="stock" defaultValue={p.stock} inputMode="numeric" aria-label="Stock" /><button className="btn sm">OK</button></form></td>
        <td>{full ? <div style={{ display: 'flex', gap: 6 }}><Link className="btn sm" href={`/admin/produits/${p.id}`}>Modifier</Link><form action={productAction}><input type="hidden" name="op" value="delete" /><input type="hidden" name="id" value={p.id} /><ConfirmButton className="btn sm glass" message={`Supprimer « ${p.name} » ?`}>Supprimer</ConfirmButton></form></div> : null}</td></tr>)}</tbody></table></div></>;
}
