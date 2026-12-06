'use client';
import { useState } from 'react';
import { toast } from './client';

/* « Vérifier la disponibilité » : appeler ou écrire sur WhatsApp, avec l'identifiant du produit */
export function Avail({ name, ref_, tel, wa, waLink, small }: { name: string; ref_: string; tel: string; wa: string; waLink: string; small?: boolean }) {
  const [open, setOpen] = useState(false);
  const n = String(wa || '').replace(/\D/g, ''), telHref = 'tel:' + String(tel || '').replace(/[^\d+]/g, '');
  const waHref = n.length >= 8 ? `https://wa.me/${n}?text=${encodeURIComponent(`Bonjour Dolvebi, je voudrais vérifier la disponibilité de :\n${name}\nIdentifiant : ${ref_}`)}` : /^https:\/\//.test(waLink) ? waLink : '';
  return <>
    <button type="button" className={'btn avail' + (small ? ' sm' : ' full')} onClick={() => setOpen(true)}><svg><use href="#i-phone" /></svg>{small ? 'Disponibilité' : 'Vérifier la disponibilité'}</button>
    {open ? <div className="modal" role="dialog" aria-modal="true" aria-label="Vérifier la disponibilité" onClick={e => { if (e.target === e.currentTarget) setOpen(false); }}>
      <div className="mbox" style={{ display: 'grid', gap: 12 }}><h3 style={{ margin: 0 }}>Vérifier la disponibilité</h3>
        <p className="mut" style={{ margin: 0, fontSize: 14 }}>{name}. Notre équipe vous confirme le stock, le délai et la variante.</p>
        <div className="pid-big"><small>Identifiant à communiquer</small><b>{ref_}</b><button type="button" className="chip" onClick={async () => { try { await navigator.clipboard.writeText(ref_); toast('Identifiant copié'); } catch { toast(ref_); } }}>Copier</button></div>
        {tel ? <a className="btn pri full" href={telHref}><svg><use href="#i-phone" /></svg>Appeler le {tel}</a> : null}
        {waHref ? <a className="btn full wa-btn" target="_blank" rel="noopener noreferrer" href={waHref}><svg><use href="#i-chat" /></svg>Discuter sur WhatsApp</a> : null}
        <button type="button" className="btn" onClick={() => setOpen(false)}>Fermer</button></div></div> : null}
  </>;
}
