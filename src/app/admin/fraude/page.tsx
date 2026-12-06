import { desc } from 'drizzle-orm';
import { db, schema } from '@/db';
import { Empty, Notice, PageTitle, dTime } from '@/components/ui';
import { fraudAction } from '../../actions';
import { guard } from '../guard';
const K: Record<string, string> = { auto_achat: 'Auto-achat', auto_parrainage_suspect: 'Auto-parrainage suspect', abus_otp: 'Abus de codes OTP', double_paiement: 'Double paiement', montant_incoherent: 'Montant incohérent', solde_negatif: 'Solde négatif après remboursement' };
export default async function Fraude({ searchParams }: { searchParams: Promise<{ ok?: string; e?: string }> }) {
  await guard('finance'); const rows = await db.select().from(schema.fraudFlags).orderBy(desc(schema.fraudFlags.id)).limit(200);
  return <><PageTitle t="Alertes" /><Notice sp={await searchParams} />{rows.length ? <div className="list">{rows.map(f => <div className="row" key={f.id} style={{ opacity: f.resolved ? .55 : 1 }}><span className="rt"><b>{K[f.kind] || f.kind}</b><small>{f.details} · {dTime(f.createdAt)}</small></span>{f.resolved ? <span className="pill-st">traitée</span> : <form action={fraudAction}><input type="hidden" name="id" value={f.id} /><button className="btn sm">Marquer traitée</button></form>}</div>)}</div> : <Empty icon="i-check" title="Aucune alerte" text="Les comportements suspects détectés automatiquement apparaissent ici." />}</>;
}
