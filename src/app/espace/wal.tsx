import { PT, RATE_XAF } from '@/lib/shared';
export function WalletCard({ w, local, week }: { w: { pendingCents: number; cashCents: number; reservedCents: number; earnedCents: number }; local: (c: number) => string; week: number }) {
  return <div className="wal"><small>Solde disponible</small><span className="bal">{local(w.cashCents)}</span><small>{PT(w.cashCents)} · 1 PT = 1 $ = {RATE_XAF} FCFA{w.reservedCents ? ` · ${local(w.reservedCents)} réservés pour un retrait` : ''}</small>
    <div className="wal-row"><div><small>Cette semaine</small><b>{PT(week)}</b></div><div><small>En attente</small><b>{PT(w.pendingCents)}</b></div><div><small>Depuis le début</small><b>{PT(w.earnedCents)}</b></div></div></div>;
}
