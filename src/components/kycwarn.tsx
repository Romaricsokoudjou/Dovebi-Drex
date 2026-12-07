import Link from 'next/link';
import { eq } from 'drizzle-orm';
import { db, schema } from '@/db';
import { Icon } from './ui';
export const kycState = (k: typeof schema.kyc.$inferSelect | undefined) => !k ? null : k.status === 'valide' && String(k.expiresOn) < new Date().toISOString().slice(0, 10) ? 'expire' : k.status;
/* Bandeau : identité non vérifiée = commissions non convertibles ni retirables */
export async function KycWarn({ userId }: { userId: string }) {
  const [u] = await db.select({ role: schema.users.role }).from(schema.users).where(eq(schema.users.id, userId));
  if (u?.role === 'superadmin') return null;
  const [k] = await db.select().from(schema.kyc).where(eq(schema.kyc.userId, userId)); const st = kycState(k);
  if (st === 'valide') return null;
  return <Link className="kyc-warn" href="/espace/identite"><Icon id="i-user" /><span><b>{st === 'en_attente' ? 'Identité en cours de vérification' : st === 'expire' ? 'Votre pièce d\'identité a expiré' : 'Vérifiez votre identité'}</b>
    <small>{st === 'en_attente' ? 'Vos commissions s\'accumulent ; transfert et retrait seront ouverts après validation.' : 'Une pièce officielle en cours de validité est obligatoire pour transférer et retirer vos commissions.'}</small></span><Icon id="i-arrow" /></Link>;
}
