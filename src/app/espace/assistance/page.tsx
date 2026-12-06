import { PageTitle, Row } from '@/components/ui';
import { LEGAL } from '@/lib/legal';
import { getSite } from '@/server/settings';
import { me } from '../data';
export default async function Assist() {
  const { u } = await me(), site = await getSite();
  const faq: [string, string][] = [['Pourquoi ma commission est-elle en attente ?', 'Elle devient disponible quelques jours après la livraison de la commande, une fois la vente vérifiée.'], ['Combien de temps prend un retrait ?', 'Les demandes sont traitées par notre service financier puis versées via nos partenaires de paiement. Le statut s\'affiche dans Retraits.'], ['Puis-je annuler un transfert ?', 'Non : un transfert est définitif. Vérifiez toujours l\'identifiant du bénéficiaire.'], ['Comment progresser de grade ?', 'Votre grade dépend du volume de points généré par vos ventes et celles de votre réseau, directs et indirects.'], ['Je ne reçois pas le code de vérification', 'Vérifiez vos courriers indésirables, puis demandez un nouveau code après une minute.']];
  return <><PageTitle t="Assistance" /><div className="faq">{faq.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>
    <div className="list" style={{ marginTop: 14 }}><Row href="/aide" icon="i-info" title="Aide et livraison" sub="Paiements, garanties, retours" />{LEGAL.slice(5).map(([k, t]) => <Row key={k} href={`/legal/${k}`} icon="i-check" title={t} />)}</div>
    {site.wa ? <a className="btn wa" style={{ marginTop: 14 }} target="_blank" rel="noopener" href={`https://wa.me/${site.wa.replace(/\D/g, '')}?text=${encodeURIComponent(`Bonjour Dolvebi, membre ${u.code}, j'ai besoin d'aide.`)}`}>Contacter l&apos;assistance</a> : null}</>;
}
