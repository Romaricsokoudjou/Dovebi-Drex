import { eq, sql } from 'drizzle-orm';
import { db, schema } from '@/db';
import { Empty, PageTitle, dDate } from '@/components/ui';
import { PT } from '@/lib/shared';
import { guard } from '../guard';
type R = { id: string; code: string; name: string; st: string; direct: number; network: number; volume: number };
export default async function Parr({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await guard('members.view'); const sp = await searchParams;
  const res = await db.execute(sql`with recursive t as (select id as root, id, 0 as g from users union all select t.root, u.id, t.g + 1 from users u join t on u.sponsor_id = t.id where t.g < 3)
    select u.id, u.code, u.name, case when u.pro_at is not null then 'Pro certifié' when u.partner_at is not null then 'Distributeur' else 'Client' end as st, (select count(*)::int from users d where d.sponsor_id = u.id) as direct, (select count(*)::int - 1 from t where t.root = u.id) as network, coalesce(w.earned_cents,0)::bigint as volume
    from users u left join wallets w on w.user_id = u.id order by network desc, volume desc limit 100`);
  const rows = ((res as unknown as { rows?: R[] }).rows || (res as unknown as R[])) as R[];
  const q = (sp.q || '').trim().toUpperCase();
  const [focus] = q ? await db.select().from(schema.users).where(eq(schema.users.code, q)) : [];
  let tree: { code: string; name: string; g: number; created_at: string }[] = [];
  if (focus) { const r = await db.execute(sql`with recursive t as (select id, code, name, created_at, 1 as g from users where sponsor_id = ${focus.id} union all select u.id, u.code, u.name, u.created_at, t.g + 1 from users u join t on u.sponsor_id = t.id where t.g < 3) select code, name, g, created_at from t order by g, created_at`); tree = ((r as unknown as { rows?: typeof tree }).rows || (r as unknown as typeof tree)); }
  return <><PageTitle t="Parrainage" /><form className="adm-bar"><input className="inp" name="q" defaultValue={q} placeholder="Identifiant DRE… pour voir son réseau" /><button className="btn sm">Afficher</button></form>
    {focus ? <div className="cl" style={{ padding: 16, marginBottom: 14 }}><h3>Réseau de {focus.name} ({focus.code})</h3>{tree.length ? <div className="list" style={{ marginTop: 10 }}>{tree.map(x => <div className="row" key={x.code}><span className="rt"><b>{x.name}</b><small>{x.code} · inscrit le {dDate(x.created_at)}</small></span><span className="pill-st">Génération {Number(x.g)}</span></div>)}</div> : <p className="mut">Aucun filleul.</p>}</div> : null}
    {rows.length ? <div className="tbl-w"><table className="tbl"><thead><tr><th>Membre</th><th>Statut</th><th className="n">Filleuls directs</th><th className="n">Réseau (3 générations)</th><th className="n">Volume</th></tr></thead><tbody>
      {rows.map(r => <tr key={r.id}><td><b>{r.name}</b><br /><small className="mut">{r.code}</small></td><td>{r.st}</td><td className="n">{r.direct}</td><td className="n">{r.network}</td><td className="n">{PT(Number(r.volume))}</td></tr>)}</tbody></table></div> : <Empty icon="i-users" title="Aucun membre" />}</>;
}
