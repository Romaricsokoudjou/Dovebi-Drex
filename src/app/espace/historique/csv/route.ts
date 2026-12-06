import { desc } from 'drizzle-orm';
import { db, schema } from '@/db';
import { currentUser } from '@/server/auth';
import { histWhere } from '../hist';
export async function GET(req: Request) {
  const u = await currentUser(); if (!u) return new Response('Non connecté', { status: 401 });
  const sp = Object.fromEntries(new URL(req.url).searchParams);
  const rows = await db.select().from(schema.ledger).where(histWhere(u.id, sp)).orderBy(desc(schema.ledger.id)).limit(5000);
  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = ['Date;Type;Référence;Description;Montant;Unité;Statut', ...rows.map(r => [new Date(r.createdAt).toISOString().replace('T', ' ').slice(0, 16), r.type, r.ref, r.description, (r.amountCents / 100).toFixed(2).replace('.', ','), r.unit === 'usd' ? 'USD' : 'PT', r.status].map(esc).join(';'))].join('\r\n');
  return new Response('\uFEFF' + csv, { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="dolvebi-historique-${u.code}.csv"` } });
}
