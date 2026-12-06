import { PasswordInput } from '@/components/fields';
import { Notice, PageTitle } from '@/components/ui';
import { Submit } from '@/components/client';
import { passwordAction } from '../../actions';
export default async function Params({ searchParams }: { searchParams: Promise<{ ok?: string; e?: string }> }) {
  return <><PageTitle t="Paramètres" /><Notice sp={await searchParams} /><form className="form cl" action={passwordAction} style={{ padding: 18, maxWidth: 640 }}><h3>Sécurité du compte</h3>
    <label>Mot de passe actuel<PasswordInput name="current" required autoComplete="current-password" /></label>
    <div className="g2"><label>Nouveau mot de passe<PasswordInput name="next" required minLength={8} autoComplete="new-password" /></label><label>Confirmer<PasswordInput name="next2" required minLength={8} autoComplete="new-password" /></label></div>
    <div className="notice">Chaque connexion exige un code envoyé par e-mail. Dolvebi ne vous demandera jamais votre mot de passe ni un paiement en espèces.</div><Submit>Modifier le mot de passe</Submit></form>
    <form action="/deconnexion" method="post" style={{ marginTop: 14 }}><button className="btn">Se déconnecter</button></form></>;
}
