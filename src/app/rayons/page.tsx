import Link from 'next/link';
import type { Metadata } from 'next';
import { ctx } from '@/server/ctx';
import { activeProducts, countsByCategory } from '@/server/catalog';
import { Icon, PageTitle } from '@/components/ui';

export const metadata: Metadata = { title: 'Rayons', description: '37 rayons et leurs sous-catégories : téléphones, informatique, énergie, électroménager, maison, mode et bien plus.' };
export default async function Rayons() {
  const { tree } = await ctx();
  const [counts, all] = await Promise.all([countsByCategory(), activeProducts()]);
  const roots = tree.children(null);
  return <div className="pg"><PageTitle t="Rayons" />
    <div className="page-h" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}><div><h1>Rayons</h1><span className="mut">{roots.length} rayons · {tree.cats.filter(c => c.level === 2 && !c.hidden).length} sous-catégories · {all.length} produits</span></div><div className="lang-sw only-m set-lang" data-noi18n aria-label="Langue"><button data-lang="fr">FR</button><button data-lang="en">EN</button><button data-lang="es">ES</button></div></div>
    <div className="cgrid">{roots.map(r => <Link key={r.id} className="cg cg-img" href={`/rayons/${r.id}`}>{r.image ? <img src={r.image} alt="" loading="lazy" className="cg-cover" /> : <span className="ci"><Icon id={'c-' + r.icon} /></span>}<span>{r.name}</span><small>{tree.children(r.id).length} sous-catégories · {counts.get(r.id) || 0} produits</small></Link>)}</div>
  </div>;
}
