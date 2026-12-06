import { desc, eq, sql } from 'drizzle-orm';
import { db, schema } from '@/db';
import { Empty, PageTitle, dDate, Avatar } from '@/components/ui';
import { Copy } from '@/components/client';
import { baseUrl } from '@/server/util';
import { me } from '../data';
export default async function Parrainage() {
  const { u, plan, pro } = await me(), link = `${baseUrl()}/rejoindre/${u.code}`;
  const direct = await db.select().from(schema.users).where(eq(schema.users.sponsorId, u.id)).orderBy(desc(schema.users.createdAt)).limit(200);
  const r = await db.execute(sql`with recursive t as (select id, 1 as g from users where sponsor_id = ${u.id} and partner_at is not null union all select x.id, t.g + 1 from users x join t on x.sponsor_id = t.id where t.g < 3 and x.partner_at is not null) select g, count(*)::int as n from t group by g order by g`);
  const rows = ((r as unknown as { rows?: { g: number; n: number }[] }).rows || (r as unknown as { g: number; n: number }[])) as { g: number; n: number }[];
  const by = new Map(rows.map(x => [Number(x.g), Number(x.n)])), total = rows.reduce((a, x) => a + Number(x.n), 0);
  return <><PageTitle t="Mon réseau" /><div className="g2" style={{ alignItems: 'start' }}>
    <div className="cl" style={{ padding: 18, display: 'grid', gap: 10 }}><h3>Mon code de parrainage</h3><b style={{ fontSize: 28, letterSpacing: '.04em' }}>{u.code}</b>
      <div className="code-box"><span>{link}</span><Copy text={link} /></div>
      <div className="chips"><a className="chip" target="_blank" rel="noopener" href={`https://wa.me/?text=${encodeURIComponent('Deviens distributeur Dolvebi avec mon code ' + u.code + ' : ' + link)}`}>Partager sur WhatsApp</a></div>
      <small className="mut">Vos filleuls saisissent ce code au moment de devenir distributeurs. {pro ? 'En tant que Pro certifié, vous percevez un pourcentage de leurs ventes.' : 'Devenez Pro certifié pour percevoir un pourcentage de leurs ventes.'}</small></div>
    <div className="cl" style={{ padding: 18 }}><h3 style={{ marginBottom: 10 }}>Distributeurs dans mon réseau · {total}</h3><div className="chain">{plan.gens.map((p, i) => <div key={i} style={{ display: 'flex', justifyContent: 'space-between' }}><span>Génération {i + 1} · {p} %</span><b>{by.get(i + 1) || 0}</b></div>)}</div></div></div>
    <div className="sec-h" style={{ marginTop: 18 }}><h2>Filleuls directs ({direct.length})</h2></div>
    {direct.length ? <div className="list">{direct.map(x => <div className="row" key={x.id}><Avatar src={x.avatar} name={x.name} size={36} /><span className="rt"><b>{x.name.split(' ')[0]} {x.name.split(' ')[1]?.[0] ? x.name.split(' ')[1][0] + '.' : ''}</b><small>{x.code} · depuis le {dDate(x.partnerAt || x.createdAt)}</small></span><span className="pill-st">{x.proAt ? 'Pro' : x.partnerAt ? 'Distributeur' : 'Client'}</span></div>)}</div>
      : <Empty icon="i-users" title="Aucun filleul pour le moment" text="Partagez votre code avec les personnes qui veulent vendre avec Dolvebi." />}</>;
}
