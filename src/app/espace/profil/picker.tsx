'use client';
import { useRef, useState } from 'react';
import { useFormStatus } from 'react-dom';
function Btn({ ready }: { ready: boolean }) { const { pending } = useFormStatus(); return <button className="btn sm pri" name="op" value="upload" disabled={!ready || pending}>{pending ? 'Envoi…' : 'Enregistrer la photo'}</button>; }
export function AvatarPicker() {
  const ref = useRef<HTMLInputElement>(null), [prev, setPrev] = useState(''), [err, setErr] = useState('');
  return <>
    <input ref={ref} type="file" name="photo" accept="image/jpeg,image/png,image/webp" hidden onChange={e => {
      const f = e.target.files?.[0]; setErr(''); if (!f) return setPrev('');
      if (f.size > 5 * 1024 * 1024) { setErr('Image trop lourde (5 Mo au maximum).'); e.target.value = ''; return setPrev(''); }
      setPrev(URL.createObjectURL(f));
    }} />
    <button type="button" className="btn sm" onClick={() => ref.current?.click()}>{prev ? 'Changer' : 'Choisir une photo'}</button>
    {prev ? <img src={prev} alt="Aperçu" width={40} height={40} className="avatar" style={{ width: 40, height: 40 }} /> : null}
    <Btn ready={!!prev} />{err ? <small style={{ color: 'var(--red, #c0392b)' }}>{err}</small> : null}
  </>;
}
