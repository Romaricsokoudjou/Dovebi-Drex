import { NextResponse, type NextRequest } from 'next/server';
import { eq } from 'drizzle-orm';
import { db, schema } from '@/db';
import { confirmPayment } from '@/server/payments';
import { baseUrl } from '@/server/util';
export const dynamic = 'force-dynamic';
export async function GET(req: NextRequest) {
  const tx = req.nextUrl.searchParams.get('tx') || req.nextUrl.searchParams.get('tx_ref') || '';
  const [p] = await db.select().from(schema.payments).where(eq(schema.payments.txRef, tx));
  if (!p) return NextResponse.redirect(baseUrl() + '/');
  const r = await confirmPayment(tx, { hint: req.nextUrl.searchParams.get('session_id') || undefined });
  const msg = r.ok ? 'ok=' + encodeURIComponent('Paiement confirmé. Votre quittance vous a été envoyée par e-mail.') : 'e=' + encodeURIComponent('Paiement non confirmé pour le moment. Si vous avez été débité, la confirmation arrivera automatiquement.');
  return NextResponse.redirect(`${baseUrl()}/commande/${p.orderId}?${msg}`);
}
