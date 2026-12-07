import { KycWarn } from '@/components/kycwarn';
import Link from 'next/link';
import { Icon, Notice, PageTitle } from '@/components/ui';
import { fmt2 } from '@/lib/shared';
import { me } from '../data';
import { WalletCard } from '../wal';
import { ClosesTable, closesOf } from '../weeks';
export default async function Wallet({ searchParams }: { searchParams: Promise<{ ok?: string; e?: string }> }) {
  const { u, w, local, week, cur } = await me(), closes = await closesOf(u.id);
  return <><PageTitle t="Portefeuille" /><Notice sp={await searchParams} /><KycWarn userId={u.id} /><WalletCard w={w} local={local} week={week} />
    <div className="g2" style={{ marginTop: 14, alignItems: 'start' }}>
      <div className="cl" style={{ padding: 18, display: 'grid', gap: 10 }}><h3>Comment fonctionne votre solde</h3>
        <ol className="mut" style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 6, fontSize: 14 }}><li>Une vente payée crée des points <b>en attente</b>.</li><li>À la livraison, ils passent dans les <b>points de la semaine</b>.</li><li>Chaque lundi à 00 h (UTC), la semaine est clôturée : les points sont convertis au taux fixe (1 PT = 1 $) en {cur} et ajoutés à votre <b>solde disponible</b>.</li></ol></div>
      <div className="cl" style={{ padding: 18, display: 'grid', gap: 10 }}><h3>Solde disponible ({cur})</h3><b style={{ fontSize: 28 }}>{local(w.cashCents)}</b><small className="mut">soit {fmt2(w.cashCents / 100)} $</small>
        <Link className="btn pri" href="/espace/recharge"><Icon id="i-topup" />Recharger mon compte</Link><Link className="btn" href="/espace/retrait"><Icon id="i-withdraw" />Demander un retrait</Link><Link className="btn" href="/espace/transfert"><Icon id="i-split" />Transférer à un membre</Link></div></div>
    <div className="sec-h"><h2>Semaines clôturées</h2></div><div className="cl" style={{ padding: 14 }}><ClosesTable closes={closes} local={local} /></div></>;
}
