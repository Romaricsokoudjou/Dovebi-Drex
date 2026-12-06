'use client';
import { useState } from 'react';
/* Choix du type de pièce et photos prises directement avec l'appareil photo du téléphone */
function Shot({ name, label }: { name: string; label: string }) {
  const [url, setUrl] = useState('');
  return <div className="kyc-shot">{url ? <img src={url} alt={label} /> : <span><svg><use href="#i-user" /></svg></span>}
    <label className={'btn sm' + (url ? '' : ' pri')} style={{ cursor: 'pointer' }}>{url ? 'Reprendre' : 'Photographier'} {label}
      <input type="file" name={name} accept="image/*" capture="environment" hidden required onChange={e => { const f = e.target.files?.[0]; setUrl(f ? URL.createObjectURL(f) : ''); }} /></label></div>;
}
export function KycShots() {
  const [t, setT] = useState('cni');
  return <>
    <div className="seg kyc-type">{[['cni', "Carte d'identité"], ['passeport', 'Passeport'], ['permis', 'Permis']].map(([v, l]) => <button key={v} type="button" className={t === v ? 'on' : ''} onClick={() => setT(v)}>{l}</button>)}</div>
    <input type="hidden" name="docType" value={t} />
    <div className="kyc-shots" key={t}><Shot name="recto" label={t === 'passeport' ? 'la page photo' : 'le recto'} />{t === 'passeport' ? null : <Shot name="verso" label="le verso" />}</div>
    <small className="mut">Prenez la photo à plat, bien éclairée, sans reflet : les quatre coins et toutes les informations doivent être lisibles.</small>
  </>;
}
