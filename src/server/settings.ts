import { eq } from 'drizzle-orm';
import { db, schema } from '@/db';
import { cache } from 'react';
import { DEFAULT_CAMPAIGN, DEFAULT_PLAN, DEFAULT_SITE, campaignLive, type Campaign, type Plan, type Site } from '@/lib/shared';

type DB = typeof db;
async function get<T>(key: string, def: T, d: DB = db): Promise<T> {
  const r = await d.select().from(schema.settings).where(eq(schema.settings.key, key));
  return r[0] ? { ...def, ...(r[0].value as object) } as T : def;
}
export const getSite = (d?: DB) => get<Site>('site', DEFAULT_SITE, d);
export const getPlan = (d?: DB) => get<Plan>('plan', DEFAULT_PLAN, d);
export const getStats = (d?: DB) => get<{ totalCents: number }>('stats', { totalCents: 0 }, d);
export async function setSetting(key: string, value: unknown, d: DB = db) {
  await d.insert(schema.settings).values({ key, value }).onConflictDoUpdate({ target: schema.settings.key, set: { value } });
}

export const getCampaign = cache(async () => get<Campaign>('campaign', DEFAULT_CAMPAIGN));
export const liveCampaign = cache(async () => { const c = await getCampaign(); return campaignLive(c) ? c : null; });
