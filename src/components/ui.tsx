import Link from 'next/link';
import { cookies } from 'next/headers';
import type { ReactNode } from 'react';
import { money, productRef, PT, isZone, type Currency } from '@/lib/shared';
import { currentUser, can } from '@/server/auth';
import { readAffiliate } from '@/server/orders';
import { baseUrl } from '@/server/util';
import type { Product } from '@/server/catalog';
import { AddToCart, Copy } from './client';
import { getSite } from '@/server/settings';

export const Icon = ({ id, className }: { id: string; className?: string }) => <svg className={className}><use href={`#${id}`} /></svg>;

export async function getCur(): Promise<Currency> {
  // Zone monétaire : celle du compte si connecté, sinon celle détectée automatiquement sur l'appareil (fuseau, langue).
  const u = await currentUser(); if (u && isZone(u.currency)) return u.currency;
  const c = (await cookies()).get('dv_zone')?.value || ''; return isZone(c) ? c : 'XAF';
}
export type Fmt = (xaf: number) => string;
export async function moneyFmt(rates: Record<string, number>): Promise<Fmt> { const cur = await getCur(); return (x: number) => money(x, cur, rates); }

export const off = (p: Product) => p.oldPriceXaf && p.oldPriceXaf > p.priceXaf ? Math.round((1 - p.priceXaf / p.oldPriceXaf) * 100) : 0;
export function Stock({ p }: { p: Product }) {
  if (p.stock <= 0) return <span className="stock out">Rupture — sur commande</span>;
  if (p.stock <= 5 && p.stock > 0) return <span className="stock low">Plus que {p.stock} en stock</span>;
  return <span className="stock">En stock · expédition rapide</span>;
}
export function Visual({ p, icon, i = 0 }: { p: Product; icon: string; i?: number }) {
  const img = p.images?.[i];
  // eslint-disable-next-line @next/next/no-img-element
  if (img) return <div className="vis"><img src={img} alt={p.name} loading="lazy" /></div>;
  return <div className="vis"><Icon id={'c-' + icon} /><span className="vb">{p.brand}</span></div>;
}
/* Distributeur en mode business, hors parcours d'un lien affilié */
export async function distributor() { const u = await currentUser(); if (!u || !u.partnerAt) return null; return (await readAffiliate()) ? null : u; }
export const myLink = (code: string, slug: string) => `${baseUrl()}/a/${code}/${slug}`;
export async function ProductCard({ p, icon, m }: { p: Product; icon: string; m: Fmt }) {
  const o = off(p), d = await distributor(), u = await currentUser(), ed = can(u, 'products.edit');
  return <article className="pc">
    {ed ? <Link className="pc-edit" href={`/admin/produits/${p.id}`} title="Modifier ce produit"><Icon id="i-gear" />Modifier</Link> : null}
    {o ? <span className="badge">-{o} %</span> : null}
    <Link href={`/produit/${p.slug}`}><Visual p={p} icon={icon} /></Link>
    <div className="pc-b"><span className="brand">{p.brand}</span><Link href={`/produit/${p.slug}`}><h3>{p.name}</h3></Link>
      <span className="pc-id">{productRef(p.id)}</span>
      <div className="pc-pr"><span className="price">{m(p.priceXaf)}</span>{o ? <span className="pr-old">{m(p.oldPriceXaf!)}</span> : null}{d ? <span className="pts-chip" title="Points générés par vente">{PT(p.pointsCents)}</span> : null}</div>
      {o ? <span className="promo-tag"><Icon id="i-tag" />Promotion -{o} %</span> : null}
      {p.priceXaf >= 100000 ? <span className="split3">ou 3 tranches de {m(Math.ceil(p.priceXaf / 3))}, sur rendez-vous</span> : null}
      <Stock p={p} />
      <div className="pc-add"><AddToCart id={p.id} />{d ? <Copy text={myLink(d.code, p.slug)} label="Copier mon lien" className="btn sm" /> : null}</div></div></article>;
}
export function Rail({ title, href, list, iconOf, m, icon }: { title: string; href?: string; list: Product[]; iconOf: (c: string) => string; m: Fmt; icon?: string }) {
  if (!list.length) return null;
  return <section className="sec">{icon ? <div className="cat-h"><span className="cat-hi"><Icon id={icon} /></span><h3>{title}</h3>{href ? <Link className="pill-all" href={href}>Tout</Link> : null}</div>
    : <div className="sec-h"><h2>{title}</h2>{href ? <Link className="pill-all" href={href}>Tout</Link> : null}</div>}
    <div className="rail-p">{list.map(p => <ProductCard key={p.id} p={p} icon={iconOf(p.categoryId)} m={m} />)}</div></section>;
}
export function Row({ href, icon, title, sub, right }: { href: string; icon: string; title: ReactNode; sub?: ReactNode; right?: ReactNode }) {
  return <Link className="row" href={href}><span className="ri"><Icon id={icon} /></span><span className="rt"><b>{title}</b>{sub ? <small>{sub}</small> : null}</span>{right !== undefined && right !== null ? <span className="rn">{right}</span> : null}<Icon id="i-chev" /></Link>;
}
export function Empty({ icon, title, text, children }: { icon: string; title: string; text?: string; children?: ReactNode }) {
  return <div className="empty"><Icon id={icon} /><h3>{title}</h3>{text ? <p className="mut" style={{ margin: 0 }}>{text}</p> : null}{children}</div>;
}
export function Notice({ sp }: { sp: { ok?: string; e?: string } }) {
  if (sp.e) return <div className="notice warn" style={{ marginBottom: 14 }} role="alert">{sp.e}</div>;
  if (sp.ok) return <div className="notice" style={{ marginBottom: 14 }} role="status">{sp.ok}</div>;
  return null;
}
export function VideoBlock({ src, poster }: { src: string; poster: string }) {
  if (src && /^https:\/\//.test(src)) return <div className="video"><video src={src} poster={poster || undefined} controls playsInline preload="metadata" /></div>;
  return <div className="video" aria-label="Emplacement de la vidéo de présentation"><div className="ph"><span className="play"><Icon id="i-play" /></span></div></div>;
}
export const PageTitle = ({ t }: { t: string }) => <span data-page-title={t} hidden />;
export const dDate = (d?: Date | string | null) => d ? new Date(d).toLocaleDateString('fr-FR') : '';
export const dTime = (d?: Date | string | null) => d ? new Date(d).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) : '';

/* Photo de profil (ou initiales si aucune photo) */
export function Avatar({ src, name, size = 40 }: { src?: string | null; name: string; size?: number }) {
  const ini = name.split(/\s+/).filter(Boolean).slice(0, 2).map(s => s[0]!.toUpperCase()).join('') || '·';
  return src ? <img className="avatar" src={src} alt="" width={size} height={size} style={{ width: size, height: size }} loading="lazy" />
    : <span className="avatar-ph" aria-hidden style={{ width: size, height: size, fontSize: Math.round(size * .38) }}>{ini}</span>;
}
