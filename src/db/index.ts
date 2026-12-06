import { drizzle as drizzlePg, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

export type DB = PostgresJsDatabase<typeof schema>;
const g = globalThis as unknown as { __dvdb?: DB; __dvpg?: unknown };

function create(): DB {
  const url = process.env.DATABASE_URL || '';
  if (!url) throw new Error('DATABASE_URL manquante : renseignez-la dans le fichier .env');
  if (url.startsWith('pglite:')) {
    // Base embarquée pour le développement local et les tests (aucun serveur PostgreSQL requis).
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { PGlite } = require('@electric-sql/pglite');
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { drizzle } = require('drizzle-orm/pglite');
    const dir = url.slice('pglite:'.length) || undefined;
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    if (dir) require('node:fs').mkdirSync(dir, { recursive: true });
    const client = new PGlite(dir);
    g.__dvpg = client;
    return drizzle(client, { schema }) as unknown as DB;
  }
  const client = postgres(url, { max: process.env.NODE_ENV === 'production' ? 5 : 10, prepare: false });
  return drizzlePg(client, { schema });
}

export function getDb(): DB {
  if (!g.__dvdb) g.__dvdb = create();
  return g.__dvdb;
}
export const db = new Proxy({} as DB, { get: (_t, p) => (getDb() as never)[p as never] });
export { schema };
