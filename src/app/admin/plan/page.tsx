import { Notice, PageTitle } from '@/components/ui';
import { getPlan } from '@/server/settings';
import { RATE_XAF, fmt, fmt2 } from '@/lib/shared';
import { planAction } from '../../actions';
import { guard } from '../guard';
export default async function Plan({ searchParams }: { searchParams: Promise<{ ok?: string; e?: string }> }) {
  await guard('commissions'); const plan = await getPlan();
  return <><PageTitle t="Plan de gains" /><Notice sp={await searchParams} /><form className="form cl" action={planAction} style={{ padding: 18 }}>
    <div className="notice">Taux fixe : 1 PT = 1 $ = {RATE_XAF} FCFA. Il n&apos;est pas modifiable.</div>
    <h3>Points du vendeur</h3>
    <div className="g2"><label>Points par défaut (% du prix de vente)<input name="distPct" defaultValue={fmt2(plan.distPct)} /><small className="mut">Utilisé quand un produit n&apos;a pas de points fixés à la main. Exemple : 100 000 FCFA → {fmt2(100000 * plan.distPct / 100 / RATE_XAF)} PT.</small></label>
      <label className="chk" style={{ alignSelf: 'end' }}><input type="checkbox" name="apply" value="1" /> Recalculer les points de tous les produits avec ce pourcentage</label></div>
    <h3>Distributeur Pro certifié</h3>
    <div className="g2"><label>Certification (FCFA)<input name="partnerFee" type="number" min={0} defaultValue={plan.partnerFee} /></label><label>Prime versée au parrain (FCFA)<input name="partnerBonus" type="number" min={0} defaultValue={plan.partnerBonus} /><small className="mut">Le reste revient à l&apos;administration ({fmt(plan.partnerFee - plan.partnerBonus)} FCFA).</small></label></div>
    <div className="g3">{[0, 1, 2].map(i => <label key={i}>Génération {i + 1} (% du prix de vente)<input name={'gen' + i} defaultValue={fmt2(plan.gens[i] || 0)} /></label>)}</div>
    <small className="mut">Seuls les distributeurs Pro perçoivent ces pourcentages sur les ventes de leur réseau.</small>
    <h3>Règles</h3>
    <div className="g2"><label>Délai de vérification après livraison (jours)<input name="releaseDays" type="number" min={0} defaultValue={plan.releaseDays} /></label><label>Plafond de transfert sur 24 h ($)<input name="cap" defaultValue={(plan.transferDailyCapCents / 100).toFixed(2)} /></label></div>
    <div className="g2"><label>Retrait minimum ($)<input name="minw" defaultValue={(plan.minWithdrawUsdCents / 100).toFixed(2)} /></label></div>
    <button className="btn pri">Enregistrer le plan</button></form></>;
}
