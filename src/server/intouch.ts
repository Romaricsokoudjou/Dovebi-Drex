/* InTouch (GuTouch / TouchPay) : paiement marchand Orange Money et MTN Mobile Money, Cameroun.
   Le client reçoit une demande de validation sur son téléphone ; InTouch notifie ensuite l'adresse de rappel.
   Paramètres fournis par InTouch à l'ouverture du compte marchand (variables d'environnement) :
   INTOUCH_AGENCY_CODE, INTOUCH_LOGIN_AGENT, INTOUCH_PASSWORD_AGENT, INTOUCH_USERNAME, INTOUCH_PASSWORD (authentification Digest),
   INTOUCH_SERVICE_OM, INTOUCH_SERVICE_MTN (codes de service marchand), INTOUCH_API_URL (facultatif). */
import crypto from 'node:crypto';

const API = () => (process.env.INTOUCH_API_URL || 'https://api.gutouch.com/dist/api/touchpayapi/v1').replace(/\/$/, '');
const E = (k: string) => process.env[k] || '';
export const intouchReady = () => !!(E('INTOUCH_AGENCY_CODE') && E('INTOUCH_LOGIN_AGENT') && E('INTOUCH_PASSWORD_AGENT') && E('INTOUCH_USERNAME') && E('INTOUCH_PASSWORD'));
export const OPERATORS = { OM: 'Orange Money', MTN: 'MTN Mobile Money' } as const;
export type Operator = keyof typeof OPERATORS;
const serviceCode = (op: Operator) => op === 'OM' ? E('INTOUCH_SERVICE_OM') || 'CM_PAIEMENTMARCHAND_OM_TP' : E('INTOUCH_SERVICE_MTN') || 'PAIEMENTMARCHAND_MTN_CM';
/** Opérateur déduit d'un numéro camerounais (9 chiffres commençant par 6). */
export function operatorOf(local: string): Operator | null {
  const n = local.replace(/\D/g, '').replace(/^237/, ''); if (!/^6\d{8}$/.test(n)) return null;
  const p2 = Number(n.slice(1, 3));
  if ([50, 51, 52, 53, 54].includes(p2) || n[1] === '7' || n[1] === '8') return 'MTN';
  if ([55, 56, 57, 58, 59].includes(p2) || n[1] === '9') return 'OM';
  return null;
}
const md5 = (s: string) => crypto.createHash('md5').update(s).digest('hex');
/** Requête avec authentification HTTP Digest (RFC 7616, qop=auth). */
async function digestFetch(url: string, init: RequestInit): Promise<Response> {
  const first = await fetch(url, init);
  const h = first.headers.get('www-authenticate') || '';
  if (first.status !== 401 || !/^Digest /i.test(h)) return first;
  const p: Record<string, string> = {}; h.replace(/^Digest /i, '').replace(/(\w+)=("([^"]*)"|([^,]*))/g, (_m, k, _v, q, u) => { p[k] = q ?? u; return ''; });
  const u = new URL(url), uri = u.pathname + u.search, method = (init.method || 'GET').toUpperCase(), nc = '00000001', cnonce = crypto.randomBytes(8).toString('hex');
  const ha1 = md5(`${E('INTOUCH_USERNAME')}:${p.realm}:${E('INTOUCH_PASSWORD')}`), ha2 = md5(`${method}:${uri}`);
  const qop = (p.qop || '').split(',').map(s => s.trim()).includes('auth') ? 'auth' : '';
  const response = qop ? md5(`${ha1}:${p.nonce}:${nc}:${cnonce}:${qop}:${ha2}`) : md5(`${ha1}:${p.nonce}:${ha2}`);
  const auth = `Digest username="${E('INTOUCH_USERNAME')}", realm="${p.realm}", nonce="${p.nonce}", uri="${uri}", response="${response}"` + (qop ? `, qop=${qop}, nc=${nc}, cnonce="${cnonce}"` : '') + (p.opaque ? `, opaque="${p.opaque}"` : '') + (p.algorithm ? `, algorithm=${p.algorithm}` : '');
  return fetch(url, { ...init, headers: { ...(init.headers as Record<string, string>), Authorization: auth } });
}
const creds = () => `loginAgent=${encodeURIComponent(E('INTOUCH_LOGIN_AGENT'))}&passwordAgent=${encodeURIComponent(E('INTOUCH_PASSWORD_AGENT'))}`;
/** Jeton signé ajouté à l'adresse de rappel : seul InTouch, qui l'a reçu de nous, peut appeler cette adresse. */
export const callbackToken = (txRef: string) => crypto.createHmac('sha256', process.env.AUTH_SECRET || 'dolvebi').update('intouch:' + txRef).digest('hex').slice(0, 32);

export async function intouchCollect(o: { txRef: string; amount: number; phone: string; op: Operator; email: string; first: string; last: string; callback: string }) {
  const body = { idFromClient: o.txRef, amount: o.amount, callback: o.callback, recipientNumber: o.phone.replace(/\D/g, '').replace(/^237/, ''), serviceCode: serviceCode(o.op), additionnalInfos: { recipientEmail: o.email, recipientFirstName: o.first, recipientLastName: o.last, destinataire: o.phone } };
  const r = await digestFetch(`${API()}/${E('INTOUCH_AGENCY_CODE')}/transaction?${creds()}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({} as Record<string, unknown>)) as Record<string, unknown>;
  const st = String(j.status || '').toUpperCase();
  if (!r.ok || ['FAILED', 'ERROR', 'REFUSED'].includes(st)) throw new Error(String(j.message || j.detailMessage || `InTouch ${r.status}`));
  return { status: st || 'INITIATED', idFromGU: String(j.idFromGU || ''), raw: j };
}
/** État d'une transaction auprès d'InTouch. null si le service ne répond pas de façon exploitable. */
export async function intouchStatus(txRef: string): Promise<{ status: string; amount: number; raw: unknown } | null> {
  try {
    const r = await digestFetch(`${API()}/${E('INTOUCH_AGENCY_CODE')}/transaction/${encodeURIComponent(txRef)}?${creds()}`, { method: 'GET', headers: { Accept: 'application/json' } });
    if (!r.ok) return null;
    const j = await r.json() as Record<string, unknown>, st = String(j.status || '').toUpperCase();
    return st ? { status: st, amount: Number(j.amount || 0), raw: j } : null;
  } catch { return null; }
}
