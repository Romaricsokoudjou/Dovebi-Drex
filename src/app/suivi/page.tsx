import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { Icon, PageTitle } from '@/components/ui';
export const metadata: Metadata = { title: 'Suivre ma commande', description: 'Suivez chaque étape de votre commande Dolvebi, du paiement à la livraison.' };
async function go(fd: FormData) { 'use server'; const r = String(fd.get('ref') || '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, ''); const e = String(fd.get('email') || '').trim().toLowerCase(); redirect(`/suivi/${r}?e=${encodeURIComponent(e)}`); }
export default function Suivi() {
  return <div className="pg" style={{ maxWidth: 560 }}><PageTitle t="Suivi" /><div className="page-h"><span className="ci"><Icon id="i-truck" /></span><div><h1>Suivre ma commande</h1><span className="mut">La référence figure sur votre quittance, envoyée par e-mail.</span></div></div>
    <form action={go} className="form cl" style={{ padding: 18 }}><label>Référence de commande<input name="ref" required placeholder="DV-…" style={{ textTransform: 'uppercase' }} /></label><label>Adresse e-mail utilisée pour la commande<input name="email" type="email" required /></label><button className="btn pri">Afficher le suivi</button></form></div>;
}
