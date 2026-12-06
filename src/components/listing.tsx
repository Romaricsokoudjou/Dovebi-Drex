import Link from 'next/link';
import type { Product } from '@/server/catalog';
import { CURRENCIES, type Currency } from '@/lib/shared';
import { Empty, Icon, ProductCard, off, type Fmt } from './ui';

export type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || '';
const many = (v: string | string[] | undefined) => (Array.isArray(v) ? v : v ? [v] : []);

export function Listing({ list, sp, action, iconOf, m, cur, rate }: { list: Product[]; sp: SP; action: string; iconOf: (c: string) => string; m: Fmt; cur: Currency; rate: number }) {
  const brands = many(sp.marque), min = Number(one(sp.min)) || 0, max = Number(one(sp.max)) || 0, stock = one(sp.stock) === '1', promo = one(sp.promo) === '1', sort = one(sp.tri) || 'pert';
  const toX = (v: number) => v / rate * 550;
  const keep = action + (one(sp.q) ? `?q=${encodeURIComponent(one(sp.q))}` : one(sp.vue) ? `?vue=${one(sp.vue)}` : '');
  const specs: Record<string, string[]> = {}; for (const [k, v] of Object.entries(sp)) if (k.startsWith('f_')) specs[k.slice(2)] = many(v);
  let r = list.filter(p => (!brands.length || brands.includes(p.brand)) && (!min || p.priceXaf >= toX(min)) && (!max || p.priceXaf <= toX(max)) && (!stock || p.stock > 0) && (!promo || off(p) > 0)
    && Object.entries(specs).every(([k, vals]) => !vals.length || vals.includes(p.specs.find(s => s[0] === k)?.[1] || '')));
  if (sort === 'asc') r = [...r].sort((a, b) => a.priceXaf - b.priceXaf); else if (sort === 'desc') r = [...r].sort((a, b) => b.priceXaf - a.priceXaf);
  else if (sort === 'promo') r = [...r].sort((a, b) => off(b) - off(a)); else if (sort === 'stock') r = [...r].sort((a, b) => b.stock - a.stock);
  const bc: Record<string, number> = {}; list.forEach(p => bc[p.brand] = (bc[p.brand] || 0) + 1);
  const keys: Record<string, Record<string, number>> = {}; list.forEach(p => p.specs.forEach(([k, v]) => { (keys[k] ||= {})[v] = (keys[k][v] || 0) + 1; }));
  const tot = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0);
  const sk = Object.entries(keys).filter(([, v]) => { const n = Object.keys(v).length; return n >= 2 && n <= 10 && tot(v) >= 3; }).sort((a, b) => tot(b[1]) - tot(a[1])).slice(0, 4);
  const panel = <form action={action} className="filters-form">
    <h4>Prix ({CURRENCIES[cur].label})</h4><div className="prange"><input name="min" inputMode="numeric" placeholder="Min" defaultValue={min || ''} /><input name="max" inputMode="numeric" placeholder="Max" defaultValue={max || ''} /></div>
    <h4>Disponibilité</h4><label className="fl"><input type="checkbox" name="stock" value="1" defaultChecked={stock} />En stock uniquement</label><label className="fl"><input type="checkbox" name="promo" value="1" defaultChecked={promo} />En promotion</label>
    <h4>Marques</h4>{Object.entries(bc).sort((a, b) => b[1] - a[1]).map(([b, n]) => <label className="fl" key={b}><input type="checkbox" name="marque" value={b} defaultChecked={brands.includes(b)} />{b}<small>{n}</small></label>)}
    {sk.map(([k, vals]) => <div key={k}><h4>{k}</h4>{Object.entries(vals).sort((a, b) => b[1] - a[1]).map(([v, n]) => <label className="fl" key={v}><input type="checkbox" name={'f_' + k} value={v} defaultChecked={(specs[k] || []).includes(v)} />{v}<small>{n}</small></label>)}</div>)}
    <input type="hidden" name="tri" value={sort} />{['q', 'vue'].map(k => one(sp[k]) ? <input key={k} type="hidden" name={k} value={one(sp[k])} /> : null)}
    <div style={{ marginTop: 16, display: 'flex', gap: 8 }}><Link className="btn sm" href={keep}>Réinitialiser</Link><button className="btn sm pri">Appliquer</button></div></form>;
  const qs = (t: string) => { const u = new URLSearchParams(); for (const [k, v] of Object.entries(sp)) many(v).forEach(x => k !== 'tri' && u.append(k, x)); u.set('tri', t); return `${action}?${u}`; };
  return <div className="layout">
    <aside className="filters only-d-f"><h4>Affiner</h4>{panel}</aside>
    <div id="res"><div className="toolbar"><div><b>{r.length}</b> <span className="mut">produit{r.length > 1 ? 's' : ''}</span></div>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}><details className="fsheet"><summary className="btn sm"><Icon id="i-filter" />Filtres</summary><div className="filters open">{panel}</div></details>
        <div className="chips">{[['pert', 'Pertinence'], ['asc', 'Prix croissant'], ['desc', 'Prix décroissant'], ['promo', 'Remises']].map(([v, l]) => <Link key={v} className="chip" style={sort === v ? { background: 'var(--gd)', color: '#fff' } : undefined} href={qs(v)}>{l}</Link>)}</div></div></div>
      {r.length ? <div className="pgrid">{r.map(p => <ProductCard key={p.id} p={p} icon={iconOf(p.categoryId)} m={m} />)}</div> : <Empty icon="i-search" title="Aucun produit ne correspond" text="Élargissez vos filtres ou explorez les autres rayons."><Link className="btn" href={keep}>Effacer les filtres</Link></Empty>}</div></div>;
}
