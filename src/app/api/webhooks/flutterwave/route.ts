import { NextResponse, type NextRequest } from 'next/server';
import { confirmPayment } from '@/server/payments';
import { safeEq } from '@/server/util';
export async function POST(req: NextRequest) {
  const h = req.headers.get('verif-hash') || '', secret = process.env.FLW_WEBHOOK_HASH || '';
  if (!secret || !safeEq(h, secret)) return new NextResponse('signature invalide', { status: 401 });
  const body = await req.json().catch(() => null), tx = body?.data?.tx_ref || body?.txRef;
  if (tx) await confirmPayment(String(tx));                      // re-vérifié auprès de l'API Flutterwave
  return NextResponse.json({ ok: true });
}
