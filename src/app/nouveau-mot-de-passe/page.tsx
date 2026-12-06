import { PasswordInput } from '@/components/fields';
import type { Metadata } from 'next';
import { Notice, PageTitle } from '@/components/ui';
import { Submit } from '@/components/client';
import { resetAction } from '../actions';
export const metadata: Metadata = { title: 'Nouveau mot de passe', robots: { index: false } };
export default async function Reset({ searchParams }: { searchParams: Promise<{ e?: string }> }) {
  return <div className="pg auth"><PageTitle t="Nouveau mot de passe" /><div className="page-h"><div><h1>Nouveau mot de passe</h1></div></div><Notice sp={await searchParams} />
    <form className="form cl" action={resetAction} style={{ padding: 18 }}><label>Nouveau mot de passe<PasswordInput name="password" required minLength={8} autoComplete="new-password" /></label><label>Confirmer<PasswordInput name="password2" required minLength={8} autoComplete="new-password" /></label><Submit className="btn pri full">Enregistrer</Submit></form></div>;
}
