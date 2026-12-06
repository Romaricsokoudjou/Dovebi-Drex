import { eq } from 'drizzle-orm';
import { db, schema } from '@/db';
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[a-f0-9]{24}$/.test(id)) return new Response('Introuvable', { status: 404 });
  const [m] = await db.select().from(schema.media).where(eq(schema.media.id, id));
  if (!m) return new Response('Introuvable', { status: 404 });
  return new Response(Buffer.from(m.data, 'base64'), { headers: { 'Content-Type': m.mime, 'Cache-Control': 'public, max-age=31536000, immutable', 'Content-Security-Policy': "default-src 'none'", 'X-Content-Type-Options': 'nosniff' } });
}
