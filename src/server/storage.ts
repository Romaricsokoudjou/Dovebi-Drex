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
export async function saveImage(file: File | null, opts: SaveOpts): Promise<string> {
  if (!file || typeof file === 'string' || !file.size) throw new UploadError('Choisissez une image.');
  if (file.size > MAX_IN) throw new UploadError('Image trop lourde (5 Mo au maximum).');
  return saveBytes(Buffer.from(await file.arrayBuffer()), opts);
}
type SaveOpts = { owner: string; folder: 'avatars' | 'produits' | 'rayons'; size: number; square?: boolean };

/** Récupère une photo à partir d'un lien https (fiche fabricant, banque d'images…) et l'enregistre chez Dolvebi. */
export async function importImageUrl(url: string, opts: SaveOpts): Promise<string> {
  if (!/^https:\/\/\S+$/.test(url)) throw new UploadError('Lien d\'image invalide (https uniquement).');
  const r = await fetch(url, { headers: { Accept: 'image/webp,image/jpeg,image/png,*/*;q=0.5', 'User-Agent': 'Mozilla/5.0 (compatible; DolvebiCatalogue/1.0)' }, redirect: 'follow' }).catch(() => null);
  if (!r || !r.ok) throw new UploadError('Image inaccessible à ce lien.');
  const b = Buffer.from(await r.arrayBuffer());
  if (b.length > MAX_IN) throw new UploadError('Image trop lourde (5 Mo au maximum).');
  return saveBytes(b, opts);
}

async function saveBytes(raw: Buffer, opts: SaveOpts): Promise<string> {
  const mime0 = sniff(raw);
  if (!mime0) throw new UploadError('Format non accepté : JPEG, PNG ou WebP uniquement.');
  let out: Buffer = raw, mime = mime0;
  let sharp: typeof import('sharp') | null = null;
  try { sharp = (await import('sharp')).default as unknown as typeof import('sharp'); } catch { sharp = null; }   // indisponible sur Cloudflare Workers : l'image est conservée telle quelle
  if (sharp) {
    try {
      const img = (sharp as unknown as (b: Buffer, o: object) => import('sharp').Sharp)(raw, { limitInputPixels: 40_000_000 }).rotate();
      out = await (opts.square ? img.resize(opts.size, opts.size, { fit: 'cover' }) : img.resize(opts.size, opts.size, { fit: 'inside', withoutEnlargement: true })).webp({ quality: 82 }).toBuffer();
      mime = 'image/webp';
    } catch { throw new UploadError('Image illisible ou endommagée.'); }
  } else if (raw.length > 2.5 * 1024 * 1024) throw new UploadError('Image trop lourde : 2,5 Mo au maximum (réduisez-la avant l\'envoi).');

  if (cloudReady()) {
    const ts = Math.floor(Date.now() / 1000), folder = 'dolvebi/' + opts.folder;
    const signature = createHash('sha1').update(`folder=${folder}&timestamp=${ts}${process.env.CLOUDINARY_API_SECRET}`).digest('hex');
    const body = new FormData();
    body.set('file', `data:${mime};base64,` + out.toString('base64'));
    body.set('api_key', process.env.CLOUDINARY_API_KEY!); body.set('timestamp', String(ts)); body.set('folder', folder); body.set('signature', signature);
    const r = await fetch(`https://api.cloudinary.com/v1_1/${process.env.CLOUDINARY_CLOUD_NAME}/image/upload`, { method: 'POST', body });
    const j = await r.json().catch(() => ({})) as { secure_url?: string };
    if (!r.ok || !j.secure_url) throw new UploadError('Le service de stockage a refusé l\'image. Réessayez.');
    return j.secure_url;
  }
  const id = randomBytes(12).toString('hex');
  await db.insert(schema.media).values({ id, mime, data: out.toString('base64'), bytes: out.length, ownerId: opts.owner });
  return `/api/media/${id}`;
}

export async function dropLocal(url: string | null | undefined) {
  const m = url?.match(/^\/api\/media\/([a-f0-9]{24})$/);
  if (m) await db.delete(schema.media).where(eq(schema.media.id, m[1]));
}
export const isImageUrl = (s: string) => /^https:\/\/\S+$/.test(s) || /^\/api\/media\/[a-f0-9]{24}$/.test(s) || /^\/img\/[\w\-/.]+$/.test(s);
