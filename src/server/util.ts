import crypto from 'node:crypto';
import { headers } from 'next/headers';

export const SECRET = () => {
  const s = process.env.AUTH_SECRET || '';
  if (s.length < 32) throw new Error('AUTH_SECRET doit contenir au moins 32 caractères');
  return s;
};
export const newId = () => crypto.randomUUID();
export const token = (bytes = 32) => crypto.randomBytes(bytes).toString('base64url');
export const sha = (v: string) => crypto.createHmac('sha256', SECRET()).update(v).digest('hex');
export const safeEq = (a: string, b: string) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const ALPH = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const randCode = (n: number) => Array.from(crypto.randomBytes(n), b => ALPH[b % ALPH.length]).join('');
export const memberCode = () => 'DRE' + randCode(5);
export const orderRef = () => 'DV' + new Date().toISOString().slice(2, 10).replace(/-/g, '') + '-' + randCode(6);
export const otpCode = () => String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
export const baseUrl = () => (process.env.APP_URL || 'http://localhost:3000').replace(/\/$/, '');
export async function clientIp() {
  const h = await headers();
  return (h.get('x-forwarded-for') || '').split(',')[0].trim() || h.get('x-real-ip') || '';
}
export const clean = (v: unknown, max = 300) => String(v ?? '').trim().slice(0, max);
export const toCents = (v: unknown) => { const n = Number(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? Math.round(n * 100) : NaN; };
