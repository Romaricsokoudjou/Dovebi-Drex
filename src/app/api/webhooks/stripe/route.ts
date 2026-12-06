import { NextResponse, type NextRequest } from 'next/server';
import { confirmPayment, stripeSignatureOk } from '@/server/payments';
export async function POST(req: NextRequest) {
  const payload = await req.text();
  if (!stripeSignatureOk(payload, req.headers.get('stripe-signature') || '')) return new NextResponse('signature invalide', { status: 400 });
  const ev = JSON.parse(payload);
  if (ev.type === 'checkout.session.completed') { const s = ev.data.object; if (s.client_reference_id) await confirmPayment(String(s.client_reference_id), { hint: s.id }); }
  return NextResponse.json({ received: true });
}
