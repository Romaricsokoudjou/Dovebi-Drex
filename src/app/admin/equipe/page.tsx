import { ne, eq } from 'drizzle-orm';
import { db, schema } from '@/db';
import { Notice, PageTitle, Avatar } from '@/components/ui';
import { ConfirmButton, Submit } from '@/components/client';
import { BUILTIN_PERMS, PERM_LABELS, ROLES, roleName } from '@/server/auth';
import { staffAction } from '../../actions';
import { PasswordInput } from '@/components/fields';
import { guard } from '../guard';
/* Équipe : le super administrateur attribue les rôles et crée des rôles sur mesure */
export default async function Equipe({ searchParams }: { searchParams: Promise<{ ok?: string; e?: string }> }) {
  await guard('roles'); const sp = await searchParams;
  const team = await db.select().from(schema.users).where(ne(schema.users.role, 'membre'));
  const [s] = await db.select().from(schema.settings).where(eq(schema.settings.key, 'roles')), custom = (s?.value as Record<string, { n: string; p: string[] }>) || {};
  const all: [string, string][] = [...Object.entries(ROLES).filter(([k]) => !['membre', 'superadmin'].includes(k)), ...Object.entries(custom).map(([k, v]) => [k, v.n] as [string, string])];
  return <><PageTitle t="Équipe et rôles" /><Notice sp={sp} />
    <form className="form cl" action={staffAction} style={{ padding: 18, marginBottom: 14 }}><input type="hidden" name="op" value="create" /><h3>Créer un poste de gestion</h3>
      <p className="mut" style={{ margin: 0, fontSize: 14 }}>Créez directement le compte d&apos;un collaborateur avec son rôle. Il se connecte avec son e-mail et ce mot de passe provisoire, reçoit son code de vérification par e-mail, puis change son mot de passe.</p>
      <div className="g2"><label>Prénom<input name="first" required maxLength={40} /></label><label>Nom<input name="last" maxLength={40} /></label></div>
      <div className="g2"><label>Adresse e-mail<input name="email" type="email" required maxLength={120} /></label><label>Téléphone / WhatsApp<input name="phone" maxLength={30} placeholder="+237 6…" /></label></div>
      <div className="g2"><label>Poste<select name="role">{all.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label><label>Mot de passe provisoire<PasswordInput name="password" required minLength={8} autoComplete="new-password" /><small className="mut">8 caractères, majuscule, minuscule, chiffre et symbole.</small></label></div>
      <Submit>Créer le compte</Submit></form>
    <div className="g2" style={{ alignItems: 'start' }}>
      <form className="form cl" action={staffAction} style={{ padding: 18 }}><input type="hidden" name="op" value="assign" /><h3>Donner un poste à un compte existant</h3>
        <p className="mut" style={{ margin: 0, fontSize: 14 }}>La personne crée d&apos;abord son compte Dolvebi, puis vous saisissez son identifiant (DRE…). Elle se connecte avec ses propres identifiants et voit uniquement les rubriques de son rôle.</p>
        <label>Identifiant du compte<input name="code" required maxLength={8} placeholder="DRE…" style={{ textTransform: 'uppercase' }} /></label>
        <label>Rôle<select name="role">{all.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label><Submit>Attribuer le rôle</Submit></form>
      <form className="form cl" action={staffAction} style={{ padding: 18 }}><input type="hidden" name="op" value="role-add" /><h3>Créer un rôle</h3>
        <label>Nom du rôle<input name="name" required maxLength={40} placeholder="Ex. Responsable boutique Abidjan" /></label>
        <div style={{ display: 'grid', gap: 6 }}>{Object.entries(PERM_LABELS).map(([k, l]) => <label key={k} className="chk"><input type="checkbox" name="perms" value={k} /> {l}</label>)}</div><Submit>Créer le rôle</Submit></form></div>
    <div className="sec-h"><h2>Équipe ({team.length})</h2></div>
    <div className="tbl-w"><table className="tbl"><thead><tr><th>Personne</th><th>Rôle</th><th>Accès</th><th /></tr></thead><tbody>
      {team.map(t => { const p = BUILTIN_PERMS[t.role] || custom[t.role]?.p || []; return <tr key={t.id}><td><span className="who"><Avatar src={t.avatar} name={t.name} size={32} /><b>{t.name}</b></span><small className="mut">{t.code} · {t.email}</small></td><td>{roleName(t.role) === t.role ? custom[t.role]?.n || t.role : roleName(t.role)}</td>
        <td><small className="mut">{p.includes('*') ? 'Tout' + (t.role === 'superadmin' ? ', y compris les rôles' : '') : p.map(x => PERM_LABELS[x]).join(', ')}</small></td>
        <td>{t.role !== 'superadmin' ? <form action={staffAction}><input type="hidden" name="op" value="remove" /><input type="hidden" name="id" value={t.id} /><ConfirmButton className="btn sm" message={`Retirer ${t.name} de l'équipe ?`}>Retirer</ConfirmButton></form> : null}</td></tr>; })}</tbody></table></div>
    {Object.keys(custom).length ? <><div className="sec-h"><h2>Rôles sur mesure</h2></div><div className="list">{Object.entries(custom).map(([k, v]) => <div className="row" key={k}><span className="rt"><b>{v.n}</b><small>{v.p.map(x => PERM_LABELS[x]).join(', ')}</small></span><form action={staffAction}><input type="hidden" name="op" value="role-del" /><input type="hidden" name="key" value={k} /><input type="hidden" name="name" value={v.n} /><ConfirmButton className="btn sm" message="Supprimer ce rôle ?">Supprimer</ConfirmButton></form></div>)}</div></> : null}</>;
}
