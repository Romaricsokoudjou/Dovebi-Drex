import { cache } from 'react';
import bcrypt from 'bcryptjs';
import { cookies } from 'next/headers';
import { and, desc, eq, gt, isNull, sql } from 'drizzle-orm';
import { db, schema } from '@/db';
import { sha, token, otpCode, memberCode, newId, safeEq, clientIp } from './util';
import { sendEmail, otpEmail } from './email';
import { limited } from './rate';
import { audit, flag } from './audit';
import { mondayISO, ROOT_CODE, zoneOfPhone, isZone } from '@/lib/shared';

const SESSION = 'dv_session', PENDING = 'dv_otp';
const OTP_TTL = 5 * 60_000, OTP_MAX_ATTEMPTS = 5, OTP_MAX_RESENDS = 3, OTP_COOLDOWN = 60_000;
const LOCK_AFTER = 5, LOCK_MIN = 15;
export type User = typeof schema.users.$inferSelect;
const secure_ = () => (process.env.APP_URL || '').startsWith('https:');
let dummy = '';
const DUMMY = () => dummy || (dummy = bcrypt.hashSync('dolvebi-placeholder', 12));

/* ---------- Jeton intermédiaire (étape OTP), signé ---------- */
async function setPending(userId: string, purpose: string) {
  const exp = Date.now() + 15 * 60_000, payload = `${userId}.${purpose}.${exp}`;
  (await cookies()).set(PENDING, `${payload}.${sha(payload)}`, { httpOnly: true, secure: secure_(), sameSite: 'lax', path: '/', maxAge: 900 });
}
export async function readPending() {
  const v = (await cookies()).get(PENDING)?.value || ''; const p = v.split('.');
  if (p.length !== 4) return null;
  const payload = p.slice(0, 3).join('.');
  if (!safeEq(sha(payload), p[3]) || Number(p[2]) < Date.now()) return null;
  return { userId: p[0], purpose: p[1] };
}

/* ---------- OTP ---------- */
async function issueOtp(userId: string, email: string, purpose: string) {
  const code = otpCode();
  await db.update(schema.otpCodes).set({ consumedAt: new Date() }).where(and(eq(schema.otpCodes.userId, userId), isNull(schema.otpCodes.consumedAt)));
  await db.insert(schema.otpCodes).values({ userId, purpose, codeHash: sha(`${userId}:${code}`), expiresAt: new Date(Date.now() + OTP_TTL) });
  await sendEmail(email, `Votre code Dolvebi : ${code}`, otpEmail(code, purpose));
}
export async function resendOtp(): Promise<string | null> {
  const p = await readPending(); if (!p) return 'Session expirée, recommencez.';
  const [o] = await db.select().from(schema.otpCodes).where(and(eq(schema.otpCodes.userId, p.userId), isNull(schema.otpCodes.consumedAt))).orderBy(desc(schema.otpCodes.id)).limit(1);
  if (o && Date.now() - new Date(o.lastSentAt).getTime() < OTP_COOLDOWN) return 'Patientez une minute avant de demander un nouveau code.';
  if (o && o.resends >= OTP_MAX_RESENDS) { await flag('abus_otp', 'Trop de renvois de code', p.userId); return 'Nombre maximal de renvois atteint. Recommencez la connexion.'; }
  const [u] = await db.select().from(schema.users).where(eq(schema.users.id, p.userId)); if (!u) return 'Compte introuvable.';
  const code = otpCode();
  if (o) await db.update(schema.otpCodes).set({ codeHash: sha(`${u.id}:${code}`), expiresAt: new Date(Date.now() + OTP_TTL), resends: o.resends + 1, attempts: 0, lastSentAt: new Date() }).where(eq(schema.otpCodes.id, o.id));
  else await db.insert(schema.otpCodes).values({ userId: u.id, purpose: p.purpose, codeHash: sha(`${u.id}:${code}`), expiresAt: new Date(Date.now() + OTP_TTL) });
  await sendEmail(u.email, `Votre code Dolvebi : ${code}`, otpEmail(code, p.purpose));
  return null;
}
export async function verifyOtp(code: string): Promise<{ error?: string; purpose?: string }> {
  const p = await readPending(); if (!p) return { error: 'Session expirée, recommencez.' };
  if (await limited('otp:' + p.userId, 20, 3600)) return { error: 'Trop de tentatives. Réessayez plus tard.' };
  const [o] = await db.select().from(schema.otpCodes).where(and(eq(schema.otpCodes.userId, p.userId), eq(schema.otpCodes.purpose, p.purpose), isNull(schema.otpCodes.consumedAt))).orderBy(desc(schema.otpCodes.id)).limit(1);
  if (!o) return { error: 'Aucun code actif. Demandez un nouveau code.' };
  if (new Date(o.expiresAt).getTime() < Date.now()) return { error: 'Ce code a expiré. Demandez un nouveau code.' };
  if (o.attempts >= OTP_MAX_ATTEMPTS) return { error: 'Nombre maximal de tentatives atteint. Demandez un nouveau code.' };
  if (!/^\d{6}$/.test(code) || !safeEq(sha(`${p.userId}:${code}`), o.codeHash)) {
    await db.update(schema.otpCodes).set({ attempts: o.attempts + 1 }).where(eq(schema.otpCodes.id, o.id));
    if (o.attempts + 1 >= OTP_MAX_ATTEMPTS) await flag('abus_otp', 'Code OTP erroné 5 fois', p.userId);
    return { error: `Code incorrect. Il vous reste ${OTP_MAX_ATTEMPTS - o.attempts - 1} essai(s).` };
  }
  await db.update(schema.otpCodes).set({ consumedAt: new Date() }).where(eq(schema.otpCodes.id, o.id));
  if (p.purpose === 'reset') { (await cookies()).set('dv_reset', `${p.userId}.${sha('reset:' + p.userId + ':' + o.id)}.${o.id}`, { httpOnly: true, secure: secure_(), sameSite: 'lax', path: '/', maxAge: 600 }); }
  else {
    if (p.purpose === 'signup') await db.update(schema.users).set({ emailVerifiedAt: new Date() }).where(eq(schema.users.id, p.userId));
    await createSession(p.userId);
  }
  (await cookies()).delete(PENDING);
  return { purpose: p.purpose };
}

/* ---------- Sessions ---------- */
async function createSession(userId: string) {
  const t = token(), ip = await clientIp();
  await db.insert(schema.sessions).values({ userId, tokenHash: sha(t), expiresAt: new Date(Date.now() + 30 * 864e5), ip });
  (await cookies()).set(SESSION, t, { httpOnly: true, secure: secure_(), sameSite: 'lax', path: '/', maxAge: 30 * 86400 });
  await db.update(schema.users).set({ failedLogins: 0, lockedUntil: null }).where(eq(schema.users.id, userId));
  await audit(userId, 'Connexion', userId, null, ip);
}
export const currentUser = cache(async function currentUser(): Promise<User | null> {
  const t = (await cookies()).get(SESSION)?.value; if (!t) return null;
  const r = await db.select({ u: schema.users }).from(schema.sessions).innerJoin(schema.users, eq(schema.users.id, schema.sessions.userId))
    .where(and(eq(schema.sessions.tokenHash, sha(t)), gt(schema.sessions.expiresAt, new Date()))).limit(1);
  const u = r[0]?.u;
  if (u && u.role !== 'membre' && !BUILTIN_PERMS[u.role]) { const [s] = await db.select().from(schema.settings).where(eq(schema.settings.key, 'roles')); setCustomRoles((s?.value as Record<string, { n: string; p: string[] }>) || {}); }
  return u && !u.blocked ? u : null;
});
export async function logout() {
  const c = await cookies(), t = c.get(SESSION)?.value;
  if (t) await db.delete(schema.sessions).where(eq(schema.sessions.tokenHash, sha(t)));
  c.delete(SESSION);
}

/* ---------- Inscription / connexion ---------- */
const emailOk = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);
export { passwordIssue } from '@/lib/shared';
import { passwordIssue } from '@/lib/shared';
export const capWords = (s: string) => s.trim().replace(/\s+/g, ' ').toLocaleLowerCase('fr').replace(/(^|[\s'-])(\p{L})/gu, (_a, b, c) => b + c.toLocaleUpperCase('fr')).slice(0, 60);

export type RegisterInput = { firstName: string; lastName: string; email: string; password: string; phone: string; whatsapp: string; country: string; currency: string; sponsor: string; mode: string };
export async function register(f: RegisterInput) {
  const ip = await clientIp(), email = f.email.trim().toLowerCase(), firstName = capWords(f.firstName), lastName = capWords(f.lastName);
  if (await limited('signup:' + ip, 5, 3600)) return 'Trop d\'inscriptions depuis cette connexion. Réessayez plus tard.';
  if (!firstName || !lastName || !emailOk(email) || !f.country) return 'Renseignez tous les champs obligatoires.';
  if (!f.phone || !f.whatsapp) return 'Indiquez votre numéro d\'appel et votre numéro WhatsApp, avec le pays.';
  const pw = passwordIssue(f.password); if (pw) return pw;
  const [exists] = await db.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.email, email));
  if (exists) return 'Un compte existe déjà avec cette adresse e-mail.';
  // Compte client : aucun code demandé. Si la personne arrive par un lien, son recommandeur est noté (proposé plus tard).
  let sponsorId: string | null = null; const sponsorCode = (f.sponsor || '').trim().toUpperCase();
  if (sponsorCode) { const [s] = await db.select().from(schema.users).where(eq(schema.users.code, sponsorCode)); if (s && !s.blocked && s.email !== email) sponsorId = s.id; }
  let code = memberCode();
  for (let i = 0; i < 5; i++) { if (code === ROOT_CODE) { code = memberCode(); continue; } const [c] = await db.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.code, code)); if (!c) break; code = memberCode(); }
  const id = newId();
  await db.transaction(async tx => {
    await tx.insert(schema.users).values({ id, email, passwordHash: await bcrypt.hash(f.password, 12), name: `${firstName} ${lastName}`, firstName, lastName, phone: f.phone, whatsapp: f.whatsapp, mode: 'client', country: f.country.trim().slice(0, 60), currency: zoneOfPhone(f.whatsapp) || zoneOfPhone(f.phone) || (isZone(f.currency) ? f.currency : 'USD'), code, sponsorId, signupIp: ip });
    await tx.insert(schema.wallets).values({ userId: id, weekStart: mondayISO() });
    await tx.insert(schema.notifications).values({ userId: id, body: `Bienvenue ${firstName} ! Votre compte client est actif. Pour vendre et gagner des points, devenez distributeur gratuitement depuis votre espace.` });
  });
  await audit(id, 'Inscription', code, { recommande_par: sponsorCode || null }, ip);
  await issueOtp(id, email, 'signup'); await setPending(id, 'signup');
  return null;
}
export async function login(emailRaw: string, password: string) {
  const ip = await clientIp(), email = emailRaw.toLowerCase();
  if (await limited('login:' + ip, 20, 900) || await limited('login:' + email, 8, 900)) return 'Trop de tentatives. Réessayez dans quelques minutes.';
  const [u] = await db.select().from(schema.users).where(eq(schema.users.email, email));
  if (!u) { await bcrypt.compare(password, DUMMY()); return 'Adresse e-mail ou mot de passe incorrect.'; }
  if (u.blocked) return 'Ce compte est suspendu. Contactez l\'assistance.';
  if (u.lockedUntil && new Date(u.lockedUntil).getTime() > Date.now()) return 'Compte temporairement verrouillé après plusieurs échecs. Réessayez dans 15 minutes.';
  if (!(await bcrypt.compare(password, u.passwordHash))) {
    const n = u.failedLogins + 1;
    await db.update(schema.users).set({ failedLogins: n, lockedUntil: n >= LOCK_AFTER ? new Date(Date.now() + LOCK_MIN * 60_000) : null }).where(eq(schema.users.id, u.id));
    return 'Adresse e-mail ou mot de passe incorrect.';
  }
  // Choix de la direction : le super administrateur se connecte avec son seul mot de passe (sans code par e-mail).
  // Le verrouillage après 5 échecs reste actif et chaque connexion est journalisée.
  if (u.role === 'superadmin') {
    await createSession(u.id);
    await db.insert(schema.notifications).values({ userId: u.id, body: `Connexion au compte super administrateur depuis l'adresse IP ${ip || 'inconnue'}.` });
    return { direct: true as const };
  }
  await issueOtp(u.id, u.email, u.emailVerifiedAt ? 'login' : 'signup'); await setPending(u.id, u.emailVerifiedAt ? 'login' : 'signup');
  return null;
}
export async function requestReset(emailRaw: string) {
  const ip = await clientIp(), email = emailRaw.toLowerCase();
  if (await limited('reset:' + ip, 5, 3600)) return;
  const [u] = await db.select().from(schema.users).where(eq(schema.users.email, email));
  if (u && !u.blocked) { await issueOtp(u.id, u.email, 'reset'); await setPending(u.id, 'reset'); }
}
export async function completeReset(password: string) {
  const c = await cookies(), v = (c.get('dv_reset')?.value || '').split('.');
  if (v.length !== 3 || !safeEq(sha('reset:' + v[0] + ':' + v[2]), v[1])) return 'Lien de réinitialisation expiré.';
  const pw = passwordIssue(password); if (pw) return pw;
  await db.update(schema.users).set({ passwordHash: await bcrypt.hash(password, 12), failedLogins: 0, lockedUntil: null }).where(eq(schema.users.id, v[0]));
  await db.delete(schema.sessions).where(eq(schema.sessions.userId, v[0]));
  c.delete('dv_reset'); await audit(v[0], 'Mot de passe réinitialisé', v[0]);
  return null;
}
export async function checkPassword(u: User, password: string) { return bcrypt.compare(password, u.passwordHash); }
export async function changePassword(u: User, current: string, next: string) {
  if (!(await bcrypt.compare(current, u.passwordHash))) return 'Mot de passe actuel incorrect.';
  const pw = passwordIssue(next); if (pw) return pw;
  await db.update(schema.users).set({ passwordHash: await bcrypt.hash(next, 12) }).where(eq(schema.users.id, u.id));
  await audit(u.id, 'Mot de passe modifié', u.id); return null;
}

/* ---------- Rôles et permissions (vérifiés côté serveur à chaque action) ---------- */
export const ROLES: Record<string, string> = { membre: 'Membre', support: 'Service client', catalogue: 'Administrateur catalogue', logistique: 'Logistique', finance: 'Administrateur financier', admin: 'Administrateur', superadmin: 'Super administrateur' };
export const PERM_LABELS: Record<string, string> = { dashboard: 'Vue d\'ensemble', 'members.view': 'Comptes et membres', 'orders.view': 'Commandes (lecture)', 'orders.status': 'Statuts et suivi de livraison', 'products.stock': 'Stock et ruptures', 'products.edit': 'Produits, prix, points, photos', categories: 'Catégories et codes promo', finance: 'Paiements, retraits, remboursements', commissions: 'Commissions et plan de gains', messages: 'Communication' };
export const BUILTIN_PERMS: Record<string, string[]> = {
  support: ['dashboard', 'members.view', 'orders.view', 'messages'],
  catalogue: ['dashboard', 'products.stock', 'products.edit', 'categories'],
  logistique: ['dashboard', 'orders.view', 'orders.status', 'products.stock'],
  finance: ['dashboard', 'orders.view', 'orders.status', 'finance', 'commissions'],
  admin: ['*'], superadmin: ['*', 'roles'],
};
let CUSTOM: Record<string, { n: string; p: string[] }> = {};
export const setCustomRoles = (r: Record<string, { n: string; p: string[] }>) => { CUSTOM = r || {}; };
export const roleName = (r: string) => ROLES[r] || CUSTOM[r]?.n || r;
export const allRoles = () => ({ ...Object.fromEntries(Object.entries(ROLES).filter(([k]) => k !== 'membre')), ...Object.fromEntries(Object.entries(CUSTOM).map(([k, v]) => [k, v.n])) });
const permsOf = (role: string) => BUILTIN_PERMS[role] || CUSTOM[role]?.p || [];
export const can = (u: User | null, perm: string) => { if (!u) return false; const p = permsOf(u.role); return p.includes('*') ? (perm !== 'roles' || u.role === 'superadmin') : p.includes(perm); };
export const isStaff = (u: User | null) => !!u && u.role !== 'membre';
export const touch = sql`now()`;
