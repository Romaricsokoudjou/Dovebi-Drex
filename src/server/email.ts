import { fcfa } from '@/lib/shared';
import { baseUrl } from './util';

const esc = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
export async function sendEmail(to: string, subject: string, html: string) {
  if (process.env.EMAIL_DEV_LOG === 'true' || !process.env.RESEND_API_KEY) {
    console.log(`\n[e-mail] À : ${to}\nObjet : ${subject}\n${html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()}\n`);
    return true;
  }
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST', headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: process.env.EMAIL_FROM || 'Dolvebi <no-reply@dolvebi.com>', to, subject, html }),
  });
  if (!r.ok) console.error('Envoi e-mail refusé', r.status, await r.text());
  return r.ok;
}
const wrap = (title: string, body: string) => `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#121510"><div style="background:#0d0f0c;padding:18px;border-radius:12px 12px 0 0"><span style="color:#8ad460;font-size:22px;font-weight:bold">Dolvebi</span></div><div style="border:1px solid #e2e5de;border-top:0;padding:22px;border-radius:0 0 12px 12px"><h2 style="margin-top:0">${title}</h2>${body}<p style="color:#5d6559;font-size:12px;margin-top:24px">Dolvebi — la boutique qui vient vers vous. Aucun paiement en espèces n'est jamais demandé.</p></div></div>`;
export const otpEmail = (code: string, purpose: string) => wrap('Votre code de vérification', `<p>${purpose === 'reset' ? 'Pour réinitialiser votre mot de passe' : 'Pour accéder à votre espace'}, saisissez ce code :</p><p style="font-size:32px;letter-spacing:8px;font-weight:bold">${code}</p><p>Il expire dans 5 minutes. Si vous n'êtes pas à l'origine de cette demande, ignorez ce message.</p>`);
type R = { ref: string; createdAt: Date | string; buyerName: string; buyerEmail: string; buyerPhone: string; address: string; buyerCountry: string; items: { name: string; qty: number; unitXaf: number; sel: Record<string, string> }[]; discountXaf: number; shippingXaf: number; totalXaf: number; payMethod: string; status: string; kind: string };
export const receiptEmail = (o: R, paid: boolean) => wrap(paid ? `Quittance de paiement — ${esc(o.ref)}` : `Commande ${esc(o.ref)} enregistrée`, `
  <p>Bonjour ${esc(o.buyerName)},</p><p>${paid ? 'Nous confirmons la réception de votre paiement. Voici votre quittance.' : 'Votre commande est enregistrée. Elle sera préparée dès la confirmation de votre paiement en ligne.'}</p>
  <table style="width:100%;border-collapse:collapse;font-size:14px">${o.items.map(i => `<tr><td style="padding:6px 0;border-bottom:1px solid #eee">${esc(i.name)}${Object.keys(i.sel || {}).length ? ' (' + esc(Object.values(i.sel).join(', ')) + ')' : ''} x${i.qty}</td><td style="text-align:right;border-bottom:1px solid #eee">${fcfa(i.unitXaf * i.qty)}</td></tr>`).join('')}
  <tr><td>Remises</td><td style="text-align:right">-${fcfa(o.discountXaf)}</td></tr><tr><td>Livraison</td><td style="text-align:right">${fcfa(o.shippingXaf)}</td></tr><tr><td><b>Total</b></td><td style="text-align:right"><b>${fcfa(o.totalXaf)}</b></td></tr></table>
  <p style="font-size:14px">Référence : <b>${esc(o.ref)}</b><br>Client : ${esc(o.buyerName)} — ${esc(o.buyerEmail)} — ${esc(o.buyerPhone)}<br>${o.kind === 'vente' ? `Adresse : ${esc(o.address)}, ${esc(o.buyerCountry)}<br>` : ''}Paiement : ${esc(o.payMethod)}</p>
  <p><a href="${baseUrl()}/commande/${encodeURIComponent((o as {id?:string}).id || o.ref)}" style="background:#8ad460;color:#0d0f0c;padding:10px 16px;border-radius:999px;text-decoration:none;font-weight:bold">Voir ma commande</a></p>`);
export const simpleEmail = (title: string, text: string) => wrap(esc(title), `<p>${esc(text)}</p>`);
