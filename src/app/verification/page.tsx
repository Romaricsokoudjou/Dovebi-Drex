import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { readPending } from '@/server/auth';
import { Notice, PageTitle } from '@/components/ui';
import { Submit } from '@/components/client';
import { verifyAction, resendAction } from '../actions';
export const metadata: Metadata = { title: 'Vérification', robots: { index: false } };
export default async function Verification({ searchParams }: { searchParams: Promise<{ e?: string; ok?: string }> }) {
  const p = await readPending(), sp = await searchParams;
  if (!p && !sp.ok) redirect('/connexion');
  return <div className="pg auth"><PageTitle t="Vérification" /><div className="page-h"><div><h1>Code de vérification</h1><span className="mut">Étape 2 sur 2 : saisissez le code à 6 chiffres envoyé par e-mail. Il expire après 5 minutes.</span></div></div>
    <Notice sp={sp} />
    {p ? <><form className="form cl" action={verifyAction} style={{ padding: 18 }}><label>Code reçu<input className="otp" name="code" required inputMode="numeric" pattern="\d{6}" maxLength={6} autoComplete="one-time-code" autoFocus /></label><Submit className="btn pri full">Valider</Submit></form>
      <form action={resendAction} style={{ textAlign: 'center', marginTop: 12 }}><Submit className="btn sm">Recevoir un nouveau code</Submit></form></> : null}</div>;
}
