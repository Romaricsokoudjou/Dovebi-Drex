import type { MetadataRoute } from 'next';
import { activeProducts, getTree } from '@/server/catalog';
import { LEGAL } from '@/lib/legal';
export const dynamic = 'force-dynamic';
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = (process.env.APP_URL || 'http://localhost:3000').replace(/\/$/, '');
  const [tree, ps] = await Promise.all([getTree(), activeProducts()]);
  return [{ url: base + '/', priority: 1 }, { url: base + '/rayons', priority: .9 }, { url: base + '/promotions' }, { url: base + '/inscription' }, { url: base + '/a-propos' }, { url: base + '/aide' },
    ...tree.cats.filter(c => !tree.hidden(c.id)).map(c => ({ url: `${base}/rayons/${c.id}`, priority: c.level === 1 ? .8 : .5 })),
    ...ps.map(p => ({ url: `${base}/produit/${p.slug}`, lastModified: p.updatedAt, priority: .7 })),
    ...LEGAL.map(([k]) => ({ url: `${base}/legal/${k}`, priority: .2 }))];
}
