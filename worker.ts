/* Point d'entrée Cloudflare : le site (OpenNext) et la tâche planifiée toutes les 15 minutes. */
// @ts-expect-error : fichier généré par « opennextjs-cloudflare build »
import handler from './.open-next/worker.js';
type Env = { CRON_SECRET?: string; AUTH_SECRET?: string; APP_URL?: string };
async function cronToken(env: Env) {
  if (env.CRON_SECRET) return env.CRON_SECRET;
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(env.AUTH_SECRET || ''), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const s = await crypto.subtle.sign('HMAC', k, new TextEncoder().encode('dolvebi-cron'));
  return [...new Uint8Array(s)].map(b => b.toString(16).padStart(2, '0')).join('');
}
export default {
  fetch: handler.fetch,
  async scheduled(_c: unknown, env: Env, ctx: { waitUntil(p: Promise<unknown>): void }) {
    ctx.waitUntil((async () => {
      const req = new Request(`${env.APP_URL || 'https://dolvebi.internal'}/api/cron/liberer`, { headers: { authorization: `Bearer ${await cronToken(env)}` } });
      const r: Response = await handler.fetch(req, env, ctx);
      console.log('[jobs]', r.status, await r.text());
    })().catch((e: unknown) => console.error('[jobs]', e)));
  },
};
