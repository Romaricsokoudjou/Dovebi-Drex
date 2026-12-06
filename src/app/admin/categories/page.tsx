import { Notice, PageTitle } from '@/components/ui';
import { getTree, countsByCategory, type Cat } from '@/server/catalog';
import { categoryAction } from '../../actions';
import { ConfirmButton } from '@/components/client';
import { guard } from '../guard';
export default async function Cats({ searchParams }: { searchParams: Promise<{ ok?: string; e?: string }> }) {
  await guard('categories'); const tree = await getTree(), counts = await countsByCategory();
  const kids = (id: string | null) => tree.cats.filter(c => (c.parentId || null) === id);
  const node = (c: Cat): React.ReactNode => <details key={c.id}><summary className={c.hidden ? 'hid' : ''}><span className="lv">N{c.level}</span>{c.name} <small className="mut">{counts.get(c.id) || 0}</small>
    <span className="acts"><form action={categoryAction}><input type="hidden" name="id" value={c.id} /><input type="hidden" name="op" value="toggle" /><button>{c.hidden ? 'Afficher' : 'Masquer'}</button></form>{!(counts.get(c.id) || 0) && !kids(c.id).length ? <form action={categoryAction}><input type="hidden" name="id" value={c.id} /><input type="hidden" name="op" value="delete" /><ConfirmButton message="Supprimer définitivement cette catégorie vide ?" className="lnk">Supprimer</ConfirmButton></form> : null}</span></summary>
    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', margin: '4px 0 8px 24px' }}>
      <form action={categoryAction} style={{ display: 'flex', gap: 6 }}><input type="hidden" name="id" value={c.id} /><input type="hidden" name="op" value="rename" /><input className="inp" name="name" defaultValue={c.name} style={{ height: 36, maxWidth: 220 }} /><button className="btn sm">Renommer</button></form>
      {c.level === 1 ? <form action={categoryAction} style={{ display: 'flex', gap: 6, alignItems: 'center' }}>{c.image ? <img src={c.image} alt="" width={54} height={36} style={{ borderRadius: 6, objectFit: 'cover' }} /> : null}<input type="hidden" name="id" value={c.id} /><input type="hidden" name="op" value="image" /><input type="file" name="photo" accept="image/jpeg,image/png,image/webp" required style={{ maxWidth: 210 }} /><button className="btn sm">Changer le visuel</button></form> : null}
      {c.level < 5 ? <form action={categoryAction} style={{ display: 'flex', gap: 6 }}><input type="hidden" name="id" value={c.id} /><input type="hidden" name="op" value="add" /><input className="inp" name="name" placeholder="Nouveau sous-niveau" style={{ height: 36, maxWidth: 220 }} required /><button className="btn sm">Ajouter</button></form> : null}</div>
    {kids(c.id).map(node)}</details>;
  return <><PageTitle t="Catégories" /><Notice sp={await searchParams} /><p className="mut">Arborescence sur 5 niveaux : rayon, sous-catégorie, famille, sous-famille, type.</p>
    <form action={categoryAction} className="adm-bar"><input type="hidden" name="op" value="add-root" /><input className="inp" name="name" placeholder="Nouveau rayon principal" required /><button className="btn sm">Créer le rayon</button></form>
    <div className="ctree">{kids(null).map(node)}</div></>;
}
