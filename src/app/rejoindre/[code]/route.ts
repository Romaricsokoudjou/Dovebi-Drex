import { NextResponse, type NextRequest } from 'next/server';
import { baseUrl } from '@/server/util';
export async function GET(_req: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  const c = (await params).code.toUpperCase(), res = NextResponse.redirect(`${baseUrl()}/inscription`);
  if (/^DRE[A-Z0-9]{5}$/.test(c)) res.cookies.set('dv_sponsor', c, { path: '/', maxAge: 30 * 86400, sameSite: 'lax' });
  return res;
}
