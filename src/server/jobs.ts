import { releaseDue, weeklyCloseAll } from './finance';
import { audit } from './audit';
/** Tâches périodiques : validation des points après livraison, puis clôture hebdomadaire (lundi 00 h UTC). */
export async function runJobs() {
  const released = await releaseDue(); if (released) await audit(null, 'Validation automatique des points', '', { n: released });
  const closed = await weeklyCloseAll(); if (closed) await audit(null, 'Clôture hebdomadaire', '', { portefeuilles: closed });
  return { released, closed };
}
