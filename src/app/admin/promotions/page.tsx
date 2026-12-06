import { desc } from 'drizzle-orm';
import { db, schema } from '@/db';
import { Notice, PageTitle } from '@/components/ui';
import { promoAction } from '../../actions';
import { guard } from '../guard';
export default async function Promos({ searchParams }: { searchParams: Promise<{ ok?: string; e?: string }> }) {
  await guard('categories'); const list = await db.select().from(schema.promoCodes).orderBy(desc(schema.promoCodes.createdAt));
  return <><PageTitle t="Promotions" /><Notice sp={await searchParams} />
    <form className="form cl" action={promoAction} style={{ padding: 16, marginBottom: 14 }}><input type="hidden" name="op" value="add" /><div className="g2"><label>Code<input name="code" required placeholder="RENTREE10" /></label><label>Réduction (%)<input name="percent" type="number" min={1} max={90} required /></label></div><button className="btn pri sm">Créer le code</button></form>
    <div className="tbl-w"><table className="tbl"><thead><tr><th>Code</th><th className="n">Réduction</th><th>État</th><th></th></tr></thead><tbody>{list.map(p => <tr key={p.code}><td><b>{p.code}</b></td><td className="n">{p.percent} %</td><td><span className={'st ' + (p.active ? '' : 'annulee')}>{p.active ? 'Actif' : 'Inactif'}</span></td>
      <td style={{ display: 'flex', gap: 6 }}><form action={promoAction}><input type="hidden" name="op" value="toggle" /><input type="hidden" name="code" value={p.code} /><button className="btn sm">{p.active ? 'Désactiver' : 'Activer'}</button></form><form action={promoAction}><input type="hidden" name="op" value="delete" /><input type="hidden" name="code" value={p.code} /><button className="btn sm">Supprimer</button></form></td></tr>)}</tbody></table></div>
    <p className="mut" style={{ marginTop: 14 }}>Pour une promotion sur un produit, renseignez son « ancien prix » dans sa fiche : le badge de remise s&apos;affiche automatiquement.</p></>;
}
