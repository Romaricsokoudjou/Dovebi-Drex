import Link from 'next/link';
import { notFound } from 'next/navigation';
import { count, desc, eq, sql } from 'drizzle-orm';
import { db, schema } from '@/db';
import { Avatar, Icon, Notice, PageTitle, dDate, dTime } from '@/components/ui';
import { Submit, ConfirmButton } from '@/components/client';
import { PhoneField } from '@/components/fields';
import { kycState } from '@/components/kycwarn';
import { can, roleName, allRoles } from '@/server/auth';
import { ID_TYPES, PT, fmt2, fcfa, ZONES, ROOT_CODE } from '@/lib/shared';
import { memberAction, kycDecisionAction, supplierDecisionAction } from '../../../actions';
import { guard } from '../../guard';

export default async function Fiche({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; e?: string }> }) {
  const me = await guard('members.view'), id = (await params).id, sp = await searchParams;
  const [t] = await db.select().from(schema.users).where(eq(schema.users.id, id)); if (!t) notFound();
  const [[w], [k], [s], kids, [sponsor], [ord], led] = await Promise.all([
    db.select().from(schema.wallets).where(eq(schema.wallets.userId, id)), db.select().from(schema.kyc).where(eq(schema.kyc.userId, id)), db.select().from(schema.suppliers).where(eq(schema.suppliers.userId, id)),
    db.select({ id: schema.users.id, name: schema.users.name, code: schema.users.code, avatar: schema.users.avatar }).from(schema.users).where(eq(schema.users.sponsorId, id)).limit(24),
    t.sponsorId ? db.select({ id: schema.users.id, name: schema.users.name, code: schema.users.code }).from(schema.users).where(eq(schema.users.id, t.sponsorId)) : Promise.resolve([] as { id: string; name: string; code: string }[]),
    db.select({ n: count(), t: sql<number>`coalesce(sum(${schema.orders.totalXaf}),0)::bigint` }).from(schema.orders).where(eq(schema.orders.userId, id)),
    db.select().from(schema.ledger).where(eq(schema.ledger.userId, id)).orderBy(desc(schema.ledger.id)).limit(8),
  ]);
  const ks = kycState(k);
  const H = (op: string) => <><input type="hidden" name="id" value={t.id} /><input type="hidden" name="op" value={op} /><input type="hidden" name="ret" value="fiche" /></>;
  const pills: [string, string][] = [[t.blocked ? 'ko' : 'ok', t.blocked ? 'Bloqué' : 'Actif'], [t.partnerAt ? 'ok' : '', t.proAt ? 'Distributeur Pro certifié' : t.partnerAt ? 'Distributeur' : 'Client'], ['', 'Zone ' + t.currency],
    ...(s ? [[s.status === 'valide' ? 'ok' : s.status === 'en_attente' ? 'wait' : 'ko', s.status === 'valide' ? 'Fournisseur' : s.status === 'en_attente' ? 'Fournisseur à vérifier' : 'Fournisseur refusé'] as [string, string]] : []),
    [ks === 'valide' ? 'ok' : ks === 'en_attente' ? 'wait' : 'ko', ks === 'valide' ? 'Identité vérifiée' : ks === 'en_attente' ? 'Identité à vérifier' : ks === 'expire' ? 'Pièce expirée' : ks === 'refuse' ? 'Identité refusée' : 'Identité non fournie'],
    ...(t.role !== 'membre' ? [['', roleName(t.role)] as [string, string]] : [])];
  return <><PageTitle t={t.name} /><Notice sp={sp} /><Link href="/admin/membres" className="back-l"><Icon id="i-back" />Tous les comptes</Link>
    <div className="acc-head cl"><Avatar src={t.avatar} name={t.name} size={72} /><div style={{ display: 'grid', gap: 6 }}><h2 style={{ margin: 0 }}>{t.name}</h2>
      <small className="mut">{t.code} · {t.email} · {t.phone} · WhatsApp {t.whatsapp || '—'} · {t.country} · inscrit le {dDate(t.createdAt)}</small>
      <div className="chips">{pills.map(([c, l]) => <span key={l} className={'pill-st ' + c}>{l}</span>)}</div></div>
      {can(me, '*') && t.role !== 'superadmin' && t.id !== me.id ? <form action={memberAction} style={{ marginLeft: 'auto' }}>{H('block')}<ConfirmButton className="btn sm" message={t.blocked ? 'Débloquer ce compte ?' : 'Bloquer ce compte ? Ses sessions seront fermées.'}>{t.blocked ? 'Débloquer' : 'Bloquer'}</ConfirmButton></form> : null}</div>
    <div className="kpis" style={{ margin: '14px 0' }}><div className="kpi"><small>Points de la semaine</small><b>{PT((w?.weekCents || 0) + (w?.availableCents || 0))}</b></div><div className="kpi"><small>En attente</small><b>{PT(w?.pendingCents || 0)}</b></div>
      <div className="kpi"><small>Solde disponible</small><b>{fmt2((w?.cashCents || 0) / 100)} $</b></div><div className="kpi"><small>Depuis le début</small><b>{PT(w?.earnedCents || 0)}</b></div></div>
    <div className="acc-grid">
      {can(me, '*') ? <form className="form cl" action={memberAction} style={{ padding: 18 }}>{H('identity')}<h3>Identité</h3>
        <div className="g2"><label>Prénom<input name="firstName" required defaultValue={t.firstName} /></label><label>Nom<input name="lastName" required defaultValue={t.lastName} /></label></div>
        <label>Adresse e-mail<input name="email" type="email" required defaultValue={t.email} /><small className="mut">Correction réservée à l&apos;administration, sur demande justifiée du membre.</small></label>
        <div className="g2"><PhoneField name="phone" label="Numéro d'appel" value={t.phone} country={t.country} required={false} /><PhoneField name="wa" label="Numéro WhatsApp" value={t.whatsapp} country={t.country} required={false} /></div>
        <label>Pays<input name="country" defaultValue={t.country} /></label>
        <label>Note interne (visible par l&apos;équipe uniquement)<textarea name="note" rows={2} defaultValue={t.staffNote} /></label><Submit className="btn pri sm">Enregistrer l&apos;identité</Submit></form> : null}
      {can(me, '*') ? <div className="cl" style={{ padding: 18, display: 'grid', gap: 12, alignContent: 'start' }}><h3>Statut et zone</h3>
        <form action={memberAction} className="form" style={{ gap: 8 }}>{H('partner')}{!t.partnerAt ? <label>Code du parrain<input name="sponsor" maxLength={8} placeholder={ROOT_CODE} /></label> : null}<ConfirmButton className="btn sm" message={t.partnerAt ? 'Retirer le statut de distributeur ?' : 'Activer le statut de distributeur ?'}>{t.partnerAt ? 'Retirer le statut distributeur' : 'Activer comme distributeur'}</ConfirmButton></form>
        {t.partnerAt && !t.proAt ? <form action={memberAction} className="form" style={{ gap: 8 }}>{H('pro')}<label className="chk"><input type="checkbox" name="paid" value="1" /> Paiement de la certification reçu (verse la prime au parrain)</label><Submit className="btn sm">Certifier Distributeur Pro</Submit></form> : null}
        <form action={memberAction} className="form" style={{ gap: 8 }}>{H('zone')}<label>Zone monétaire<select name="zone" defaultValue={t.currency}>{Object.entries(ZONES).map(([k2, z]) => <option key={k2} value={k2}>{z}</option>)}</select></label><Submit className="btn sm">Changer la zone</Submit></form>
        {can(me, 'roles') && t.role !== 'superadmin' ? <form action={memberAction} className="form" style={{ gap: 8 }}>{H('role')}<label>Rôle dans l&apos;équipe<select name="role" defaultValue={t.role}><option value="membre">Aucun (membre)</option>{Object.entries(allRoles()).filter(([k2]) => k2 !== 'superadmin').map(([k2, l]) => <option key={k2} value={k2}>{l}</option>)}</select></label><Submit className="btn sm">Attribuer le rôle</Submit></form> : null}</div> : null}
      {can(me, 'roles') ? <form className="form cl" action={memberAction} style={{ padding: 18 }}>{H('adjust')}<h3>Ajuster un solde</h3><p className="mut" style={{ margin: 0, fontSize: 14 }}>Chaque ajustement est inscrit au registre du membre et au journal d&apos;audit, et le membre est prévenu.</p>
        <div className="g2"><label>Solde<select name="unit"><option value="pt">Points de la semaine (PT)</option><option value="usd">Solde disponible ($)</option></select></label><label>Montant (+ crédit, − débit)<input name="amount" required inputMode="decimal" placeholder="Ex. 12,50 ou -5" /></label></div>
        <label>Motif<input name="reason" required minLength={3} placeholder="Ex. geste commercial, correction d'erreur" /></label><Submit className="btn pri sm">Appliquer</Submit></form> : null}
      <div className="cl" style={{ padding: 18, display: 'grid', gap: 10, alignContent: 'start' }}><h3>Identité officielle</h3>
        {k ? <><small className="mut">{ID_TYPES[k.docType]} n° {k.docNumber} · expire le {dDate(String(k.expiresOn) + 'T12:00:00Z')}</small>
          <div className="kyc-ths"><a className="kyc-th" href={`/api/prive/${k.rectoId}`} target="_blank" rel="noopener"><img src={`/api/prive/${k.rectoId}`} alt="Recto" /><small>{k.docType === 'passeport' ? 'Page photo' : 'Recto'}</small></a>{k.versoId ? <a className="kyc-th" href={`/api/prive/${k.versoId}`} target="_blank" rel="noopener"><img src={`/api/prive/${k.versoId}`} alt="Verso" /><small>Verso</small></a> : null}</div>
          {ks === 'en_attente' || ks === 'valide' ? <div className="chips">{ks === 'en_attente' ? <form action={kycDecisionAction}><input type="hidden" name="id" value={t.id} /><input type="hidden" name="op" value="valider" /><input type="hidden" name="ret" value={`/admin/membres/${t.id}`} /><button className="btn sm pri">Valider l&apos;identité</button></form> : null}
            <form action={kycDecisionAction} style={{ display: 'flex', gap: 6 }}><input type="hidden" name="id" value={t.id} /><input type="hidden" name="op" value="refuser" /><input type="hidden" name="ret" value={`/admin/membres/${t.id}`} /><input className="inp" name="note" required placeholder="Motif" /><button className="btn sm">{ks === 'valide' ? 'Retirer' : 'Refuser'}</button></form></div> : null}</> : <small className="mut">Aucune pièce envoyée.</small>}
        <h3 style={{ marginTop: 8 }}>Fournisseur</h3>
        {s ? <><small className="mut">{s.shop} · RC n° {s.rccm} · NIF {s.nif} · {s.city}</small><div className="chips"><a className="chip" href={`/api/prive/${s.docId}`} target="_blank" rel="noopener">Voir le registre</a>
          {s.status === 'valide' ? <Link className="btn sm pri" href={`/admin/produits/nouveau?fournisseur=${t.id}`}><Icon id="i-plus" />Ajouter un produit</Link> : null}</div>
          {can(me, '*') && s.status !== 'refuse' ? <div className="chips">{s.status === 'en_attente' ? <form action={supplierDecisionAction}><input type="hidden" name="id" value={t.id} /><input type="hidden" name="op" value="valider" /><input type="hidden" name="ret" value={`/admin/membres/${t.id}`} /><button className="btn sm pri">Valider</button></form> : null}
            <form action={supplierDecisionAction} style={{ display: 'flex', gap: 6 }}><input type="hidden" name="id" value={t.id} /><input type="hidden" name="op" value="refuser" /><input type="hidden" name="ret" value={`/admin/membres/${t.id}`} /><input className="inp" name="note" required placeholder="Motif" /><button className="btn sm">{s.status === 'valide' ? 'Retirer le statut' : 'Refuser'}</button></form></div> : null}</> : <small className="mut">Aucune demande.</small>}
      </div>
      <div className="cl" style={{ padding: 18, display: 'grid', gap: 8, alignContent: 'start' }}><h3>Réseau et activité</h3>
        <small className="mut">Parrain : {sponsor ? <Link href={`/admin/membres/${sponsor.id}`} style={{ color: 'var(--gd)' }}>{sponsor.name} ({sponsor.code})</Link> : 'aucun'}</small>
        <small className="mut">{kids.length}{kids.length === 24 ? '+' : ''} filleul(s) direct(s) · {Number(ord.n)} achat(s) personnel(s) · {fcfa(Number(ord.t))}</small>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>{kids.map(x => <Link key={x.id} className="who" href={`/admin/membres/${x.id}`}><Avatar src={x.avatar} name={x.name} size={26} />{x.name}</Link>)}</div>
        <h3 style={{ marginTop: 8 }}>Derniers mouvements</h3>{led.length ? led.map(l => <small key={l.id} className="mut">{dTime(l.createdAt)} · {l.description} · {l.unit === 'usd' ? fmt2(l.amountCents / 100) + ' $' : PT(l.amountCents)}</small>) : <small className="mut">Aucun mouvement.</small>}
        {t.staffNote ? <><h3 style={{ marginTop: 8 }}>Note interne</h3><small>{t.staffNote}</small></> : null}</div>
    </div></>;
}
