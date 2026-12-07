import { db, schema } from '@/db';
import { eq } from 'drizzle-orm';
import { usdLocal } from '@/lib/shared';
import type { Metadata, Viewport } from 'next';
import { Suspense } from 'react';
import { cookies } from 'next/headers';
import './globals.css';
import Shell from '@/components/Shell';
import { SPRITE } from '@/components/sprite';
import { currentUser, isStaff } from '@/server/auth';
import { getSite, liveCampaign } from '@/server/settings';
import { baseUrl } from '@/server/util';
import { getCur } from '@/components/ui';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_URL || 'http://localhost:3000'),
  title: { default: 'Dolvebi — Achetez, recommandez, gagnez sur chaque vente', template: '%s · Dolvebi' },
  description: 'Smartphones, informatique, image, son, maison : des produits neufs et garantis, livrés partout, avec paiement en ligne sécurisé. Devenez distributeur et gagnez des points sur chaque vente.',
  icons: { icon: '/img/favicon.png', apple: '/img/icon-180.png' },
  openGraph: { type: 'website', siteName: 'Dolvebi', locale: 'fr_FR', images: ['/img/badge.png'] },
  appleWebApp: { capable: true, title: 'Dolvebi', statusBarStyle: 'black-translucent' },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#0d0f0c' };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [user, site, c, camp] = await Promise.all([currentUser(), getSite(), cookies(), liveCampaign()]);
  const affMode = !user && !!c.get('dv_aff')?.value;
  void baseUrl;
  const zone = await getCur();
  const [w] = user ? await db.select({ c: schema.wallets.cashCents }).from(schema.wallets).where(eq(schema.wallets.userId, user.id)) : [];
  const bal = user ? usdLocal(Number(w?.c || 0), zone) : '';
  return <html lang="fr" data-zone={zone} data-locked={user ? '1' : undefined}><head>
    {/* eslint-disable-next-line @next/next/no-sync-scripts */}
    <script src="/zone.js" />
    {/* eslint-disable-next-line @next/next/no-sync-scripts */}
    <script src="/i18n.js" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    {/* eslint-disable-next-line @next/next/no-page-custom-font */}
    <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
  </head><body>
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true"><defs dangerouslySetInnerHTML={{ __html: SPRITE }} /></svg>
    {process.env.PAYMENT_SANDBOX === 'true' ? <div className="banner" style={{ background: '#ffb347' }}>Environnement de recette : les paiements sont simulés.</div> : null}
    <Suspense><Shell me={user ? { name: user.firstName || user.name.split(' ')[0], avatar: user.avatar, code: user.code, bal } : null} member={!!user} staff={isStaff(user)} affMode={affMode} banner={camp ? (camp.banner || `${camp.name} : −${camp.pct} % ${camp.cats.length ? 'sur une sélection de rayons' : 'sur toute la boutique'}${camp.until ? ` jusqu'au ${new Date(camp.until).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}` : ''}`) : site.banner} cur={zone}>{children}</Shell></Suspense>
  </body></html>;
}
