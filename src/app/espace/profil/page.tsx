import { Notice, PageTitle, Avatar } from '@/components/ui';
import { Submit } from '@/components/client';
import { profileAction, avatarAction } from '../../actions';
import { AvatarPicker } from './picker';
import { PhoneField } from '@/components/fields';
import { me } from '../data';
import { db, schema } from '@/db';
import { eq } from 'drizzle-orm';
export default async function Profil({ searchParams }: { searchParams: Promise<{ ok?: string; e?: string }> }) {
  const { u } = await me(); const [s] = u.sponsorId ? await db.select({ code: schema.users.code }).from(schema.users).where(eq(schema.users.id, u.sponsorId)) : [];
  return <><PageTitle t="Profil" /><Notice sp={await searchParams} />
    <div className="cl av-card" style={{ padding: 18, maxWidth: 640, marginBottom: 14 }}><Avatar src={u.avatar} name={u.name} size={88} />
      <div style={{ display: 'grid', gap: 8 }}><b>Photo de profil</b><small className="mut">JPEG, PNG ou WebP, 5 Mo au maximum. Elle est recadrée en carré.</small>
        <form action={avatarAction} className="av-acts"><AvatarPicker />{u.avatar ? <button className="btn sm glass" name="op" value="remove" formNoValidate>Retirer</button> : null}</form></div></div><form className="form cl" action={profileAction} style={{ padding: 18, maxWidth: 640 }}><h3>Mon profil</h3>
    <div className="g2"><label>Prénom<input name="firstName" required maxLength={50} defaultValue={u.firstName || u.name.split(' ')[0]} /></label><label>Nom<input name="lastName" required maxLength={50} defaultValue={u.lastName || u.name.split(' ').slice(1).join(' ')} /></label></div>
    <label>Adresse e-mail<input value={u.email} disabled /></label>
    <div className="g2"><PhoneField name="phone" label="Numéro d'appel" value={u.phone} country={u.country} /><PhoneField name="wa" label="Numéro WhatsApp" value={u.whatsapp} country={u.country} /></div>
    <label>Pays<input name="country" required defaultValue={u.country} /></label>
    <div className="g2"><label>Devise locale<select name="currency" defaultValue={u.currency}><option value="XAF">FCFA (XAF)</option><option value="XOF">FCFA (XOF)</option><option value="USD">USD</option><option value="EUR">EUR</option></select></label><label>Numéro de compte<input value={u.code} disabled /></label></div>
    <label>Parrain<input value={s?.code || '—'} disabled /></label>
    <small className="mut">L&apos;adresse e-mail et le numéro de compte ne peuvent pas être modifiés. Pour une correction, écrivez à l&apos;assistance.</small><Submit>Enregistrer</Submit></form></>;
}
