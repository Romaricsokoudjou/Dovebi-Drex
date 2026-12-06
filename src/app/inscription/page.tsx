import Link from 'next/link';
import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { currentUser } from '@/server/auth';
import { Icon, Notice, PageTitle } from '@/components/ui';
import { Submit } from '@/components/client';
import { PhoneField, SameAs, PasswordFields } from '@/components/fields';
import { registerAction } from '../actions';
export const metadata: Metadata = { title: 'Créer mon compte', description: 'Créez votre compte Dolvebi pour commander, suivre vos livraisons et retrouver vos quittances.' };
export default async function Inscription({ searchParams }: { searchParams: Promise<{ e?: string }> }) {
  if (await currentUser()) redirect('/espace');
  return <div className="pg" style={{ maxWidth: 680 }}><PageTitle t="Inscription" /><div className="page-h"><span className="ci"><Icon id="i-users" /></span><div><h1>Créer mon compte</h1>
    <span className="mut">Commandez, suivez vos livraisons et retrouvez vos quittances. Vous pourrez devenir distributeur gratuitement depuis votre espace.</span></div></div>
    <Notice sp={await searchParams} />
    <form className="form cl" action={registerAction} style={{ padding: 18 }}>
      <div className="g2"><label>Prénom<input name="firstName" required autoComplete="given-name" maxLength={50} /><small className="mut">C&apos;est le nom par lequel Dolvebi vous appellera.</small></label><label>Nom<input name="lastName" required autoComplete="family-name" maxLength={50} /></label></div>
      <label>Adresse e-mail<input name="email" type="email" required autoComplete="email" /><small className="mut">Un code de vérification à 6 chiffres y sera envoyé.</small></label>
      <div className="g2"><PhoneField name="phone" label="Numéro d'appel" /><div style={{ display: 'grid', gap: 6 }}><PhoneField name="wa" label="Numéro WhatsApp" mirrorOf="phone" /><SameAs from="phone" /></div></div>
      <label>Pays de résidence<input name="country" required autoComplete="country-name" /></label>
      <PasswordFields />
      <label className="fl"><input type="checkbox" name="cgu" required />J&apos;accepte les <Link href="/legal/cgu" style={{ color: 'var(--gd)', textDecoration: 'underline' }}>conditions d&apos;utilisation</Link> et la <Link href="/legal/confidentialite" style={{ color: 'var(--gd)', textDecoration: 'underline' }}>politique de confidentialité</Link></label>
      <Submit className="btn pri full">Confirmer mon inscription</Submit></form>
    <p className="mut" style={{ textAlign: 'center' }}>Déjà membre ? <Link href="/connexion" style={{ color: 'var(--gd)', fontWeight: 600 }}>Se connecter</Link></p></div>;
}
