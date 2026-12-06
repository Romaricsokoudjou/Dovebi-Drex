import { eq } from 'drizzle-orm';
import { db, schema } from '@/db';
import { Icon, Notice, PageTitle, dDate } from '@/components/ui';
import { Submit } from '@/components/client';
import { kycState } from '@/components/kycwarn';
import { ID_TYPES } from '@/lib/shared';
import { kycAction } from '../../actions';
import { KycShots } from './shots';
import { me } from '../data';
const LAB: Record<string, [string, string]> = { en_attente: ['wait', 'En cours de vérification'], valide: ['ok', 'Identité vérifiée'], refuse: ['ko', 'Refusée'], expire: ['ko', 'Pièce expirée'] };
export default async function Identite({ searchParams }: { searchParams: Promise<{ ok?: string; e?: string }> }) {
  const { u } = await me(); const [k] = await db.select().from(schema.kyc).where(eq(schema.kyc.userId, u.id)); const st = kycState(k);
  const today = new Date().toISOString().slice(0, 10);
  return <><PageTitle t="Vérification d'identité" /><Notice sp={await searchParams} />
    <div className="cl kyc-intro"><span className="ci"><Icon id="i-user" /></span><div><b>Pourquoi cette vérification ?</b><p>Pour percevoir vos commissions (conversion, transfert et retrait), une pièce officielle en cours de validité est obligatoire : carte nationale d&apos;identité, passeport ou permis de conduire. Les images sont chiffrées, utilisées <b>uniquement</b> pour cette vérification et consultables seulement par l&apos;équipe habilitée de Dolvebi.</p></div></div>
    {k && st ? <div className="cl" style={{ padding: 18, display: 'grid', gap: 8, marginBottom: 14 }}><div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}><b>{ID_TYPES[k.docType]}</b><span className={'pill-st ' + LAB[st][0]}>{LAB[st][1]}</span></div>
      <small className="mut">N° {k.docNumber} · valable jusqu&apos;au {dDate(String(k.expiresOn) + 'T12:00:00Z')} · envoyée le {dDate(k.submittedAt)}</small>{st === 'refuse' && k.note ? <small>Motif : {k.note}</small> : null}</div> : null}
    {st === 'valide' ? <div className="notice ok">Votre identité est vérifiée : vos commissions peuvent être converties, transférées et retirées.</div>
      : st === 'en_attente' ? <div className="notice">Votre pièce est en cours de vérification par l&apos;administration.</div>
      : <form className="form cl" action={kycAction} style={{ padding: 18, maxWidth: 720 }}>
        {st === 'expire' ? <div className="notice ko">Votre pièce a expiré : envoyez une pièce en cours de validité.</div> : st === 'refuse' ? <div className="notice ko">Votre pièce n&apos;a pas été acceptée. Vous pouvez en envoyer une nouvelle.</div> : null}
        <h3>Ma pièce d&apos;identité</h3>
        <KycShots />
        <label>Numéro de la pièce<input name="number" required maxLength={40} autoComplete="off" /></label>
        <label>Date d&apos;expiration de la pièce<input name="expires" type="date" required min={today} /><small className="mut">Telle qu&apos;indiquée sur le document. Une pièce expirée n&apos;est pas acceptée.</small></label>
        <label className="chk"><input type="checkbox" name="ok" required /> Je certifie que cette pièce m&apos;appartient, qu&apos;elle est authentique et en cours de validité.</label>
        <Submit className="btn pri">Envoyer pour vérification</Submit></form>}
  </>;
}
