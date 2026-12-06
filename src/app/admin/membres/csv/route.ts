import { desc } from 'drizzle-orm';
import { db, schema } from '@/db';
import { can, currentUser } from '@/server/auth';
import { audit } from '@/server/audit';
/* Export des coordonnées clients et distributeurs (WhatsApp, téléphone, e-mail) pour l'équipe habilitée. */
export async function GET() {
  const u = await currentUser(); if (!can(u, 'members.view')) return new Response('Accès refusé', { status: 403 });
  const rows = await db.select().from(schema.users).orderBy(desc(schema.users.createdAt));
  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = ['Identifiant;Nom;E-mail;Téléphone;WhatsApp;Pays;Zone;Statut;Inscription', ...rows.map(r => [r.code, r.name, r.email, r.phone, r.whatsapp, r.country, r.currency, r.proAt ? 'Distributeur Pro' : r.partnerAt ? 'Distributeur' : 'Client', new Date(r.createdAt).toISOString().slice(0, 10)].map(esc).join(';'))].join('\r\n');
  await audit(u!.id, 'Export des contacts', `${rows.length} comptes`);
  return new Response('\uFEFF' + csv, { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': 'attachment; filename="dolvebi-contacts.csv"' } });
}
