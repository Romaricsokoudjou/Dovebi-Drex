import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { can, currentUser, isStaff, roleName } from '@/server/auth';
import { AdminNav, type Item } from './nav';
import { badges } from './badges';
export const metadata: Metadata = { title: 'Gestion', robots: { index: false } };
/* Centre de contrôle : rubriques regroupées par thème, filtrées selon les permissions du rôle */
const ALL: [string, string, string, string, string][] = [
  ['/admin', "Vue d'ensemble", 'i-chart', 'dashboard', 'Pilotage'], ['/admin/statistiques', 'Statistiques', 'i-chart', 'dashboard', 'Pilotage'], ['/admin/fraude', 'Alertes', 'i-info', 'finance', 'Pilotage'], ['/admin/journal', "Journal d'audit", 'i-clock', 'finance', 'Pilotage'],
  ['/admin/membres', 'Comptes', 'i-users', 'members.view', 'Comptes'], ['/admin/fournisseurs', 'Fournisseurs', 'i-store', 'members.view', 'Comptes'], ['/admin/identites', 'Identités', 'i-user', 'members.view', 'Comptes'], ['/admin/parrainage', 'Parrainage', 'i-users', 'members.view', 'Comptes'],
  ['/admin/produits', 'Produits', 'i-box', 'products.stock', 'Catalogue'], ['/admin/stock', 'Stock et ruptures', 'i-truck', 'products.stock', 'Catalogue'], ['/admin/categories', 'Catégories', 'i-tree', 'categories', 'Catalogue'], ['/admin/promotions', 'Codes promo', 'i-tag', 'categories', 'Catalogue'], ['/admin/campagne', 'Campagnes (Black Friday)', 'i-tag', 'products.edit', 'Catalogue'],
  ['/admin/commandes', 'Commandes', 'i-cart', 'orders.view', 'Ventes et finances'], ['/admin/echelonnements', 'Paiements échelonnés', 'i-split', 'orders.view', 'Ventes et finances'], ['/admin/paiements', 'Paiements', 'i-split', 'finance', 'Ventes et finances'], ['/admin/remboursements', 'Remboursements', 'i-back', 'finance', 'Ventes et finances'], ['/admin/commissions', 'Commissions', 'i-tag', 'commissions', 'Ventes et finances'], ['/admin/affiliations', 'Affiliations', 'i-store', 'commissions', 'Ventes et finances'], ['/admin/retraits', 'Retraits', 'i-withdraw', 'finance', 'Ventes et finances'],
  ['/admin/plan', 'Plan de gains', 'i-coin', 'commissions', 'Configuration'], ['/admin/parametres', 'Paramètres', 'i-gear', '*', 'Configuration'], ['/admin/messages', 'Communication', 'i-mail', 'messages', 'Configuration'], ['/admin/equipe', 'Équipe et rôles', 'i-users', 'roles', 'Configuration']];
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const u = await currentUser(); if (!u || !isStaff(u)) redirect('/connexion');
  const b = await badges();
  const items: Item[] = ALL.filter(x => can(u, x[3])).map(x => ({ h: x[0], l: x[1], i: x[2], g: x[4], n: b[x[0]] || 0 }));
  return <div className="pg adm" data-noi18n><AdminNav items={items} me={`${roleName(u.role)} · ${u.code}`} /><div className="adm-main">{children}</div></div>;
}
