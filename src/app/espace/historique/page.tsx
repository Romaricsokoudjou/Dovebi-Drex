import Link from 'next/link';
import { desc } from 'drizzle-orm';
import { KINDS, histWhere } from './hist';
import { db, schema } from '@/db';
import { PageTitle, Icon } from '@/components/ui';
import { PT } from '@/lib/shared';
import { me } from '../data';
import { LedgerList } from '../ledger';
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
export default async function Historique({ searchParams }: { searchParams: Promise<{ t?: string; q?: string; m?: string }> }) {
  const { u, local } = await me(), sp = await searchParams;
  const list = await db.select().from(schema.ledger).where(histWhere(u.id, sp)).orderBy(desc(schema.ledger.id)).limit(600);
  const groups = new Map<string, typeof list>(); for (const e of list) { const d = new Date(e.createdAt), k = `${MOIS[d.getUTCMonth()]} ${d.getUTCFullYear()}`; if (!groups.has(k)) groups.set(k, []); groups.get(k)!.push(e); }
  const pts = list.filter(e => e.unit !== 'usd').reduce((a, e) => a + e.amountCents, 0), q = (o: Record<string, string | undefined>) => '?' + new URLSearchParams(Object.entries({ ...sp, ...o }).filter(([, v]) => v) as [string, string][]).toString();
  return <><PageTitle t="Historique" />
    <form className="hist-f" method="get"><input name="q" defaultValue={sp.q} placeholder="Référence, produit, membre…" /><input name="m" type="month" defaultValue={sp.m} />{sp.t ? <input type="hidden" name="t" value={sp.t} /> : null}<button className="btn">Filtrer</button>
      <a className="btn" href={`/espace/historique/csv${q({})}`}><Icon id="i-arrow" />CSV</a></form>
    <div className="chips hist-c"><Link className={'chip' + (!sp.t ? ' on' : '')} href={q({ t: undefined })}>Tout</Link>{Object.entries(KINDS).map(([k, [l]]) => <Link key={k} className={'chip' + (sp.t === k ? ' on' : '')} href={q({ t: k })}>{l}</Link>)}</div>
    <small className="mut" style={{ display: 'block', margin: '8px 0 12px' }}>{list.length} opération{list.length > 1 ? 's' : ''}{pts ? ` · solde des points ${PT(pts)}` : ''}</small>
    {list.length ? [...groups].map(([k, l]) => <section key={k} style={{ marginBottom: 16 }}><h3 style={{ textTransform: 'capitalize', margin: '0 0 8px', fontSize: 15 }}>{k}</h3><LedgerList list={l} local={local} /></section>) : <LedgerList list={[]} local={local} />}</>;
}
