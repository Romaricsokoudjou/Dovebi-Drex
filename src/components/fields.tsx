'use client';
import { useEffect, useRef, useState } from 'react';
import { COUNTRIES, flag } from '@/lib/shared';

/* Numéro de téléphone : drapeau + indicatif choisis dans une liste, puis le numéro seul. */
/* Pays déduit du fuseau horaire de l'appareil (plus fiable que la langue du navigateur) */
const TZ_ISO: Record<string, string> = { Douala: 'CM', Libreville: 'GA', Brazzaville: 'CG', Kinshasa: 'CD', Lubumbashi: 'CD', Bangui: 'CF', Ndjamena: 'TD', Malabo: 'GQ', 'Porto-Novo': 'BJ', Ouagadougou: 'BF', Abidjan: 'CI', Bissau: 'GW', Bamako: 'ML', Niamey: 'NE', Dakar: 'SN', Lome: 'TG', Lagos: 'NG', Accra: 'GH', Conakry: 'GN', Nouakchott: 'MR', Casablanca: 'MA', Algiers: 'DZ', Tunis: 'TN', Cairo: 'EG', Nairobi: 'KE', Kigali: 'RW', Bujumbura: 'BI', Johannesburg: 'ZA', Paris: 'FR', Brussels: 'BE', Zurich: 'CH', Luxembourg: 'LU', Montreal: 'CA', Toronto: 'CA', London: 'GB', Berlin: 'DE', Madrid: 'ES', Rome: 'IT', Lisbon: 'PT', New_York: 'US', Chicago: 'US', Los_Angeles: 'US', Denver: 'US' };
function guessIso(full: string, country?: string, useNav = false) {
  const m = String(full || '').match(/^\+(\d{1,3})\s/);
  if (m) { const c = COUNTRIES.find(x => String(x[2]) === m[1]); if (c) return c[0]; }
  const n = (country || '').toLowerCase(); const byName = COUNTRIES.find(x => x[1].toLowerCase() === n); if (byName) return byName[0];
  if (useNav && typeof Intl !== 'undefined') { try { const city = (Intl.DateTimeFormat().resolvedOptions().timeZone || '').split('/').pop() || '', t = TZ_ISO[city]; if (t && COUNTRIES.some(x => x[0] === t)) return t; } catch { /* fuseau indisponible */ } }
  if (useNav && typeof navigator !== 'undefined') { const r = ((navigator.language || '').split('-')[1] || '').toUpperCase(); if (COUNTRIES.some(x => x[0] === r)) return r; }
  return 'CM';
}
export function PhoneField({ name, label, value = '', country, required = true, mirrorOf }: { name: string; label: string; value?: string; country?: string; required?: boolean; mirrorOf?: string }) {
  const [iso, setIso] = useState(() => guessIso(value, country));
  const [num, setNum] = useState(() => String(value || '').replace(/^\+\d{1,3}\s*/, ''));
  const [open, setOpen] = useState(false);
  useEffect(() => { if (!value && !country) setIso(guessIso('', undefined, true)); }, [value, country]);
  useEffect(() => {
    if (!mirrorOf) return;
    const h = (e: Event) => { const d = (e as CustomEvent).detail; if (d.name === mirrorOf) { setIso(d.iso); setNum(d.num); } };
    window.addEventListener('dv-phone-copy', h); return () => window.removeEventListener('dv-phone-copy', h);
  }, [mirrorOf]);
  useEffect(() => { window.dispatchEvent(new CustomEvent('dv-phone', { detail: { name, iso, num } })); }, [name, iso, num]);
  return <label>{label}<span className="tel">
    <select className="tel-cc" name={`${name}_cc`} value={iso} aria-label="Pays et indicatif" onFocus={() => setOpen(true)} onMouseDown={() => setOpen(true)} onBlur={() => setOpen(false)} onChange={e => { setIso(e.target.value); setOpen(false); }}>
      {COUNTRIES.map(c => <option key={c[0]} value={c[0]}>{c[0] === iso && !open ? `${flag(c[0])} +${c[2]}` : `${flag(c[0])} ${c[1]} (+${c[2]})`}</option>)}
    </select>
    <input className="tel-num" name={`${name}_num`} inputMode="tel" autoComplete={name === 'phone' ? 'tel-national' : 'off'} required={required} placeholder="Numéro, sans l'indicatif" value={num} onChange={e => setNum(e.target.value.replace(/[^\d ]/g, ''))} />
  </span></label>;
}
/* Case « identique au numéro d'appel » : recopie le numéro d'appel dans le champ WhatsApp */
export function SameAs({ from }: { from: string }) {
  const last = useRef<{ iso: string; num: string } | null>(null), [on, setOn] = useState(false);
  useEffect(() => {
    const h = (e: Event) => { const d = (e as CustomEvent).detail; if (d.name === from) { last.current = d; if (on) window.dispatchEvent(new CustomEvent('dv-phone-copy', { detail: { name: from, ...d } })); } };
    window.addEventListener('dv-phone', h); return () => window.removeEventListener('dv-phone', h);
  }, [from, on]);
  return <span className="fl" style={{ fontSize: 13, marginTop: -4 }}><input type="checkbox" checked={on} onChange={e => { setOn(e.target.checked); if (e.target.checked && last.current) window.dispatchEvent(new CustomEvent('dv-phone-copy', { detail: { name: from, ...last.current } })); }} /> Identique au numéro d&apos;appel</span>;
}

/* Code de parrainage : nom du parrain affiché dès que le code est reconnu */
export function SponsorField({ value = '', locked = false, name = 'sponsor', required = true, label = 'Code de parrainage' }: { value?: string; locked?: boolean; name?: string; required?: boolean; label?: string }) {
  const [code, setCode] = useState(value.toUpperCase()), [who, setWho] = useState<{ name?: string; ko?: boolean } | null>(null);
  useEffect(() => {
    const c = code.trim(); if (c.length < 8) { setWho(null); return; }
    const t = setTimeout(async () => {
      try { const r = await fetch('/api/parrain?code=' + encodeURIComponent(c)); const j = await r.json(); setWho(j.name ? { name: j.name } : { ko: true }); } catch { setWho(null); }
    }, 250);
    return () => clearTimeout(t);
  }, [code]);
  return <label><span>{label} {required ? <span className="req">obligatoire</span> : null}{locked ? ' · transmis par votre lien' : ''}</span>
    <span className="sp-wrap"><input name={name} value={code} onChange={e => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8))} readOnly={locked} className={locked ? 'locked' : ''} required={required} placeholder="DRE…" autoComplete="off" />
      <span className={'sp-name' + (who?.name ? ' ok' : who?.ko ? ' ko' : '')}>{who?.name ? '✓ ' + who.name : who?.ko ? 'Code introuvable' : ''}</span></span></label>;
}

/* Mot de passe avec règles visibles */
/** Champ mot de passe avec un petit œil pour afficher ou masquer la saisie. */
export function PasswordInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  const [show, setShow] = useState(false);
  return <span className="pw-wrap"><input {...props} type={show ? 'text' : 'password'} /><button type="button" className="pw-eye" onClick={() => setShow(s => !s)} aria-label={show ? 'Masquer le mot de passe' : 'Afficher le mot de passe'} aria-pressed={show} tabIndex={-1}>
    {show ? <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M3 3l18 18M10.6 5.1A10.8 10.8 0 0 1 12 5c5.5 0 9.5 4.6 10.5 7-.4 1-1.4 2.6-3 4M6.6 6.6C4.2 8 2.6 10.3 1.5 12c1 2.4 5 7 10.5 7 1.8 0 3.4-.5 4.8-1.2M9.9 9.9a3 3 0 0 0 4.2 4.2" /></svg>
      : <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M1.5 12C2.5 9.6 6.5 5 12 5s9.5 4.6 10.5 7c-1 2.4-5 7-10.5 7S2.5 14.4 1.5 12z" /><circle cx="12" cy="12" r="3" /></svg>}</button></span>;
}
export function PasswordFields() {
  const [p, setP] = useState(''), [p2, setP2] = useState('');
  const rules: [string, boolean][] = [['8 caractères', p.length >= 8], ['une majuscule', /[A-Z]/.test(p)], ['une minuscule', /[a-z]/.test(p)], ['un chiffre', /\d/.test(p)], ['un symbole', /[^A-Za-z0-9]/.test(p)]];
  return <>
    <div className="g2"><label>Mot de passe<PasswordInput name="password" required minLength={8} autoComplete="new-password" value={p} onChange={e => setP(e.target.value)} /></label>
      <label>Confirmer le mot de passe<PasswordInput name="password2" required minLength={8} autoComplete="new-password" value={p2} onChange={e => setP2(e.target.value)} />{p2 && p2 !== p ? <small style={{ color: '#b3261e' }}>Les deux mots de passe ne correspondent pas.</small> : null}</label></div>
    <div className="pw-rules">{rules.map(([l, ok]) => <span key={l} className={ok ? 'ok' : ''}>{ok ? '✓' : '·'} {l}</span>)}</div>
  </>;
}
