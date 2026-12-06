import crypto from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { runJobs } from '@/server/jobs';
import { safeEq } from '@/server/util';
export const dynamic = 'force-dynamic';
/* Jeton attendu : CRON_SECRET s'il est défini, sinon dérivé de AUTH_SECRET (calculé de la même façon par worker.ts). */
const expected = () => process.env.CRON_SECRET || crypto.createHmac('sha256', process.env.AUTH_SECRET || '').update('dolvebi-cron').digest('hex');
export async function GET(req: NextRequest) {
  const got = (req.headers.get('authorization') || '').replace(/^Bearer /, '');
  if (!process.env.AUTH_SECRET || !got || !safeEq(got, expected())) return new NextResponse('non autorisé', { status: 401 });
  return NextResponse.json(await runJobs());
}
