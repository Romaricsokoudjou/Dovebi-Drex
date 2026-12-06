import Link from 'next/link';
import type { Metadata } from 'next';
import { ctx } from '@/server/ctx';
import { PageTitle } from '@/components/ui';
export const metadata: Metadata = { title: 'Aide et livraison' };
export default async function Aide() {
  const { site, m } = await ctx();
  return <div className="pg prose" style={{ maxWidth: 760 }}><PageTitle t="Aide et livraison" />
    <h2>Livraison</h2><ul>{Object.entries(site.fees).map(([z, f]) => <li key={z}>{z} : {m(f)}</li>)}<li>Retrait en boutique : offert</li></ul><p>Expédition sous 24 à 72 h pour les produits en stock après confirmation du paiement ; les délais internationaux sont confirmés à la commande.</p>
    <h2>Paiement</h2><p>Carte bancaire, mobile money et virement via Flutterwave, Stripe et CinetPay. Paiement en 3 fois dès 100 000 FCFA sur demande. Une remise de {site.remise} % s&apos;applique automatiquement. Aucun paiement en espèces n&apos;est accepté. Votre quittance vous est envoyée par e-mail.</p>
    <h2>Garanties et service après-vente</h2><p>Produits neufs vendus avec quittance. La durée de garantie figure sur chaque fiche.</p>
    <h2>Retours</h2><p>Un produit défectueux à la livraison est échangé sous 7 jours, dans son emballage d&apos;origine. Voir la <Link href="/legal/remboursement" style={{ color: 'var(--gd)' }}>politique de remboursement</Link>.</p>
    {site.wa ? <a className="btn wa" target="_blank" rel="noopener" href={`https://wa.me/${site.wa.replace(/\D/g, '')}`}>Nous écrire</a> : null}</div>;
}
