import { Notice, PageTitle, VideoBlock } from '@/components/ui';
import { getSite } from '@/server/settings';
import { providerReady, sandbox } from '@/server/payments';
import { PROVIDERS } from '@/lib/shared';
import { siteAction } from '../../actions';
import { guard } from '../guard';
export default async function Set({ searchParams }: { searchParams: Promise<{ ok?: string; e?: string }> }) {
  await guard('*'); const s = await getSite();
  return <><PageTitle t="Paramètres" /><Notice sp={await searchParams} />
    <div className="cl" style={{ padding: 18, marginBottom: 14, display: 'grid', gap: 8 }}><h3>Prestataires de paiement</h3>{Object.entries(PROVIDERS).map(([k, l]) => <div key={k} style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}><span>{l}</span><span className={'pill-st ' + (providerReady(k) ? '' : 'ko')}>{sandbox() ? 'recette' : providerReady(k) ? 'configuré' : 'clés manquantes'}</span></div>)}<small className="mut">Les clés se renseignent dans les variables d&apos;environnement de l&apos;hébergement (voir README).</small></div>
    <form className="form cl" action={siteAction} style={{ padding: 18 }}>
      <h3>Vidéo de présentation (19:9)</h3><VideoBlock src={s.video} poster={s.poster} />
      <div className="g2"><label>Adresse de la vidéo (https, fichier MP4)<input name="video" defaultValue={s.video} placeholder="https://res.cloudinary.com/…/presentation.mp4" /></label><label>Image d&apos;aperçu (https)<input name="poster" defaultValue={s.poster} /></label></div>
      <h3>Contact et commandes</h3><div className="g2"><label>WhatsApp des commandes (avec indicatif)<input name="orderWa" defaultValue={s.orderWa} placeholder="+237 …" /><small className="mut">Message prérempli avec le nom et l&apos;identifiant du produit.</small></label><label>Numéro d&apos;appel « Vérifier la disponibilité »<input name="availTel" defaultValue={s.availTel} /></label></div>
      <div className="g2"><label>Lien WhatsApp de secours<input name="availWa" defaultValue={s.availWa} placeholder="https://wa.me/…" /></label><label>Adresse du bureau (signature des paiements échelonnés)<input name="office" defaultValue={s.office} placeholder="Rue, quartier, ville · horaires" /></label></div>
      <h3>Délais de livraison affichés</h3><div className="g2">{Object.keys(s.fees).map(z => <label key={z}>{z}<input name={'dl:' + z} defaultValue={s.delays?.[z] || ''} /></label>)}</div>
      <div className="g2"><label>Numéro de contact (WhatsApp)<input name="wa" defaultValue={s.wa} placeholder="Indicatif + numéro" /></label><label>Remise automatique par commande (%)<input name="remise" type="number" step="0.5" defaultValue={s.remise} /></label></div>
      <label>Coordonnées bancaires (affichées pour les virements)<textarea name="bank" defaultValue={s.bank} /></label>
      <h3>Frais de livraison (FCFA)</h3><div className="g2">{Object.entries(s.fees).map(([z, f]) => <label key={z}>{z}<input name={'fee:' + z} type="number" defaultValue={f} /></label>)}</div>
      <h3>Devises</h3><p className="mut" style={{ margin: 0, fontSize: 14 }}>Taux fixes : 1 PT = 1 $ = 550 FCFA (XAF et XOF) · 1 € = 655,957 FCFA. Ils ne sont pas modifiables.</p>
      <label>Seuil de stock bas<input name="lowStock" type="number" min={0} defaultValue={s.lowStock ?? 5} /></label>
      <button className="btn pri">Enregistrer</button></form></>;
}
