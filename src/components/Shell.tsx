'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { getCart, Toaster } from './client';

type Me = { name: string; avatar: string | null; code: string; bal?: string } | null;
type Props = { children: ReactNode; me: Me; member: boolean; staff: boolean; affMode: boolean; banner: string; cur: string };
const TABROOTS = ['/', '/rayons', '/recherche', '/panier', '/espace', '/promotions'];

function tabOf(p: string) {
  if (p === '/' || p.startsWith('/legal') || p === '/a-propos') return '/';
  if (p.startsWith('/rayons') || p.startsWith('/produit') || p.startsWith('/promotions')) return '/rayons';
  if (p.startsWith('/recherche')) return '/recherche';
  if (p.startsWith('/panier') || p.startsWith('/commande') || p.startsWith('/paiement')) return '/panier';
  return '/espace';
}

export default function Shell({ children, me, member, staff, affMode, banner, cur }: Props) {
  const path = usePathname(), router = useRouter();
  const [count, setCount] = useState(0), [title, setTitle] = useState(''), [splash, setSplash] = useState(true), [prog, setProg] = useState(15), [anim, setAnim] = useState('');
  useEffect(() => { const u = () => setCount(getCart().reduce((a, l) => a + l.q, 0)); u(); window.addEventListener('dv-cart', u); return () => window.removeEventListener('dv-cart', u); }, []);
  useEffect(() => { (window as unknown as { DV_I18N_GO?: () => void }).DV_I18N_GO?.(); }, []);
  useEffect(() => { const t1 = setTimeout(() => setProg(60), 250), t2 = setTimeout(() => setProg(100), 900), t3 = setTimeout(() => setSplash(false), 1300); return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3); }; }, []);
  useEffect(() => { setTitle(document.querySelector('[data-page-title]')?.getAttribute('data-page-title') || ''); setAnim('enter'); const t = setTimeout(() => setAnim(''), 300); window.scrollTo(0, 0); return () => clearTimeout(t); }, [path]);
  const tab = tabOf(path), root = TABROOTS.includes(path);
  // Barre du bas : 2 onglets, bouton central surélevé (panier), 2 onglets
  const tabs: [string, string, string][] = affMode ? [['/', 'Accueil', 'i-home'], ['/rayons', 'Rayons', 'i-grid'], ['/panier', 'Panier', 'i-cart'], ['/recherche', 'Recherche', 'i-search'], ['/suivi', 'Suivi', 'i-truck']]
    : [['/', 'Accueil', 'i-home'], ['/rayons', 'Rayons', 'i-grid'], ['/panier', 'Panier', 'i-cart'], [member ? '/espace/commandes' : '/suivi', member ? 'Commandes' : 'Suivi', 'i-clock'], ['/espace', 'Menu', 'i-menu']];
  const rail: ([string, string, string] | 0)[] = [['/', 'Accueil', 'i-home'], ['/rayons', 'Rayons', 'i-grid'], ['/recherche', 'Recherche', 'i-search'], ['/panier', 'Panier', 'i-cart'],
    ...(affMode ? [] : [0, ['/espace', 'Mon espace', 'i-user'], ['/espace/portefeuille', 'Portefeuille', 'i-coin'], ['/espace/liens', 'Liens affiliés', 'i-store'], ['/espace/parrainage', 'Parrainage', 'i-users']] as ([string, string, string] | 0)[]),
    ...(staff ? [0, ['/admin', 'Gestion', 'i-gear']] as ([string, string, string] | 0)[] : [])];
  const railOn = (h: string) => h === '/' ? path === '/' : h === '/espace' ? path === '/espace' : path.startsWith(h);
  const nobar = path.startsWith('/produit') || path === '/commande';
  useEffect(() => { document.body.classList.toggle('nobar', nobar); }, [nobar]);
  const cnt = count ? <b className="cnt">{count}</b> : null;
  return <>
    {splash ? <div className={'splash' + (prog === 100 ? ' out' : '')} role="status" aria-label="Chargement de Dolvebi">
      <div className="sp-core"><div className="sp-ring" /><img src="/img/badge.webp" alt="Dolvebi — la boutique qui vient vers vous" width={220} height={220} /></div>
      <div className="sp-bar"><i style={{ width: prog + '%' }} /></div><p className="sp-txt">{prog < 60 ? 'Ouverture de Dolvebi…' : prog < 100 ? 'Chargement des rayons…' : 'Bienvenue chez Dolvebi'}</p></div> : null}
    <div className="shell">
      <aside className="rail" aria-label="Navigation principale">
        <Link href="/" className="rail-logo"><img src="/img/logo.png" alt="Dolvebi" width={132} height={32} /></Link>
        <nav className="rail-nav">{rail.map((x, i) => x ? <Link key={x[0]} href={x[0]} className={railOn(x[0]) ? 'on' : ''}><svg><use href={'#' + x[2]} /></svg>{x[1]}{x[0] === '/panier' ? cnt : null}</Link> : <span key={'s' + i} className="sep" />)}</nav>
        <div className="rail-foot">
          {me ? <Link href="/espace/profil" className="rail-me">{me.avatar ? <img className="avatar" src={me.avatar} alt="" width={36} height={36} style={{ width: 36, height: 36 }} /> : <span className="avatar-ph" style={{ width: 36, height: 36, fontSize: 14 }}>{me.name.split(/\s+/).slice(0, 2).map(s => s[0]?.toUpperCase()).join('')}</span>}<span><b>{me.name.split(' ')[0]}</b><small>{me.code}</small></span></Link> : null}
          <div className="socials"><a href="https://www.tiktok.com/@dolvebihorizia" target="_blank" rel="noopener" aria-label="TikTok"><svg><use href="#i-tiktok" /></svg></a><a href="https://www.facebook.com/share/1Fw5SFrbx4/?mibextid=wwXIfr" target="_blank" rel="noopener" aria-label="Facebook"><svg><use href="#i-fb" /></svg></a><a href="https://x.com/dolvebi" target="_blank" rel="noopener" aria-label="X"><svg><use href="#i-x" /></svg></a><a href="https://www.youtube.com/@Dolvebi" target="_blank" rel="noopener" aria-label="YouTube"><svg><use href="#i-yt" /></svg></a></div>
          <div className="lang-sw" data-noi18n aria-label="Langue">{['fr', 'en', 'es'].map(l => <button key={l} data-lang={l} >{l.toUpperCase()}</button>)}</div>
          {member ? <form action="/deconnexion" method="post"><button className="btn sm glass" style={{ width: '100%' }}>Se déconnecter</button></form> : <Link className="btn sm pri" href="/connexion">Se connecter</Link>}
          <small>© {new Date().getFullYear()} Dolvebi</small></div>
      </aside>
      <div className="col">
        <header className="appbar">
          {!root ? <button className="ic-btn" aria-label="Retour" onClick={() => (window.history.length > 1 ? router.back() : router.push('/'))}><svg><use href="#i-back" /></svg></button> : null}
          {title ? <h1 className="ab-title">{title}</h1> : null}
          {root && !title ? <>
            {me ? <Link href="/espace/portefeuille" className="ab-bal" aria-label="Mon solde"><span className="plus"><svg><use href="#i-plus" /></svg></span>{me.bal || '0'}</Link>
              : <Link href="/connexion" className="ab-bal" aria-label="Se connecter"><span className="plus"><svg><use href="#i-user" /></svg></span>Connexion</Link>}
            <Link href="/" className="ab-logo center" aria-label="Dolvebi, accueil"><img src="/img/logo.png" alt="Dolvebi" width={111} height={27} /></Link>
            <Link href="/recherche" className="ic-btn ab-search" aria-label="Rechercher"><svg><use href="#i-search" /></svg></Link></> : null}
        </header>
        {banner ? <div className="banner">{banner}</div> : null}
        <main id="app" className={anim}>{children}</main>
      </div>
    </div>
    <nav className="tabbar" aria-label="Onglets" style={{ gridTemplateColumns: `repeat(${tabs.length},1fr)` }}>{tabs.map(([h, l, i]) => <Link key={h} href={h} className={((h === '/espace' ? tab === '/espace' && !/^\/(espace\/commandes|suivi)/.test(path) : h === '/' || h === '/rayons' || h === '/panier' ? tab === h : path.startsWith(h)) ? 'on' : '') + (h === '/panier' ? ' fab' : '')} aria-current={tab === h ? 'page' : undefined}>{h === '/panier' ? <span className="fab-c"><svg><use href={'#' + i} /></svg>{cnt}</span> : <svg><use href={'#' + i} /></svg>}{l}</Link>)}</nav>
    <Toaster />
  </>;
}
