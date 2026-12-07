'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
const ALL: [string, string, string, number][] = [['/espace', 'Tableau de bord', 'i-chart', 0], ['/espace/portefeuille', 'Portefeuille', 'i-coin', 1], ['/espace/recharge', 'Recharger mon compte', 'i-topup', 0], ['/espace/ventes', 'Ventes', 'i-cart', 1], ['/espace/liens', 'Liens affiliés', 'i-store', 1], ['/espace/parrainage', 'Mon réseau', 'i-users', 1], ['/espace/historique', 'Historique', 'i-clock', 1], ['/espace/commandes', 'Commandes', 'i-box', 0], ['/espace/notifications', 'Notifications', 'i-mail', 0], ['/espace/partenaire', 'Distributeur', 'i-check', 0], ['/espace/profil', 'Profil', 'i-user', 0], ['/espace/parametres', 'Paramètres', 'i-gear', 0], ['/espace/assistance', 'Assistance', 'i-info', 0]];
export function MemberNav({ unread, partner }: { unread: number; partner: boolean }) {
  const p = usePathname();
  return <nav className="adm-nav">{ALL.filter(x => partner || !x[3]).map(([h, l, i]) => <Link key={h} href={h} className={p === h ? 'on' : ''}><svg><use href={'#' + i} /></svg>{h === '/espace/partenaire' && partner ? 'Pro certifié' : l}{h === '/espace/notifications' && unread ? ` (${unread})` : ''}</Link>)}</nav>;
}
