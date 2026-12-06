import { currentUser, can } from '@/server/auth';
import { readPrivate } from '@/server/private';
import { audit } from '@/server/audit';
/* Pièce privée : visible par son propriétaire et par l'équipe habilitée uniquement. Chaque consultation par l'équipe est journalisée. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const u = await currentUser(); if (!u) return new Response('Non autorisé', { status: 401 });
  const f = await readPrivate((await params).id); if (!f) return new Response('Introuvable', { status: 404 });
  const staff = can(u, 'members.view');
  if (f.ownerId !== u.id && !staff) return new Response('Non autorisé', { status: 403 });
  if (f.ownerId !== u.id) await audit(u.id, 'Consultation de pièce privée', f.ownerId, { purpose: f.purpose, file: f.id });
  return new Response(new Uint8Array(f.body), { headers: { 'Content-Type': f.mime, 'Cache-Control': 'private, no-store', 'Content-Disposition': `inline; filename="${f.purpose}-${f.id.slice(0, 6)}${f.mime === 'application/pdf' ? '.pdf' : '.jpg'}"`, 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox" } });
}
