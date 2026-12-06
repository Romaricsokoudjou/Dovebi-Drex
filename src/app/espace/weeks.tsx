import { desc, eq } from 'drizzle-orm';
import { db, schema } from '@/db';
import { PT, fmt2, mondayISO, dDate } from '@/lib/shared';
export const closesOf = (id: string, n = 52) => db.select().from(schema.weekCloses).where(eq(schema.weekCloses.userId, id)).orderBy(desc(schema.weekCloses.weekStart)).limit(n);
type C = { weekStart: string; cents: number };
/** Graphique des 8 dernières semaines : semaines clôturées + semaine en cours. */
export function WeekChart({ closes, week }: { closes: C[]; week: number }) {
  const mon = mondayISO(), by = new Map(closes.map(c => [String(c.weekStart), Number(c.cents)]));
  const ws = Array.from({ length: 8 }, (_, i) => { const d = new Date(mon + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() - 7 * (7 - i)); const k = d.toISOString().slice(0, 10); return { k, v: k === mon ? week : by.get(k) || 0, now: k === mon }; });
  const max = Math.max(...ws.map(x => x.v), 100), H = 120, bw = 28, gap = 14, Wd = ws.length * (bw + gap);
  return <div className="cl chart-c"><div className="sec-h" style={{ margin: 0 }}><h3>Points des 8 dernières semaines</h3><small className="mut">Total {PT(ws.reduce((a, x) => a + x.v, 0))}</small></div>
    <svg viewBox={`0 0 ${Wd} ${H + 34}`} role="img" aria-label="Points par semaine" style={{ width: '100%', height: 'auto' }}>
      {ws.map((x, i) => { const h = Math.max(2, x.v / max * H), X = i * (bw + gap) + gap / 2; return <g key={x.k}><title>{`Semaine du ${dDate(x.k)} : ${PT(x.v)}`}</title>
        <rect className={x.now ? 'cb-now' : 'cb-bar'} x={X} y={H - h + 14} width={bw} height={h} rx={6} />
        {x.v ? <text x={X + bw / 2} y={H - h + 9} textAnchor="middle" fontSize="9" fill="currentColor" opacity=".7">{fmt2(x.v / 100)}</text> : null}
        <text x={X + bw / 2} y={H + 30} textAnchor="middle" fontSize="9" fill="currentColor" opacity=".55">{x.now ? 'Auj.' : dDate(x.k).slice(0, 5)}</text></g>; })}
    </svg></div>;
}
export function ClosesTable({ closes, local }: { closes: C[]; local: (c: number) => string }) {
  if (!closes.length) return <p className="mut" style={{ margin: 0 }}>Aucune semaine clôturée pour l&apos;instant. Chaque lundi à 00 h (UTC), les points validés de la semaine écoulée sont convertis et versés sur votre solde disponible.</p>;
  return <div className="tbl-w"><table className="tbl"><thead><tr><th>Semaine</th><th className="n">Points</th><th className="n">Converti</th></tr></thead><tbody>
    {closes.map(c => { const e = new Date(String(c.weekStart) + 'T00:00:00Z'); e.setUTCDate(e.getUTCDate() + 6); return <tr key={String(c.weekStart)}><td>{dDate(c.weekStart)} → {dDate(e)}</td><td className="n">{PT(Number(c.cents))}</td><td className="n"><b>{local(Number(c.cents))}</b></td></tr>; })}</tbody></table></div>;
}
