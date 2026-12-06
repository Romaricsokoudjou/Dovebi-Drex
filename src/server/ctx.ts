import { getTree } from './catalog';
import { getSite, getPlan, getStats } from './settings';
import { currentUser } from './auth';
import { moneyFmt, getCur } from '@/components/ui';
import { CURRENCIES, DEFAULT_RATES } from '@/lib/shared';

export async function ctx() {
  const [tree, site, plan, stats, user, cur] = await Promise.all([getTree(), getSite(), getPlan(), getStats(), currentUser(), getCur()]);
  const m = await moneyFmt(DEFAULT_RATES);
  return { tree, site, plan, stats, user, cur, zone: cur, m, rate: DEFAULT_RATES[cur] || 1, sym: CURRENCIES[cur].label, dec: CURRENCIES[cur].dec };
}
