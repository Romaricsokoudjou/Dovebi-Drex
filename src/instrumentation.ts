/* Planificateur interne : sur un serveur Node permanent (Railway), les tâches tournent toutes les 15 minutes
   sans service externe. Désactivable avec DISABLE_INTERNAL_CRON=1 si un cron externe appelle /api/cron/liberer. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs' || process.env.DISABLE_INTERNAL_CRON === '1' || process.env.NODE_ENV !== 'production') return;
  if (typeof navigator !== 'undefined' && navigator.userAgent === 'Cloudflare-Workers') return;   // Cloudflare : tâche planifiée native (worker.ts)
  const { runJobs } = await import('./server/jobs');
  const tick = () => runJobs().catch(e => console.error('[jobs]', e));
  setTimeout(tick, 20_000); setInterval(tick, 15 * 60_000);
}
