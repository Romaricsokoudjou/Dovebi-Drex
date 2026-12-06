import { NextResponse, type NextRequest } from 'next/server';
import { confirmPayment } from '@/server/payments';
import { callbackToken } from '@/server/intouch';
import { safeEq } from '@/server/util';
/* Notification InTouch : acceptée uniquement avec le jeton signé que nous avons placé dans l'adresse de rappel. */
async function handle(req: NextRequest) {
  const u = new URL(req.url), tx = u.searchParams.get('tx') || '', t = u.searchParams.get('t') || '';
  if (!tx || !safeEq(callbackToken(tx), t)) return NextResponse.json({ ok: false }, { status: 403 });
  let data: Record<string, unknown> = Object.fromEntries(u.searchParams);
  if (req.method === 'POST') { const txt = await req.text(); try { data = { ...data, ...JSON.parse(txt) }; } catch { data = { ...data, ...Object.fromEntries(new URLSearchParams(txt)) }; } }
  if (data.idFromClient && String(data.idFromClient) !== tx) return NextResponse.json({ ok: false }, { status: 400 });
  await confirmPayment(tx, { hint: JSON.stringify({ status: data.status, amount: data.amount, idFromGU: data.idFromGU }) });
  return NextResponse.json({ ok: true });
}
export const POST = handle;
export const GET = handle;
