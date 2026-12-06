import { createHash, randomBytes } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { db, schema } from '@/db';

/* Stockage des images : Cloudinary si configuré (CLOUDINARY_CLOUD_NAME / _API_KEY / _API_SECRET),
   sinon la table « media » de PostgreSQL, servie par /api/media/[id]. */
export class UploadError extends Error {}
const MAX_IN = 5 * 1024 * 1024;

function sniff(b: Buffer): string | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP') return 'image/webp';
  return null;
}

export const cloudReady = () => !!(process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET);

/** Valide, recadre (carré pour un avatar) et convertit en WebP, puis enregistre. Renvoie l'URL publique. */
export async function saveImage(file: File | null, opts: { owner: string; folder: 'avatars' | 'produits' | 'rayons'; size: number; square?: boolean }): Promise<string> {
  if (!file || typeof file === 'string' || !file.size) throw new UploadError('Choisissez une image.');
  if (file.size > MAX_IN) throw new UploadError('Image trop lourde (5 Mo au maximum).');
  const raw = Buffer.from(await file.arrayBuffer());
  if (!sniff(raw)) throw new UploadError('Format non accepté : JPEG, PNG ou WebP uniquement.');
  let out: Buffer;
  try {
    const sharp = (await import('sharp')).default;
    const img = sharp(raw, { limitInputPixels: 40_000_000 }).rotate();
    out = await (opts.square ? img.resize(opts.size, opts.size, { fit: 'cover' }) : img.resize(opts.size, opts.size, { fit: 'inside', withoutEnlargement: true })).webp({ quality: 82 }).toBuffer();
  } catch { throw new UploadError('Image illisible ou endommagée.'); }

  if (cloudReady()) {
    const ts = Math.floor(Date.now() / 1000), folder = 'dolvebi/' + opts.folder;
    const signature = createHash('sha1').update(`folder=${folder}&timestamp=${ts}${process.env.CLOUDINARY_API_SECRET}`).digest('hex');
    const body = new FormData();
    body.set('file', 'data:image/webp;base64,' + out.toString('base64'));
    body.set('api_key', process.env.CLOUDINARY_API_KEY!); body.set('timestamp', String(ts)); body.set('folder', folder); body.set('signature', signature);
    const r = await fetch(`https://api.cloudinary.com/v1_1/${process.env.CLOUDINARY_CLOUD_NAME}/image/upload`, { method: 'POST', body });
    const j = await r.json().catch(() => ({})) as { secure_url?: string };
    if (!r.ok || !j.secure_url) throw new UploadError('Le service de stockage a refusé l\'image. Réessayez.');
    return j.secure_url;
  }
  const id = randomBytes(12).toString('hex');
  await db.insert(schema.media).values({ id, mime: 'image/webp', data: out.toString('base64'), bytes: out.length, ownerId: opts.owner });
  return `/api/media/${id}`;
}

export async function dropLocal(url: string | null | undefined) {
  const m = url?.match(/^\/api\/media\/([a-f0-9]{24})$/);
  if (m) await db.delete(schema.media).where(eq(schema.media.id, m[1]));
}
export const isImageUrl = (s: string) => /^https:\/\/\S+$/.test(s) || /^\/api\/media\/[a-f0-9]{24}$/.test(s) || /^\/img\/[\w\-/.]+$/.test(s);
