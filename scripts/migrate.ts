import 'dotenv/config';
import { getDb } from '../src/db';

async function main() {
  const url = process.env.DATABASE_URL || '';
  const db = getDb();
  if (url.startsWith('pglite:')) {
    const { migrate } = await import('drizzle-orm/pglite/migrator');
    await migrate(db as never, { migrationsFolder: './drizzle' });
  } else {
    const { migrate } = await import('drizzle-orm/postgres-js/migrator');
    await migrate(db, { migrationsFolder: './drizzle' });
  }
  console.log('Migrations appliquées.');
  process.exit(0);
}
main().catch(e => { console.error(e); process.exit(1); });
