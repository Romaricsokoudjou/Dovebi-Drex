import Link from 'next/link';
import { asc, eq, and, sql } from 'drizzle-orm';
import { db, schema } from '@/db';
import { Notice, PageTitle, Empty } from '@/components/ui';
import { getSite } from '@/server/settings';
import { fcfa } from '@/lib/shared';
import { stockAction } from '../../actions';
import { guard } from '../guard';
/* Stock et ruptures : les quantités se corrigent ici sans ouvrir chaque fiche */
export default async function Stock({ searchParams }: { searchParams: Promise<{ f?: string; ok?: string; e?: string }> }) {
  await guard('products.stock'); const sp = await searchParams, site = await getSite(), low = site.lowStock || 5, f = sp.f === 'tout' ? 'tout' : sp.f === 'bas' ? 'bas' : 'rupture';
  const w = f === 'rupture' ? sql`${schema.products.stock} <= 0` : f === 'bas' ? sql`${schema.products.stock} > 0 and ${schema.products.stock} <= ${low}` : undefined;
  const rows = await db.select().from(schema.products).where(and(eq(schema.products.active, true), w)).orderBy(asc(schema.products.stock), asc(schema.products.name)).limit(300);
  const [c] = await db.select({ r: sql<number>`count(*) filter (where ${schema.products.stock} <= 0)::int`, b: sql<number>`count(*) filter (where ${schema.products.stock} > 0 and ${schema.products.stock} <= ${low})::int` }).from(schema.products).where(eq(schema.products.active, true));
  return <><PageTitle t="Stock et ruptures" /><Notice sp={sp} />
    <div className="chips hist-c" style={{ marginBottom: 12 }}><Link className={'chip' + (f === 'rupture' ? ' on' : '')} href="?f=rupture">En rupture · {c.r}</Link><Link className={'chip' + (f === 'bas' ? ' on' : '')} href="?f=bas">Stock bas (≤ {low}) · {c.b}</Link><Link className={'chip' + (f === 'tout' ? ' on' : '')} href="?f=tout">Tous</Link></div>
    {rows.length ? <div className="tbl-w"><table className="tbl"><thead><tr><th>Produit</th><th className="n">Prix</th><th className="n">Stock</th><th>Mettre à jour</th></tr></thead><tbody>
      {rows.map(p => <tr key={p.id}><td><Link href={`/admin/produits/${p.id}`}><b>{p.name}</b></Link><br /><small className="mut">{p.brand} · {p.model}</small></td><td className="n">{fcfa(p.priceXaf)}</td><td className="n"><span className={'pill-st ' + (p.stock <= 0 ? 'ko' : p.stock <= low ? 'wait' : 'ok')}>{p.stock <= 0 ? 'Rupture' : p.stock}</span></td>
        <td><form action={stockAction} style={{ display: 'flex', gap: 6 }}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="ret" value={`/admin/stock?f=${f}`} /><input className="inp mini" name="stock" type="number" min={0} defaultValue={p.stock} style={{ width: 90 }} /><button className="btn sm">OK</button></form></td></tr>)}</tbody></table></div>
      : <Empty icon="i-box" title={f === 'rupture' ? 'Aucun produit en rupture' : 'Aucun produit'} text="Tout est en ordre." />}</>;
}
