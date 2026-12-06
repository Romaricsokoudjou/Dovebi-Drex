import type { ReactNode } from 'react';
import type { Fmt } from '@/components/ui';
import { Icon } from '@/components/ui';
type Q = { L: { q: number }[]; sub: number; disc: number; pdisc: number; promo: { code: string; percent: number } | null; fee: number; total: number };
export function Summary({ q, m, zone, children, remise }: { q: Q; m: Fmt; zone: string; children?: ReactNode; remise?: number }) {
  return <aside className="sum"><h3>Récapitulatif</h3>
    <div className="ln"><span>Sous-total ({q.L.reduce((a, l) => a + l.q, 0)} articles)</span><b>{m(q.sub)}</b></div>
    {q.disc ? <div className="ln disc"><span>Remise automatique{remise ? ` ${remise} %` : ''}</span><b>−{m(q.disc)}</b></div> : null}
    {q.pdisc ? <div className="ln disc"><span>Code {q.promo?.code} (−{q.promo?.percent} %)</span><b>−{m(q.pdisc)}</b></div> : null}
    <div className="ln"><span>Livraison · {zone}</span><b>{q.fee ? m(q.fee) : 'Offerte'}</b></div>
    <div className="ln tot"><span>Total</span><b>{m(q.total)}</b></div>{children}</aside>;
}
export const Steps = ({ n }: { n: number }) => <div className="steps">{['Panier', 'Coordonnées et paiement', 'Quittance'].map((s, i) => <span key={s} style={{ display: 'contents' }}>{i ? <Icon id="i-chev" /> : null}<span className={i + 1 <= n ? 'on' : ''}><b>{i + 1}</b>{s}</span></span>)}</div>;
