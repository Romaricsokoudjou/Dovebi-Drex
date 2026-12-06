import Link from 'next/link';
import { Notice, PageTitle, dDate } from '@/components/ui';
import { Submit } from '@/components/client';
import { PhoneField } from '@/components/fields';
import { providerReady } from '@/server/payments';
import { PROVIDERS, fmt, fmt2 } from '@/lib/shared';
import { distributorAction, proAction } from '../../actions';
import { me } from '../data';
import { db, schema } from '@/db';
import { eq } from 'drizzle-orm';
export default async function Partenaire({ searchParams }: { searchParams: Promise<{ ok?: string; e?: string }> }) {
  const { u, plan, site, partner, pro } = await me(), sp = await searchParams;
  const [sponsor] = u.sponsorId ? await db.select({ code: schema.users.code }).from(schema.users).where(eq(schema.users.id, u.sponsorId)) : [];
  const provs = site.providers.filter(p => providerReady(p) && (p !== 'intouch' || u.currency === 'XAF'));
  return <><PageTitle t={partner ? 'Distributeur Pro' : 'Devenir distributeur'} /><Notice sp={sp} />
    <div className="plan">
      <div className="price-card"><small style={{ color: '#9aa394' }}>Distributeur</small><span className="amt">Gratuit</span>
        <ul style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 6 }}><li>Un lien personnel sur chaque produit</li><li>Les points affichés sur chaque fiche ({fmt2(plan.distPct)} % du prix en moyenne)</li><li>Clôture chaque semaine et conversion sur votre solde</li><li>Retraits et transferts depuis votre espace</li></ul>
        {partner ? <b>Actif depuis le {dDate(u.partnerAt)}</b> : null}</div>
      {!partner ? <form className="form cl" action={distributorAction} style={{ padding: 18 }}><h3>Activer mon statut</h3>
        <label>Code de votre parrain<input name="sponsor" required maxLength={8} defaultValue={sponsor?.code || ''} placeholder="DRE…" style={{ textTransform: 'uppercase' }} /><small className="mut">Demandez-le à la personne qui vous a présenté Dolvebi.</small></label>
        <div className="g2"><PhoneField name="phone" label="Téléphone" value={u.phone} country={u.country} /><PhoneField name="wa" label="WhatsApp" value={u.whatsapp} country={u.country} /></div>
        <label className="fl"><input type="checkbox" name="ok" value="1" required /><span>J&apos;accepte la <Link href="/legal/affiliation" style={{ color: 'var(--gd)', textDecoration: 'underline' }}>politique d&apos;affiliation</Link> et la <Link href="/legal/commissions" style={{ color: 'var(--gd)', textDecoration: 'underline' }}>politique de commissions</Link>.</span></label>
        <Submit>Devenir distributeur</Submit></form>
      : <div className="price-card pro"><small style={{ color: '#9aa394' }}>Distributeur Pro certifié</small><span className="amt">{fmt(plan.partnerFee)} FCFA</span><span>paiement unique</span>
        <ul style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 6 }}>{plan.gens.map((p, i) => <li key={i}>{fmt2(p)} % du prix des ventes de votre {i ? `génération ${i + 1}` : 'équipe directe'}</li>)}<li>Badge « certifié » sur votre profil</li></ul>
        {pro ? <b>Certifié depuis le {dDate(u.proAt)}</b> : <form action={proAction} className="form" style={{ gap: 8 }}>
          {provs.length > 1 ? provs.map((p, i) => <label className="fl" key={p}><input type="radio" name="method" value={p} defaultChecked={!i} />{PROVIDERS[p]}</label>) : <input type="hidden" name="method" value={provs[0] || ''} />}
          <label className="fl"><input type="checkbox" name="ok" value="1" required /><span>J&apos;accepte la <Link href="/legal/commissions" style={{ color: 'var(--gd)', textDecoration: 'underline' }}>politique de commissions</Link>.</span></label>
          <Submit>Payer {fmt(plan.partnerFee)} FCFA</Submit></form>}</div>}
    </div></>;
}
