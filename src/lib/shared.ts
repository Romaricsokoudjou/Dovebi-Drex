/* Constantes et formats partagés entre le serveur et le navigateur. */
export const RATE_XAF = 550;                    // 1 POINT = 1 USD = 550 FCFA — équivalence fixe, ne jamais modifier
export const CURRENCIES = { XAF: { label: 'FCFA', dec: 0 }, XOF: { label: 'FCFA', dec: 0 }, USD: { label: '$', dec: 2 }, EUR: { label: '€', dec: 2 } } as const;
export type Currency = keyof typeof CURRENCIES;
export const EUR_XAF = 655.957;                 // parité officielle fixe du franc CFA
export const DEFAULT_RATES: Record<Currency, number> = { USD: 1, XAF: 550, XOF: 550, EUR: 550 / EUR_XAF };  // fixes : 1 PT = 1 $ = 550 FCFA
export const ZONES: Record<Currency, string> = { XAF: 'Afrique centrale · FCFA (XAF)', XOF: "Afrique de l'Ouest · FCFA (XOF)", EUR: 'Zone euro · €', USD: 'Zone dollar · $' };
const ISO_ZONE: Record<string, Currency> = {};
'CM GA CG CF TD GQ'.split(' ').forEach(c => ISO_ZONE[c] = 'XAF'); 'BJ BF CI GW ML NE SN TG'.split(' ').forEach(c => ISO_ZONE[c] = 'XOF');
'FR DE ES IT PT BE NL LU AT IE FI GR SK SI EE LV LT MT CY HR MC AD SM VA ME RE GP MQ GF YT PM'.split(' ').forEach(c => ISO_ZONE[c] = 'EUR');
export const zoneOfIso = (iso: string): Currency => ISO_ZONE[(iso || '').toUpperCase()] || 'USD';
/** Zone monétaire déduite d'un numéro « +237 6… » */
export function zoneOfPhone(p: string): Currency | null { const m = String(p || '').match(/^\+(\d{1,4})/); if (!m) return null; const c = COUNTRIES.find(x => String(x[2]) === m[1]); return c ? zoneOfIso(c[0]) : null; }
export const isZone = (z: string): z is Currency => z in ZONES;

const sp = (s: string) => s.replace(/[  ]/g, ' ');
export const fmt = (n: number) => sp(Math.round(n || 0).toLocaleString('fr-FR'));
export const fmt2 = (n: number) => sp((n || 0).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
export const fcfa = (n: number) => fmt(n) + ' FCFA';
export const PT = (cents: number) => 'PT ' + fmt2((cents || 0) / 100);

export function money(xaf: number, cur: Currency = 'XAF', rates: Record<string, number> = DEFAULT_RATES) {
  const c = CURRENCIES[cur] || CURRENCIES.XAF, v = (xaf / RATE_XAF) * (rates[cur] || DEFAULT_RATES[cur] || 1);
  return (c.dec ? fmt2(v) : fmt(v)) + ' ' + c.label;
}
export const usdLocal = (usdCents: number, cur: Currency = 'XAF', rates: Record<string, number> = DEFAULT_RATES) => money((usdCents / 100) * RATE_XAF, cur, rates);

export type Plan = { partnerFee: number; partnerBonus: number; distPct: number; gens: number[]; releaseDays: number; transferDailyCapCents: number; minWithdrawUsdCents: number };
export const DEFAULT_PLAN: Plan = { partnerFee: 6500, partnerBonus: 2300, distPct: 3, gens: [1.5, 1, 0.5], releaseDays: 0, transferDailyCapCents: 100000, minWithdrawUsdCents: 500 };
export type Site = { orderWa: string; availTel: string; availWa: string; office: string; delays: Record<string, string>; banner: string; wa: string; remise: number; video: string; poster: string; fees: Record<string, number>; rates: Record<string, number>; bank: string; providers: string[]; lowStock: number };
export const DEFAULT_SITE: Site = { orderWa: '+237 691 38 66 69', availTel: '+237 691 38 66 69', availWa: 'https://wa.me/message/QN4O3CU7EKQFE1', office: '', delays: { 'Zone locale': '24 à 72 h', 'Zone nationale': '2 à 5 jours', 'International': '7 à 15 jours' }, banner: '', wa: '', remise: 0, video: '', poster: '', fees: { 'Zone locale': 1500, 'Zone nationale': 4500, 'International': 15000 }, rates: DEFAULT_RATES, bank: '', providers: ['cinetpay', 'intouch'], lowStock: 5 };
/* Campagne promotionnelle (Black Friday, soldes…) : remise appliquée à l'affichage, au panier et à la commande. */
export type Campaign = { active: boolean; name: string; pct: number; from: string; until: string; cats: string[]; banner: string };
export const DEFAULT_CAMPAIGN: Campaign = { active: false, name: 'Black Friday', pct: 20, from: '', until: '', cats: [], banner: '' };
export const campaignLive = (c: Campaign, now = Date.now()) => c.active && c.pct > 0 && (!c.from || Date.parse(c.from) <= now) && (!c.until || Date.parse(c.until) > now);
/** Prix pendant la campagne. `root` : identifiant du rayon principal du produit (pour une campagne limitée à certains rayons). */
export function withCampaign<T extends { priceXaf: number; oldPriceXaf: number | null }>(p: T, c: Campaign | null, root?: string): T {
  if (!c || !campaignLive(c) || (c.cats.length && (!root || !c.cats.includes(root)))) return p;
  const price = Math.max(1, Math.round(p.priceXaf * (100 - Math.min(c.pct, 90)) / 100 / 50) * 50);
  return { ...p, priceXaf: price, oldPriceXaf: Math.max(p.oldPriceXaf || 0, p.priceXaf) };
}
export const ROOT_CODE = 'DREX0001';
/** Points proposés par défaut pour un produit : x % du prix, en centièmes */
export const defaultPointsCents = (priceXaf: number, plan: Pick<Plan, 'distPct'> = DEFAULT_PLAN) => Math.round((priceXaf || 0) * (plan.distPct || 3) / 100 / RATE_XAF * 100);
/** Gain d'un Distributeur Pro sur une vente de sa génération g (1 = filleul direct) */
export const networkCents = (saleXaf: number, g: number, plan: Pick<Plan, 'gens'> = DEFAULT_PLAN) => Math.floor((saleXaf || 0) * ((plan.gens || [])[g - 1] || 0) / 100 / RATE_XAF * 100);
export const weekEnd = (mon = mondayISO()) => { const d = new Date(mon + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + 6); return d.toISOString().slice(0, 10); };
export const dDate = (d: string | Date) => new Date(typeof d === 'string' && d.length === 10 ? d + 'T12:00:00Z' : d).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' });

export const ORDER_STATUS: Record<string, string> = { en_attente_paiement: 'En attente de paiement', rdv_a_fixer: 'Demande d\'échelonnement à valider', contrat_signe: 'Échelonnement validé · contact en cours', payee: 'Payée', en_preparation: 'En préparation', expediee: 'Expédiée', en_livraison: 'En cours de livraison', livree: 'Livrée', annulee: 'Annulée', remboursee: 'Remboursée' };
/* Étapes du suivi de livraison affichées au client */
export const TRACK_STEPS: [string, string][] = [['recue', 'Commande reçue'], ['payee', 'Payée'], ['en_preparation', 'En préparation'], ['expediee', 'Expédiée'], ['en_livraison', 'En cours de livraison'], ['livree', 'Livrée']];
export const trackIndex = (st: string) => ({ en_attente_paiement: 0, rdv_a_fixer: 0, contrat_signe: 0, payee: 1, en_preparation: 2, expediee: 3, en_livraison: 4, livree: 5 } as Record<string, number>)[st] ?? -1;
/* Nuancier des coloris (pastilles sur la fiche produit) */
export const SWATCH: Record<string, string> = { 'Argent': '#d9dadc', 'Blanc': '#f6f6f4', 'Bleu': '#3b6fd8', 'Bleu ciel': '#9cc8ec', 'Bleu givré': '#a9c4dd', 'Bleu nuit': '#1f2a44', 'Bordeaux': '#4a2b2f', 'Crème': '#f1e9d6', 'Doré': '#d8b56a', 'Glacier': '#b0bccd', 'Graphite': '#45474b', 'Gris': '#8e9196', 'Jaune': '#f2d24b', 'Kaki': '#7d7a52', 'Lumière stellaire': '#f0e6d8', 'Menthe': '#b7e3cf', 'Minuit': '#232a36', 'Noir': '#1d1d1f', 'Noir minuit': '#191c24', 'Noir sidéral': '#2b2c30', 'Or moka': '#b89585', 'Or rose': '#e8b9a8', 'Orange': '#f08a3c', 'Rose': '#f3b8c8', 'Rouge': '#c8262f', 'Titane': '#a8a49b', 'Titane argent': '#d6d6d3', 'Titane blanc': '#ecebe7', 'Titane bleu': '#3d4757', 'Titane désert': '#c2a98a', 'Titane naturel': '#bab4a8', 'Titane noir': '#3c3c3e', 'Vert': '#3e8e57', 'Vert océan': '#3d7f76', 'Violet': '#7a4fb5', 'Violet lavande': '#c3b2e3' };
const nrm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export const swatchOf = (n: string) => SWATCH[n] || (Object.entries(SWATCH).sort((a, b) => b[0].length - a[0].length).find(([k]) => nrm(n).startsWith(nrm(k))) || [0, '#c8cbc4'])[1];
export const isColorGroup = (k: string) => /^(couleur|coloris|teinte)/i.test(k);
export const variantOrder = (k: string) => isColorGroup(k) ? 0 : /^mod[eè]le/i.test(k) ? 1 : /^(capacit|stockage|m[ée]moire)/i.test(k) ? 2 : 3;
export const PROVIDERS: Record<string, string> = { cinetpay: 'CinetPay — mobile money et carte bancaire', intouch: 'Orange Money ou MTN MoMo (Cameroun)', flutterwave: 'Flutterwave — carte, mobile money, virement', stripe: 'Stripe — carte bancaire internationale' };
export const PAY_LABEL = (k: string) => k === 'tranches' ? 'Paiement échelonné (après validation)' : k === 'solde' ? 'Solde Dolvebi' : PROVIDERS[k] || k;
/* Paiement échelonné : réservé aux iPhone, sur demande validée par le super administrateur ; +40 % sur le prix. */
export const ECHELON_PCT = 40;
export const isEchelonnable = (p: { name: string; brand?: string }) => /\biphone\b/i.test(p.name);
export const echelonPrice = (xaf: number) => Math.ceil(xaf * (100 + ECHELON_PCT) / 100 / 100) * 100;
export const TRANCHES_MIN = 100000;
export function mondayISO(d = new Date()) { const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())); x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 6) % 7)); return x.toISOString().slice(0, 10); }

/* Identifiant public d'un produit : DV-10001, DV-10002… (à donner à l'assistance) */
export const productRef = (id: number) => 'DV-' + (10000 + id);
export const parseProductRef = (q: string) => { const m = String(q || '').trim().match(/^(?:dv[\s-]?)?(\d{5,6})$/i); return m && +m[1] > 10000 ? +m[1] - 10000 : null; };

/* Mot de passe : 8 caractères minimum, avec majuscule, minuscule, chiffre et symbole */
export const passwordIssue = (p: string) => p.length < 8 ? 'Le mot de passe doit contenir au moins 8 caractères.'
  : !/[A-Z]/.test(p) ? 'Ajoutez au moins une lettre majuscule.' : !/[a-z]/.test(p) ? 'Ajoutez au moins une lettre minuscule.'
  : !/\d/.test(p) ? 'Ajoutez au moins un chiffre.' : !/[^A-Za-z0-9]/.test(p) ? 'Ajoutez au moins un symbole (par exemple ! ? @ # %).' : null;

/* Indicatifs téléphoniques : [code ISO, pays, indicatif] */
export const COUNTRIES: [string, string, number][] = [['CM','Cameroun',237],['CI','Côte d\'Ivoire',225],['SN','Sénégal',221],['GA','Gabon',241],['CG','Congo',242],['CD','RD Congo',243],['TD','Tchad',235],['CF','Centrafrique',236],['GQ','Guinée équatoriale',240],['BJ','Bénin',229],['TG','Togo',228],['BF','Burkina Faso',226],['ML','Mali',223],['NE','Niger',227],['GN','Guinée',224],['MR','Mauritanie',222],['MA','Maroc',212],['DZ','Algérie',213],['TN','Tunisie',216],['NG','Nigeria',234],['GH','Ghana',233],['KE','Kenya',254],['RW','Rwanda',250],['BI','Burundi',257],['MG','Madagascar',261],['MU','Maurice',230],['KM','Comores',269],['DJ','Djibouti',253],['ZA','Afrique du Sud',27],['EG','Égypte',20],['ET','Éthiopie',251],['UG','Ouganda',256],['TZ','Tanzanie',255],['AO','Angola',244],['FR','France',33],['BE','Belgique',32],['CH','Suisse',41],['LU','Luxembourg',352],['DE','Allemagne',49],['IT','Italie',39],['ES','Espagne',34],['PT','Portugal',351],['GB','Royaume-Uni',44],['NL','Pays-Bas',31],['CA','Canada',1],['US','États-Unis',1],['BR','Brésil',55],['HT','Haïti',509],['AE','Émirats arabes unis',971],['SA','Arabie saoudite',966],['QA','Qatar',974],['TR','Turquie',90],['CN','Chine',86],['IN','Inde',91],['JP','Japon',81]];
export const flag = (iso: string) => iso.toUpperCase().replace(/./g, ch => String.fromCodePoint(127397 + ch.charCodeAt(0)));
/** "+237 691386669" si le numéro est complet, sinon null */
export function phoneOf(iso: string, num: string) {
  const c = COUNTRIES.find(x => x[0] === iso), d = String(num || '').replace(/[^\d]/g, '');
  return c && d.length >= 6 && d.length <= 14 ? `+${c[2]} ${d}` : null;
}
export const ID_TYPES: Record<string, string> = { cni: "Carte nationale d'identité", passeport: 'Passeport', permis: 'Permis de conduire' };
