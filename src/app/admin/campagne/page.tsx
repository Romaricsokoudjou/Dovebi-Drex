import { Notice, PageTitle } from '@/components/ui';
import { Submit } from '@/components/client';
import { getCampaign } from '@/server/settings';
import { getTree } from '@/server/catalog';
import { campaignLive } from '@/lib/shared';
import { campaignAction } from '../../actions';
import { guard } from '../guard';
/* Campagnes : Black Friday, soldes, fêtes… activées en un clic, avec dates de début et de fin. */
export default async function Campagne({ searchParams }: { searchParams: Promise<{ ok?: string; e?: string }> }) {
  await guard('products.edit'); const sp = await searchParams, [c, t] = await Promise.all([getCampaign(), getTree()]), live = campaignLive(c);
  const dt = (s: string) => s ? new Date(s).toISOString().slice(0, 16) : '';
  return <><PageTitle t="Campagnes" /><Notice sp={sp} />
    <div className={'notice' + (live ? '' : ' warn')} style={{ marginBottom: 12 }}>{live ? <><b>{c.name} est en cours</b> : −{c.pct} % {c.cats.length ? `sur ${c.cats.length} rayon(s)` : 'sur toute la boutique'}{c.until ? `, jusqu'au ${new Date(c.until).toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' })}` : ''}.</> : c.active ? 'Campagne programmée : elle démarrera à la date choisie.' : 'Aucune campagne en cours.'}</div>
    <form className="form cl" action={campaignAction} style={{ padding: 18 }}>
      <div className="chips">{['Black Friday', 'Cyber Monday', 'Soldes', 'Fêtes de fin d\'année', 'Rentrée'].map(n => <label key={n} className="chip"><input type="radio" name="preset" value={n} defaultChecked={c.name === n} style={{ marginRight: 6 }} />{n}</label>)}</div>
      <div className="g2"><label>Nom de la campagne<input name="name" defaultValue={c.name} maxLength={40} required /></label><label>Remise (%)<input name="pct" type="number" min={1} max={90} defaultValue={c.pct} required /></label></div>
      <div className="g2"><label>Début (facultatif)<input name="from" type="datetime-local" defaultValue={dt(c.from)} /></label><label>Fin (facultatif)<input name="until" type="datetime-local" defaultValue={dt(c.until)} /></label></div>
      <label>Bandeau affiché en haut du site (facultatif)<input name="banner" defaultValue={c.banner} maxLength={140} placeholder={`${c.name} : −${c.pct} % sur toute la boutique`} /></label>
      <fieldset className="mode-pick"><legend>Rayons concernés (aucun coché = toute la boutique)</legend><div className="chips">{t.children(null).map(r => <label key={r.id} className="chk"><input type="checkbox" name="cats" value={r.id} defaultChecked={c.cats.includes(r.id)} /> {r.name}</label>)}</div></fieldset>
      <small className="mut">Les prix barrés et la remise s&apos;affichent partout : fiches, rayons, panier et commande. Les points des distributeurs restent ceux fixés sur chaque produit.</small>
      <div className="chips"><Submit className="btn pri" name="op" value="on">{live ? 'Mettre à jour la campagne' : 'Activer la campagne'}</Submit>{c.active ? <Submit className="btn" name="op" value="off">Arrêter la campagne</Submit> : null}</div>
    </form></>;
}
