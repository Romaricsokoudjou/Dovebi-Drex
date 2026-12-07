import { and, eq, gte, ilike, inArray, lt, or } from 'drizzle-orm';
import { schema } from '@/db';
export const KINDS: Record<string, [string, string[]]> = { ventes: ['Ventes', ['commission', 'liberation']], reseau: ['Réseau', ['commission_reseau', 'prime_parrainage']], clotures: ['Clôtures', ['cloture']], transferts: ['Transferts', ['transfert_envoye', 'transfert_recu']], retraits: ['Retraits', ['retrait', 'retrait_annule']], solde: ['Recharges et achats', ['recharge', 'achat']], autres: ['Autres', ['annulation', 'ajustement', 'conversion']] };
export function histWhere(id: string, sp: { t?: string; q?: string; m?: string }) {
  const c = [eq(schema.ledger.userId, id)];
  if (sp.t && KINDS[sp.t]) c.push(inArray(schema.ledger.type, KINDS[sp.t][1]));
  if (sp.q) c.push(or(ilike(schema.ledger.description, `%${sp.q}%`), ilike(schema.ledger.ref, `%${sp.q}%`))!);
  if (sp.m && /^\d{4}-\d{2}$/.test(sp.m)) { const a = new Date(sp.m + '-01T00:00:00Z'), b = new Date(a); b.setUTCMonth(b.getUTCMonth() + 1); c.push(gte(schema.ledger.createdAt, a), lt(schema.ledger.createdAt, b)); }
  return and(...c);
}
