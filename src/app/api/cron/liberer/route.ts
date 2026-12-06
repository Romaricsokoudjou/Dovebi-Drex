import { NextResponse, type NextRequest } from 'next/server';
import { runJobs } from '@/server/jobs';
export const dynamic = 'force-dynamic';
export async function GET(req: NextRequest) {
  if (!process.env.CRON_SECRET || req.headers.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`) return new NextResponse('non autorisé', { status: 401 });
  return NextResponse.json(await runJobs());
}
