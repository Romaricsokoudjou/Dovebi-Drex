import type { Metadata } from 'next';
import { PageTitle } from '@/components/ui';
import { Submit } from '@/components/client';
import { forgotAction } from '../actions';
export const metadata: Metadata = { title: 'Mot de passe oublié', robots: { index: false } };
export default function Forgot() {
  return <div className="pg auth"><PageTitle t="Mot de passe oublié" /><div className="page-h"><div><h1>Mot de passe oublié</h1><span className="mut">Nous vous envoyons un code de vérification par e-mail.</span></div></div>
    <form className="form cl" action={forgotAction} style={{ padding: 18 }}><label>Adresse e-mail<input name="email" type="email" required autoComplete="email" /></label><Submit className="btn pri full">Recevoir un code</Submit></form></div>;
}
