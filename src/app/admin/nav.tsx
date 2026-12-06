'use client';
import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
export type Item = { h: string; l: string; i: string; g: string; n: number };
export function AdminNav({ items, me }: { items: Item[]; me: string }) {
  const p = usePathname(), ref = useRef<HTMLElement>(null), groups = [...new Set(items.map(x => x.g))];
  const on = (h: string) => h === '/admin' ? p === h : p.startsWith(h);
  useEffect(() => { const sd = ref.current, a = sd?.querySelector('a.on') as HTMLElement | null; if (sd && a && innerWidth <= 900) sd.scrollLeft += a.getBoundingClientRect().left - sd.getBoundingClientRect().left - (sd.clientWidth - a.clientWidth) / 2; }, [p]);
  return <nav ref={ref} className="adm-side" aria-label="Gestion"><div className="adm-me"><svg><use href="#i-user" /></svg><span>{me}</span></div>{groups.map(g => <div key={g} className="adm-g"><small>{g}</small>
    {items.filter(x => x.g === g).map(x => <Link key={x.h} href={x.h} className={on(x.h) ? 'on' : ''}><svg><use href={'#' + x.i} /></svg><span>{x.l}</span>{x.n ? <b className="adm-b">{x.n}</b> : null}</Link>)}</div>)}</nav>;
}
