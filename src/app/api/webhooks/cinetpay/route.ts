import { NextResponse, type NextRequest } from 'next/server';
import { confirmPayment } from '@/server/payments';
export async function POST(req: NextRequest) {
  const form = await req.formData().catch(() => null);
  const tx = form?.get('cpm_trans_id') || (await req.json().catch(() => ({})))?.cpm_trans_id;
  if (tx) await confirmPayment(String(tx));                      // re-vérifié via /v2/payment/check
  return NextResponse.json({ ok: true });
}
export async function GET() { return NextResponse.json({ ok: true }); }
