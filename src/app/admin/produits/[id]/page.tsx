import { notFound } from 'next/navigation';
import { eq } from 'drizzle-orm';
import { db, schema } from '@/db';
import { Notice, PageTitle } from '@/components/ui';
import { Submit, ConfirmButton } from '@/components/client';
import { getTree } from '@/server/catalog';
import { productAction } from '../../../actions';
import { productRef, ZONES } from '@/lib/shared';
import { getPlan } from '@/server/settings';
import { guard } from '../../guard';
export default async function Edit({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ e?: string; fournisseur?: string }> }) {
  await guard('products.edit'); const id = (await params).id, tree = await getTree(), sp = await searchParams, plan = await getPlan();
  const shops = await db.select({ id: schema.suppliers.userId, shop: schema.suppliers.shop }).from(schema.suppliers).where(eq(schema.suppliers.status, 'valide'));
  const [p] = id === 'nouveau' ? [null] : await db.select().from(schema.products).where(eq(schema.products.id, Number(id)));
  if (id !== 'nouveau' && !p) notFound();
  const v = p || { id: 0, supplierId: sp.fournisseur || null, commissionPct: 10, name: '', brand: '', model: '', categoryId: '', priceXaf: 0, oldPriceXaf: null, costXaf: 0, costEstimated: true, pointsCents: 0, stock: 0, warrantyMonths: 12, description: '', specs: [], variants: [], images: [], variantImages: {} as Record<string, string[]>, zones: [] as string[], active: true };
  return <><PageTitle t={p ? 'Modifier le produit' : 'Nouveau produit'} /><Notice sp={sp} />
    <form className="form cl" action={productAction} style={{ padding: 18, maxWidth: 820 }}><input type="hidden" name="id" value={v.id || ''} /><input type="hidden" name="op" value="save" />
      <h2>{p ? p.name : 'Nouveau produit'}</h2>
      {p ? <small className="mut">Identifiant : <b>{productRef(p.id)}</b></small> : null}
      <div className="g2"><label>Vendu par<select name="supplier" defaultValue={v.supplierId || ''}><option value="">Dolvebi (stock propre)</option>{shops.map(s => <option key={s.id} value={s.id}>{s.shop}</option>)}</select></label><label>Commission Dolvebi (produit fournisseur, %)<input name="commission" type="number" min={0} max={90} defaultValue={v.commissionPct} /></label></div>
      <label>Nom commercial<input name="name" required defaultValue={v.name} /></label>
      <div className="g2"><label>Marque<input name="brand" required defaultValue={v.brand} /></label><label>Modèle / référence<input name="model" defaultValue={v.model} /></label></div>
      <label>Catégorie (niveau le plus précis)<select name="category" required defaultValue={v.categoryId}><option value="">Choisir…</option>{tree.cats.filter(c => !c.hidden).map(c => <option key={c.id} value={c.id}>{'  '.repeat(c.level - 1)}{c.level > 1 ? '└ ' : ''}{c.name}</option>)}</select></label>
      <div className="g2"><label>Coût d&apos;approvisionnement (FCFA)<input name="cost" type="number" defaultValue={v.costXaf} /></label><label>Prix de vente (FCFA)<input name="price" type="number" required defaultValue={v.priceXaf} /></label></div>
      <label className="fl"><input type="checkbox" name="estimated" defaultChecked={v.costEstimated} />Coût estimé (non confirmé par facture fournisseur)</label>
      <div className="g2"><label>Points du vendeur (PT)<input name="points" inputMode="decimal" defaultValue={v.id ? (v.pointsCents / 100).toFixed(2) : ''} placeholder="Automatique" /><small className="mut">Vide : {plan.distPct} % du prix de vente.</small></label><label>Ancien prix (promotion)<input name="old" type="number" defaultValue={v.oldPriceXaf || ''} /></label></div>
      <div className="g2"><label>Stock<input name="stock" type="number" defaultValue={v.stock} /></label><label>Garantie (mois)<input name="warranty" type="number" defaultValue={v.warrantyMonths} /></label></div>
      <label>Description commerciale (aucune limite de longueur)<textarea name="description" rows={10} defaultValue={v.description} /></label>
      <label>Caractéristiques (une par ligne : Clé : valeur)<textarea name="specs" rows={6} defaultValue={v.specs.map(s => s[0] + ' : ' + s[1]).join('\n')} /></label>
      <label>Variantes (une par ligne. Exemple : Couleur : Noir | Bleu [épuisé] — Stockage : 256 Go | 512 Go (+95000))<textarea name="variants" rows={3} defaultValue={v.variants.map(g => g.k + ' : ' + g.o.map(o => o[0] + (o[1] ? ` (${o[1] > 0 ? '+' : ''}${o[1]})` : '') + (o.length > 2 && o[2] === 0 ? ' [épuisé]' : '')).join(' | ')).join('\n')} /><small className="mut">Les groupes « Couleur » s&apos;affichent en pastilles ; les autres en cartes empilées.</small></label>
      <label>Photos par couleur (une ligne par couleur : Noir : adresse1, adresse2)<textarea name="vimg" rows={3} defaultValue={Object.entries(v.variantImages || {}).map(([k, l]) => k + ' : ' + l.join(', ')).join('\n')} /></label>
      <fieldset className="mode-pick"><legend>Zones de vente</legend><div className="chips">{Object.entries(ZONES).map(([k, l]) => <label key={k} className="chk"><input type="checkbox" name="zones" value={k} defaultChecked={!v.zones?.length || v.zones.includes(k)} /> {l}</label>)}</div><small className="mut">Le produit n&apos;est visible que des visiteurs de ces zones.</small></fieldset>
      {v.images.length ? <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{v.images.map(im => <img key={im} src={im} alt="" width={84} height={84} style={{ borderRadius: 10, objectFit: 'cover', background: '#f3f4f1' }} />)}</div> : null}
      <label>Ajouter des photos depuis l&apos;appareil (JPEG, PNG ou WebP, 8 au total)<input type="file" name="photos" accept="image/jpeg,image/png,image/webp" multiple /></label>
      <label>Photos (une adresse par ligne). Collez aussi le lien https d&apos;une photo trouvée en ligne : elle est copiée automatiquement sur Dolvebi. Effacez une ligne pour retirer la photo.<textarea name="images" rows={3} defaultValue={v.images.join('\n')} /></label>
      <label className="fl"><input type="checkbox" name="active" defaultChecked={v.active} />Visible dans les rayons</label>
      <Submit>Enregistrer</Submit></form>
    {p ? <form action={productAction} style={{ marginTop: 12 }}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="op" value="delete" /><ConfirmButton message="Supprimer ce produit ? S’il figure dans des commandes, il sera seulement retiré des rayons.">Supprimer le produit</ConfirmButton></form> : null}</>;
}
