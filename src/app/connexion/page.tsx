import { PasswordInput } from '@/components/fields';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { currentUser } from '@/server/auth';
import { Notice, PageTitle } from '@/components/ui';
import { Submit } from '@/components/client';
import { loginAction } from '../actions';
export const metadata: Metadata = { title: 'Connexion', robots: { index: false } };
export default async function Connexion({ searchParams }: { searchParams: Promise<{ e?: string; ok?: string }> }) {
  if (await currentUser()) redirect('/espace');
  return <div className="pg auth"><PageTitle t="Connexion" /><div className="page-h"><div><h1>Connexion</h1><span className="mut">Étape 1 sur 2 : identifiez-vous, puis saisissez le code reçu par e-mail.</span></div></div>
    <Notice sp={await searchParams} />
    <form className="form cl" action={loginAction} style={{ padding: 18 }}>
      <label>Adresse e-mail<input name="email" type="email" required autoComplete="email" /></label>
      <label>Mot de passe<PasswordInput name="password" required autoComplete="current-password" /></label>
      <Submit className="btn pri full">Continuer</Submit>
      <Link href="/mot-de-passe-oublie" className="mut" style={{ fontSize: 14 }}>Mot de passe oublié ?</Link></form>
    <p className="mut" style={{ textAlign: 'center' }}>Pas encore membre ? <Link href="/inscription" style={{ color: 'var(--gd)', fontWeight: 600 }}>Créer un compte</Link></p></div>;
}
