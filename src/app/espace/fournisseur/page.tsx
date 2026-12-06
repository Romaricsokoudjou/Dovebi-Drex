import { eq } from 'drizzle-orm';
import { db, schema } from '@/db';
import { Notice, PageTitle, dDate } from '@/components/ui';
import { Submit } from '@/components/client';
import { PhoneField } from '@/components/fields';
import { supplierAction } from '../../actions';
import { me } from '../data';
export default async function Fournisseur({ searchParams }: { searchParams: Promise<{ ok?: string; e?: string }> }) {
  const { u } = await me(); const [s] = await db.select().from(schema.suppliers).where(eq(schema.suppliers.userId, u.id));
  const recap = s ? <div className="cl" style={{ padding: 18, display: 'grid', gap: 6, margin: '14px 0' }}><b>{s.shop}</b><small className="mut">RC n° {s.rccm} · NIF {s.nif} · {s.city}, {s.country}</small><small className="mut">Demande envoyée le {dDate(s.submittedAt)}</small><a className="rc-file" href={`/api/prive/${s.docId}`} target="_blank" rel="noopener">Registre de commerce envoyé</a></div> : null;
  return <><PageTitle t="Fournisseur" /><Notice sp={await searchParams} />
    <div className="prose" style={{ maxWidth: 760 }}><p>Commerçant, importateur ou fabricant ? Devenez <b>Fournisseur Dolvebi</b> : vous exposez vos produits, nous nous occupons du reste (vitrine, paiement sécurisé, réseau de distributeurs, quittances, suivi). Dolvebi prélève <b>10 % sur chaque vente réalisée</b> par la plateforme, sans frais d&apos;inscription.</p>
      <p className="mut" style={{ fontSize: 14 }}>Conditions : être distributeur Dolvebi et disposer d&apos;un <b>NIF</b> et d&apos;un <b>registre de commerce</b>. Tant que l&apos;administration n&apos;a pas validé la demande, votre compte reste un compte distributeur.</p></div>
    {s?.status === 'valide' ? <><div className="notice ok">Vous êtes Fournisseur Dolvebi. Notre équipe vous contacte pour publier vos produits dans les rayons.</div>{recap}</>
      : s?.status === 'en_attente' ? <><div className="notice">Votre demande est en cours de vérification par l&apos;administration.</div>{recap}</>
      : <form className="form cl" action={supplierAction} style={{ padding: 18, maxWidth: 760 }}>
        {s?.status === 'refuse' ? <div className="notice ko">Votre demande n&apos;a pas été acceptée{s.note ? ` : ${s.note}` : '.'} Vous pouvez la corriger et l&apos;envoyer de nouveau.</div> : null}
        <h3>Demande d&apos;option Fournisseur</h3>
        <div className="g2"><label>Raison sociale<input name="shop" required maxLength={120} defaultValue={s?.shop} /></label><label>Numéro du registre de commerce<input name="rccm" required maxLength={60} defaultValue={s?.rccm} /></label></div>
        <label>NIF (numéro d&apos;identification fiscale)<input name="nif" required maxLength={40} defaultValue={s?.nif} /></label>
        <div className="g2"><label>Pays<input name="country" required maxLength={60} defaultValue={s?.country || u.country} /></label><label>Ville<input name="city" required maxLength={60} defaultValue={s?.city} /></label></div>
        <div className="g2"><PhoneField name="phone" label="Téléphone professionnel" value={s?.phone || u.phone} country={u.country} /><label>Produits proposés<input name="products" required maxLength={200} defaultValue={s?.products} placeholder="Ex. accessoires téléphones" /></label></div>
        <div className="rc-up"><b>Registre de commerce</b><small className="mut">En PDF, ou photographié directement avec votre téléphone (10 Mo au maximum). Le document est chiffré et réservé à la vérification.</small>
          <input type="file" name="doc" accept="application/pdf,image/*" required /></div>
        <label className="chk"><input type="checkbox" name="ok" required /> Je certifie que les informations et le document fournis sont exacts et à jour.</label>
        <Submit className="btn pri">Envoyer ma demande</Submit></form>}
  </>;
}
