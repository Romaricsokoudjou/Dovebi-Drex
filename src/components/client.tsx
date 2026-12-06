'use client';
import { SWATCH, swatchOf, isColorGroup, variantOrder } from '@/lib/shared';
import { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useFormStatus } from 'react-dom';
import { parseCart, type CartLine } from '@/lib/cart';

const readCookie = (k: string) => document.cookie.split('; ').find(x => x.startsWith(k + '='))?.slice(k.length + 1);
export const getCart = (): CartLine[] => parseCart(readCookie('dv_cart'));
export function setCart(lines: CartLine[]) {
  document.cookie = `dv_cart=${encodeURIComponent(JSON.stringify(lines))}; path=/; max-age=2592000; samesite=lax`;
  window.dispatchEvent(new Event('dv-cart'));
}
export function toast(msg: string) { window.dispatchEvent(new CustomEvent('dv-toast', { detail: msg })); }
function add(p: number, s: Record<string, string>, q: number) {
  const c = getCart(), k = JSON.stringify(s), l = c.find(x => x.p === p && JSON.stringify(x.s) === k);
  if (l) l.q = Math.min(99, l.q + q); else c.push({ p, s, q });
  setCart(c);
}

export function AddToCart({ id }: { id: number }) {
  return <button className="btn sm pri" onClick={() => { add(id, {}, 1); toast('Ajouté au panier'); }}>Ajouter au panier</button>;
}

type V = { k: string; o: ([string, number] | [string, number, number])[] };
const SW: Record<string, string> = SWATCH;
const out = (o: V['o'][number]) => o.length > 2 && o[2] === 0;
export function BuyBox({ id, base, variants, vimg = {}, rate, sym, dec }: { id: number; base: number; variants: V[]; vimg?: Record<string, string[]>; rate: number; sym: string; dec: number }) {
  const router = useRouter(), vs = [...variants].sort((a, b) => variantOrder(a.k) - variantOrder(b.k));
  const [sel, setSel] = useState<Record<string, string>>(() => Object.fromEntries(vs.map(g => [g.k, (g.o.find(o => o[1] === 0 && !out(o)) || g.o.find(o => !out(o)) || g.o[0])[0]])));
  const [q, setQ] = useState(1);
  const soldOut = vs.some(g => { const o = g.o.find(x => x[0] === sel[g.k]); return o ? out(o) : false; });
  const unit = vs.reduce((x, g) => x + (g.o.find(o => o[0] === sel[g.k])?.[1] || 0), base);
  const m = (x: number) => { const v = x / 550 * rate; return (dec ? v.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : Math.round(v).toLocaleString('fr-FR')).replace(/[  ]/g, ' ') + ' ' + sym; };
  const pick = (k: string, v: string) => { setSel(s => ({ ...s, [k]: v })); if (isColorGroup(k) && vimg[v]?.length) window.dispatchEvent(new CustomEvent('dv-color', { detail: vimg[v] })); };
  const qty = <div className="qty"><button type="button" onClick={() => setQ(Math.max(1, q - 1))} aria-label="Moins"><svg><use href="#i-minus" /></svg></button><span>{q}</span><button type="button" onClick={() => setQ(Math.min(99, q + 1))} aria-label="Plus"><svg><use href="#i-plus" /></svg></button></div>;
  const buy = (go: boolean) => { if (soldOut) return toast('Cette option est épuisée'); add(id, sel, q); if (go) router.push('/commande'); else toast('Ajouté au panier'); };
  return <>
    <div style={{ marginTop: 10 }}><span className="price">{m(unit)}</span></div>
    {unit >= 100000 ? <div className="split3" style={{ display: 'block' }}>ou 3 versements de {m(Math.ceil(unit / 3))}, sans frais</div> : null}
    <div className="pbox">
      {vs.map(g => <div className="vgrp" key={g.k}><h4 className="vh">{g.k} <span>· {sel[g.k]}</span></h4>
        {isColorGroup(g.k) ? <div className="vsw" role="radiogroup" aria-label={g.k}>{g.o.map(o => <button type="button" key={o[0]} role="radio" aria-checked={sel[g.k] === o[0]} title={o[0] + (out(o) ? ' · épuisé' : '')} aria-label={o[0]} disabled={out(o)} className={sel[g.k] === o[0] ? 'on' : ''} onClick={() => pick(g.k, o[0])}><i style={{ background: SW[o[0]] || swatchOf(o[0]) }} /></button>)}</div>
          : <div className="vlist" role="radiogroup" aria-label={g.k}>{g.o.map(o => <button type="button" key={o[0]} role="radio" aria-checked={sel[g.k] === o[0]} disabled={out(o)} className={sel[g.k] === o[0] ? 'on' : ''} onClick={() => pick(g.k, o[0])}><span>{o[0]}</span>{out(o) ? <small>Épuisé</small> : o[1] ? <small>{o[1] > 0 ? '+' : '−'}{m(Math.abs(o[1]))}</small> : null}</button>)}</div>}</div>)}
      {soldOut ? <div className="notice warn">Cette combinaison est épuisée. Choisissez une autre option.</div> : null}
      <div className="buy">{qty}<button className="btn pri" disabled={soldOut} onClick={() => buy(false)}><svg><use href="#i-cart" /></svg>Ajouter au panier</button></div>
      <button className="btn dark full wa-main" disabled={soldOut} onClick={() => buy(true)}>Commander maintenant</button>
      <div className="qty-m"><span className="mut" style={{ fontSize: 14 }}>Quantité</span>{qty}</div>
    </div>
    <div className="buybar"><span className="bp"><small>{Object.values(sel).join(', ')}</small><b>{m(unit * q)}</b></span>
      <button className="btn dark" style={{ flex: '0 0 auto' }} disabled={soldOut} onClick={() => buy(true)}>Commander</button>
      <button className="btn pri" disabled={soldOut} onClick={() => buy(false)}>Ajouter</button></div>
  </>;
}
/** Galerie produit : suit la couleur choisie dans la BuyBox. */
export function Gallery({ images, alt, fallback }: { images: string[]; alt: string; fallback: React.ReactNode }) {
  const [imgs, setImgs] = useState(images), [i, setI] = useState(0);
  useEffect(() => { const f = (e: Event) => { setImgs((e as CustomEvent<string[]>).detail); setI(0); }; window.addEventListener('dv-color', f); return () => window.removeEventListener('dv-color', f); }, []);
  if (!imgs.length) return <>{fallback}</>;
  return <><div className="vis"><img src={imgs[i]} alt={alt} /></div>
    {imgs.length > 1 ? <div className="thumbs">{imgs.map((u, k) => <button type="button" key={u} onClick={() => setI(k)} className={k === i ? 'on' : ''} style={{ width: 68, height: 68, border: '1px solid var(--line)', borderRadius: 10, overflow: 'hidden', background: '#f5f5f7', flex: 'none', padding: 0 }}><img src={u} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain' }} /></button>)}</div> : null}</>;
}

export function CartQty({ i, q }: { i: number; q: number }) {
  const router = useRouter(), [, start] = useTransition();
  const upd = (n: number) => { const c = getCart(); if (n <= 0) c.splice(i, 1); else c[i].q = Math.min(99, n); setCart(c); start(() => router.refresh()); };
  return <><div className="qty"><button onClick={() => upd(q - 1)} aria-label="Moins"><svg><use href="#i-minus" /></svg></button><span>{q}</span><button onClick={() => upd(q + 1)} aria-label="Plus"><svg><use href="#i-plus" /></svg></button></div>
    <button className="chip" onClick={() => upd(0)}><svg><use href="#i-trash" /></svg>Retirer</button></>;
}

export function Copy({ text, label = 'Copier', className = 'chip' }: { text: string; label?: string; className?: string }) {
  return <button type="button" className={className} onClick={async () => { try { await navigator.clipboard.writeText(text); toast('Copié'); } catch { toast('Copie impossible : sélectionnez le texte'); } }}>{label}</button>;
}

export function Submit({ children, className = 'btn pri', disabled, name, value }: { children: React.ReactNode; className?: string; disabled?: boolean; name?: string; value?: string }) {
  const { pending } = useFormStatus();
  return <button className={className} disabled={pending || disabled} name={name} value={value}>{pending ? 'Veuillez patienter…' : children}</button>;
}

export function AutoSubmitSelect({ name, value, options, className, style }: { name: string; value: string; options: [string, string][]; className?: string; style?: React.CSSProperties }) {
  return <select name={name} defaultValue={value} className={className} style={style} onChange={e => e.currentTarget.form?.requestSubmit()}>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>;
}


export function ConfirmButton({ children, className = 'btn', message }: { children: React.ReactNode; className?: string; message: string }) {
  const [armed, setArmed] = useState(false);
  return armed ? <button className={className + ' pri'}>{message}</button> : <button type="button" className={className} onClick={() => setArmed(true)}>{children}</button>;
}

export function Toaster() {
  const [m, setM] = useState(''); const [on, setOn] = useState(false);
  useEffect(() => { let t: ReturnType<typeof setTimeout>; const h = (e: Event) => { setM((e as CustomEvent).detail); setOn(true); clearTimeout(t); t = setTimeout(() => setOn(false), 2600); }; window.addEventListener('dv-toast', h); return () => window.removeEventListener('dv-toast', h); }, []);
  return <div className={'toast' + (on ? ' on' : '')} role="status" aria-live="polite">{m}</div>;
}

/* Partager un produit : partage natif du téléphone, sinon copie du lien */
export function Share({ url, title }: { url: string; title: string }) {
  return <button type="button" className="btn sm share-b" onClick={async () => {
    try { if (navigator.share) { await navigator.share({ title, url }); return; } } catch (e) { if ((e as Error)?.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); toast('Lien du produit copié'); } catch { toast(url); }
  }}><svg><use href="#i-arrow" /></svg>Partager ce produit</button>;
}
