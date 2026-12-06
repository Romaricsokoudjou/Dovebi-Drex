import Link from 'next/link';
import type { Metadata } from 'next';
import { PageTitle } from '@/components/ui';
export const metadata: Metadata = { title: 'Devenir fournisseur', description: 'Exposez vos produits sur Dolvebi : vitrine, paiement sécurisé et réseau de distributeurs. 10 % prélevés sur chaque vente réalisée.' };
export default function Vendre() {
  return <div className="pg prose" style={{ maxWidth: 760 }}><PageTitle t="Devenir fournisseur" /><h1>Devenir fournisseur</h1>
    <p>Commerçant, importateur ou fabricant ? Devenez <b>Fournisseur Dolvebi</b> : vous exposez vos produits, nous nous occupons du reste — vitrine, paiement sécurisé, réseau de distributeurs, quittances et suivi.</p>
    <div className="how how4" style={{ margin: '14px 0' }}><div><b>Soyez distributeur</b>Avec votre compte Dolvebi.</div><div><b>Déposez votre demande</b>NIF et registre de commerce.</div><div><b>Vérification</b>Par l&apos;administration Dolvebi.</div><div><b>Vos produits en rayon</b>Nous vendons, vous fournissez.</div></div>
    <p>Dolvebi prélève <b>10 % sur chaque vente réalisée</b> par la plateforme. Aucun frais d&apos;inscription.</p>
    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}><Link className="btn pri" href="/espace/fournisseur">Déposer ma demande</Link><Link className="btn" href="/inscription">Créer mon compte</Link></div></div>;
}
