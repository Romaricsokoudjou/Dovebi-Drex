import { drizzle as drizzlePg, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

export type DB = PostgresJsDatabase<typeof schema>;
/* Drizzle laisse passer les dates telles quelles vers postgres-js : une date placée dans une requête sql`…`
   doit être convertie en texte ISO, sinon l'envoi échoue. */
function pg(url: string, o: postgres.Options<Record<string, never>>) {
  const c = postgres(url, o), d = drizzlePg(c, { schema }), s = c.options.serializers as Record<number, (x: unknown) => unknown>;
  for (const t of [1082, 1083, 1114, 1184, 1266]) { const prev = s[t]; s[t] = (x: unknown) => x instanceof Date ? x.toISOString() : prev ? prev(x) : x; }
  return { c, d };
}
const g = globalThis as unknown as { __dvdb?: DB; __dvpg?: unknown };

function create(): DB {
  const url = process.env.DATABASE_URL || '';
  if (!url) throw new Error('DATABASE_URL manquante : renseignez-la dans le fichier .env');
  if (url.startsWith('pglite:')) {
    // Base embarquée pour le développement local et les tests (aucun serveur PostgreSQL requis).
    // Chargement indirect : ces modules ne sont jamais embarqués dans la version Cloudflare.
    const req = eval('require') as NodeRequire;
    const { PGlite } = req('@electric-sql/pglite');
    const { drizzle } = req('drizzle-orm/pglite');
    const dir = url.slice('pglite:'.length) || undefined;
    if (dir) req('node:fs').mkdirSync(dir, { recursive: true });
    const client = new PGlite(dir);
    g.__dvpg = client;
    return drizzle(client, { schema }) as unknown as DB;
  }
  return pg(url, { max: process.env.NODE_ENV === 'production' ? 5 : 10, prepare: false }).d;
}

/* Sur Cloudflare Workers, une connexion ne peut pas servir à deux requêtes : on en ouvre une par requête
   (rattachée au contexte de la requête) et on la referme une fois la réponse envoyée. */
const onWorkers = () => typeof navigator !== 'undefined' && navigator.userAgent === 'Cloudflare-Workers';
const perRequest = new WeakMap<object, DB>();
type CfCtx = { ctx?: { waitUntil(p: Promise<unknown>): void } };
export function getDb(): DB {
  if (onWorkers()) {
    const sym = Symbol.for('__cloudflare-context__'), c = (globalThis as unknown as Record<symbol, CfCtx | undefined>)[sym];
    const key = c?.ctx;
    if (key) {
      let d = perRequest.get(key);
      if (!d) {
        const { c: client, d: db1 } = pg(process.env.DATABASE_URL || '', { max: 3, prepare: false, idle_timeout: 5 });
        d = db1; perRequest.set(key, d);
        key.waitUntil(new Promise(r => setTimeout(r, 20_000)).then(() => client.end({ timeout: 2 })).catch(() => {}));
      }
      return d;
    }
  }
  if (!g.__dvdb) g.__dvdb = create();
  return g.__dvdb;
}
export const db = new Proxy({} as DB, { get: (_t, p) => (getDb() as never)[p as never] });
export { schema };
