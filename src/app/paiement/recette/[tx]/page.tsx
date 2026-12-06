import { notFound } from 'next/navigation';
import { eq } from 'drizzle-orm';
import { db, schema } from '@/db';
import { sandbox } from '@/server/payments';
import { Submit } from '@/components/client';
import { simulatePaymentAction } from '../../../actions';
import { fcfa, PROVIDERS } from '@/lib/shared';
export default async function Recette({ params }: { params: Promise<{ tx: string }> }) {
  if (!sandbox()) notFound();
  const tx = decodeURIComponent((await params).tx), [p] = await db.select().from(schema.payments).where(eq(schema.payments.txRef, tx)); if (!p) notFound();
  return <div className="pg" style={{ maxWidth: 520 }}><div className="cl" style={{ padding: 24, display: 'grid', gap: 12 }}><h1>Paiement de recette</h1>
    <p className="mut">Environnement de test : aucun prestataire n&apos;est appelé. En production, le client est redirigé vers {PROVIDERS[p.provider]}.</p>
    <p>Montant : <b>{fcfa(p.amountXaf)}</b> · Transaction {p.txRef}</p>
    <form action={simulatePaymentAction}><input type="hidden" name="tx" value={tx} /><Submit className="btn pri full">Simuler un paiement réussi</Submit></form></div></div>;
}
