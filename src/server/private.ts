import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { db, schema } from '@/db';
import { UploadError } from './storage';

/* Pièces sensibles (identité, registre de commerce) : chiffrées en AES-256-GCM avant d'être
   enregistrées, jamais servies publiquement. Clé : FILES_KEY, ou dérivée de AUTH_SECRET. */
const KEY = () => createHash('sha256').update(process.env.FILES_KEY || `${process.env.AUTH_SECRET || ''}:pieces-privees`).digest();
const MAX = 10 * 1024 * 1024;

function sniff(b: Buffer): string | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP') return 'image/webp';
  if (b.subarray(0, 5).toString('latin1') === '%PDF-') return 'application/pdf';
  if (b.subarray(4, 12).toString('latin1').startsWith('ftyp')) return 'image/heic';
  return null;
}

export async function savePrivate(file: File | null, owner: string, purpose: 'kyc' | 'registre', allowPdf: boolean): Promise<string> {
  if (!file || typeof file === 'string' || !file.size) throw new UploadError('Ajoutez le document.');
  if (file.size > MAX) throw new UploadError('Fichier trop lourd (10 Mo au maximum).');
  let raw = Buffer.from(await file.arrayBuffer()), mime = sniff(raw);
  if (!mime || (mime === 'application/pdf' && !allowPdf)) throw new UploadError(allowPdf ? 'Format accepté : PDF ou photo (JPEG, PNG, WebP).' : 'Format accepté : photo (JPEG, PNG, WebP).');
  if (mime !== 'application/pdf') {
    try {
      const sharp = (await import('sharp')).default;
      raw = Buffer.from(await sharp(raw, { limitInputPixels: 60_000_000 }).rotate().resize(2200, 2200, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 86 }).toBuffer());
      mime = 'image/jpeg';
    } catch { throw new UploadError('Image illisible : reprenez la photo.'); }
  }
  const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', KEY(), iv), enc = Buffer.concat([c.update(raw), c.final()]);
  const id = randomBytes(16).toString('hex');
  await db.insert(schema.privateFiles).values({ id, ownerId: owner, purpose, mime, name: (file.name || '').slice(0, 120), iv: iv.toString('base64'), tag: c.getAuthTag().toString('base64'), data: enc.toString('base64'), bytes: raw.length });
  return id;
}
export async function readPrivate(id: string) {
  if (!/^[a-f0-9]{32}$/.test(id)) return null;
  const [f] = await db.select().from(schema.privateFiles).where(eq(schema.privateFiles.id, id)); if (!f) return null;
  const d = createDecipheriv('aes-256-gcm', KEY(), Buffer.from(f.iv, 'base64')); d.setAuthTag(Buffer.from(f.tag, 'base64'));
  return { ...f, body: Buffer.concat([d.update(Buffer.from(f.data, 'base64')), d.final()]) };
}
export async function dropPrivate(id: string | null | undefined) { if (id) await db.delete(schema.privateFiles).where(eq(schema.privateFiles.id, id)); }
