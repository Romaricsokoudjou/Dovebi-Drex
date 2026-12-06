import { Empty, Icon, dTime } from '@/components/ui';
import { PT } from '@/lib/shared';
import { LABEL } from './data';
type E = { id: number; type: string; unit: string; amountCents: number; status: string; ref: string; description: string; createdAt: Date };
export function LedgerList({ list, local }: { list: E[]; local: (c: number) => string }) {
  if (!list.length) return <Empty icon="i-clock" title="Aucune opération pour le moment" text="Vos ventes, clôtures, transferts et retraits apparaîtront ici." />;
  return <div className="list">{list.map(e => <div className="row" key={e.id}><span className="ri"><Icon id={e.amountCents >= 0 ? 'i-plus' : 'i-minus'} /></span>
    <span className="rt"><b>{LABEL[e.type] || e.type}</b><small>{e.description} · {e.ref} · {dTime(e.createdAt)}</small></span>
    <span className={e.amountCents >= 0 ? 'amt-p' : 'amt-m'}>{e.amountCents >= 0 ? '+' : '−'}{e.unit === 'usd' ? local(Math.abs(e.amountCents)) : PT(Math.abs(e.amountCents))}</span>
    {e.status !== 'effectue' ? <span className={'pill-st ' + (e.status === 'en_attente' ? 'wait' : /annul|refus/.test(e.status) ? 'ko' : '')}>{e.status.replace('_', ' ')}</span> : null}</div>)}</div>;
}
