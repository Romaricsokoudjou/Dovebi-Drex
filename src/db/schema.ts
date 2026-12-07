import { pgTable, text, integer, bigint, boolean, timestamp, jsonb, numeric, date, uniqueIndex, index, serial } from 'drizzle-orm/pg-core';

const big = (name: string) => bigint(name, { mode: 'number' }).notNull().default(0);
const ts = (name: string) => timestamp(name, { withTimezone: true });
const created = () => ts('created_at').notNull().defaultNow();

/* ---------- Comptes ---------- */
export const users = pgTable('users', {
  id: text('id').primaryKey(),
  email: text('email').notNull(),
  passwordHash: text('password_hash').notNull(),
  name: text('name').notNull(),
  firstName: text('first_name').notNull().default(''),
  lastName: text('last_name').notNull().default(''),
  whatsapp: text('whatsapp').notNull().default(''),
  mode: text('mode').notNull().default('business'),          // business | acheteur
  gradeLocked: text('grade_locked'),                          // grade fixé par l'administration
  staffNote: text('staff_note').notNull().default(''),
  phone: text('phone').notNull().default(''),
  country: text('country').notNull().default(''),
  currency: text('currency').notNull().default('XAF'),
  code: text('code').notNull(),                         // identifiant public DRE + 5 caractères
  sponsorId: text('sponsor_id'),
  role: text('role').notNull().default('membre'),       // membre | support | finance | logistique | admin | superadmin
  grade: text('grade').notNull().default('debutant'),
  emailVerifiedAt: ts('email_verified_at'),
  blocked: boolean('blocked').notNull().default(false),
  failedLogins: integer('failed_logins').notNull().default(0),
  lockedUntil: ts('locked_until'),
  memberUntil: ts('member_until'),
  partnerAt: ts('partner_at'),                               // distributeur (gratuit) depuis
  proAt: ts('pro_at'),                                       // Distributeur Pro certifié depuis
  signupIp: text('signup_ip').notNull().default(''),
  avatar: text('avatar'),
  createdAt: created(),
}, t => [uniqueIndex('users_email_uq').on(t.email), uniqueIndex('users_code_uq').on(t.code), index('users_sponsor_idx').on(t.sponsorId)]);

export const otpCodes = pgTable('otp_codes', {
  id: serial('id').primaryKey(),
  userId: text('user_id').notNull(),
  purpose: text('purpose').notNull(),                   // login | signup | reset
  codeHash: text('code_hash').notNull(),
  expiresAt: ts('expires_at').notNull(),
  attempts: integer('attempts').notNull().default(0),
  resends: integer('resends').notNull().default(0),
  lastSentAt: ts('last_sent_at').notNull().defaultNow(),
  consumedAt: ts('consumed_at'),
  createdAt: created(),
}, t => [index('otp_user_idx').on(t.userId)]);

export const sessions = pgTable('sessions', {
  id: serial('id').primaryKey(),
  userId: text('user_id').notNull(),
  tokenHash: text('token_hash').notNull(),
  expiresAt: ts('expires_at').notNull(),
  ip: text('ip').notNull().default(''),
  userAgent: text('user_agent').notNull().default(''),
  createdAt: created(),
}, t => [uniqueIndex('sessions_token_uq').on(t.tokenHash)]);

export const rateLimits = pgTable('rate_limits', {
  key: text('key').primaryKey(),
  count: integer('count').notNull().default(0),
  windowStart: ts('window_start').notNull().defaultNow(),
});

/* ---------- Catalogue ---------- */
export type Variant = { k: string; o: ([string, number] | [string, number, number])[] };  // 3e valeur 0 = option épuisée
export const categories = pgTable('categories', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  parentId: text('parent_id'),
  level: integer('level').notNull(),
  icon: text('icon'),
  image: text('image'),
  position: integer('position').notNull().default(0),
  hidden: boolean('hidden').notNull().default(false),
}, t => [index('cat_parent_idx').on(t.parentId)]);

export const products = pgTable('products', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull(),
  categoryId: text('category_id').notNull(),
  brand: text('brand').notNull(),
  name: text('name').notNull(),
  model: text('model').notNull().default(''),
  description: text('description').notNull().default(''),
  specs: jsonb('specs').$type<[string, string][]>().notNull().default([]),
  variants: jsonb('variants').$type<Variant[]>().notNull().default([]),
  variantImages: jsonb('variant_images').$type<Record<string, string[]>>().notNull().default({}),
  zones: jsonb('zones').$type<string[]>().notNull().default([]),   // vide = toutes les zones monétaires
  priceXaf: integer('price_xaf').notNull(),
  oldPriceXaf: integer('old_price_xaf'),
  costXaf: integer('cost_xaf').notNull().default(0),
  costEstimated: boolean('cost_estimated').notNull().default(true),
  pointsCents: integer('points_cents').notNull().default(0),  // POINTS générés par vente (en centièmes)
  stock: integer('stock').notNull().default(0),
  warrantyMonths: integer('warranty_months').notNull().default(0),
  images: jsonb('images').$type<string[]>().notNull().default([]),
  supplierId: text('supplier_id'),                            // null = stock Dolvebi
  commissionPct: integer('commission_pct').notNull().default(10), // prélèvement Dolvebi sur les produits fournisseurs
  active: boolean('active').notNull().default(true),
  createdAt: created(),
  updatedAt: ts('updated_at').notNull().defaultNow(),
}, t => [uniqueIndex('products_slug_uq').on(t.slug), index('products_cat_idx').on(t.categoryId)]);

/* ---------- Commandes et paiements ---------- */
export type Tracking = { carrier?: string; no?: string; eta?: string; url?: string; note?: string; steps?: { st: string; d: string }[] };
export type OrderItem = { productId: number; slug: string; name: string; sel: Record<string, string>; qty: number; unitXaf: number; costXaf: number; pointsCents: number };
export const orders = pgTable('orders', {
  id: text('id').primaryKey(),
  ref: text('ref').notNull(),
  kind: text('kind').notNull().default('vente'),       // vente | adhesion
  userId: text('user_id'),
  buyerName: text('buyer_name').notNull(),
  buyerEmail: text('buyer_email').notNull(),
  buyerPhone: text('buyer_phone').notNull(),
  buyerWhatsapp: text('buyer_whatsapp').notNull().default(''),
  buyerCountry: text('buyer_country').notNull(),
  address: text('address').notNull().default(''),
  zone: text('zone').notNull().default(''),
  note: text('note').notNull().default(''),
  items: jsonb('items').$type<OrderItem[]>().notNull().default([]),
  subtotalXaf: integer('subtotal_xaf').notNull(),
  discountXaf: integer('discount_xaf').notNull().default(0),
  promoCode: text('promo_code'),
  shippingXaf: integer('shipping_xaf').notNull().default(0),
  totalXaf: integer('total_xaf').notNull(),
  payMethod: text('pay_method').notNull(),             // flutterwave | stripe | cinetpay
  status: text('status').notNull().default('en_attente_paiement'),
  affiliateId: text('affiliate_id'),
  via: text('via').notNull().default(''),              // lien | code
  linkId: integer('link_id'),
  pointsCents: integer('points_cents').notNull().default(0),
  commissionState: text('commission_state').notNull().default('aucune'),  // aucune | en_attente | disponible | annulee | bloquee
  buyerIp: text('buyer_ip').notNull().default(''),
  paidAt: ts('paid_at'),
  deliveredAt: ts('delivered_at'),
  assignedTo: text('assigned_to'),               // collaborateur chargé de contacter le client (paiement échelonné)
  tracking: jsonb('tracking').$type<Tracking>().notNull().default({}),
  createdAt: created(),
}, t => [uniqueIndex('orders_ref_uq').on(t.ref), index('orders_user_idx').on(t.userId), index('orders_aff_idx').on(t.affiliateId)]);

export const payments = pgTable('payments', {
  id: serial('id').primaryKey(),
  orderId: text('order_id').notNull(),
  provider: text('provider').notNull(),
  txRef: text('tx_ref').notNull(),
  providerTxId: text('provider_tx_id'),
  amountXaf: integer('amount_xaf').notNull(),
  status: text('status').notNull().default('initie'),  // initie | reussi | echoue
  raw: jsonb('raw'),
  createdAt: created(),
  verifiedAt: ts('verified_at'),
}, t => [uniqueIndex('payments_txref_uq').on(t.txRef), uniqueIndex('payments_provider_tx_uq').on(t.provider, t.providerTxId)]);

/* ---------- Portefeuille et registre ---------- */
export const wallets = pgTable('wallets', {
  userId: text('user_id').primaryKey(),
  availableCents: big('available_cents'),     // POINTS disponibles
  pendingCents: big('pending_cents'),         // POINTS en attente
  cashCents: big('cash_cents'),               // solde converti, en centimes de dollar
  reservedCents: big('reserved_cents'),       // montant réservé par un retrait en cours
  volumeCents: big('volume_cents'),           // volume réseau cumulé (soi + filleuls)
  ownVolumeCents: big('own_volume_cents'),
  weekStart: date('week_start'),
  weekCents: big('week_cents'),             // POINTS validés de la semaine en cours
  earnedCents: big('earned_cents'),         // POINTS validés depuis le début
  updatedAt: ts('updated_at').notNull().defaultNow(),
});

export const ledger = pgTable('ledger', {
  id: serial('id').primaryKey(),
  userId: text('user_id').notNull(),
  type: text('type').notNull(),               // commission | liberation | annulation | conversion | transfert_envoye | transfert_recu | retrait | retrait_annule | adhesion | ajustement
  unit: text('unit').notNull().default('pt'), // pt | usd
  amountCents: bigint('amount_cents', { mode: 'number' }).notNull(),
  status: text('status').notNull().default('effectue'),
  ref: text('ref').notNull(),
  orderId: text('order_id'),
  description: text('description').notNull().default(''),
  createdAt: created(),
}, t => [index('ledger_user_idx').on(t.userId)]);

export const commissions = pgTable('commissions', {
  id: serial('id').primaryKey(),
  orderId: text('order_id').notNull(),
  beneficiaryId: text('beneficiary_id').notNull(),
  generation: integer('generation').notNull(),
  rate: numeric('rate', { precision: 5, scale: 2 }).notNull(),
  amountCents: integer('amount_cents').notNull(),
  status: text('status').notNull().default('en_attente'),
  availableAt: ts('available_at'),
  createdAt: created(),
}, t => [uniqueIndex('comm_order_benef_uq').on(t.orderId, t.beneficiaryId, t.generation), index('comm_benef_idx').on(t.beneficiaryId)]);

export const withdrawals = pgTable('withdrawals', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull(),
  amountUsdCents: integer('amount_usd_cents').notNull(),
  localAmount: numeric('local_amount', { precision: 14, scale: 2 }).notNull(),
  currency: text('currency').notNull(),
  method: text('method').notNull(),
  account: text('account').notNull(),
  status: text('status').notNull().default('en_attente'),   // en_attente | payee | refusee
  reference: text('reference'),
  note: text('note'),
  processedBy: text('processed_by'),
  createdAt: created(),
  processedAt: ts('processed_at'),
}, t => [index('wd_user_idx').on(t.userId)]);

export const transfers = pgTable('transfers', {
  id: text('id').primaryKey(),
  fromId: text('from_id').notNull(),
  toId: text('to_id').notNull(),
  amountCents: integer('amount_cents').notNull(),
  createdAt: created(),
}, t => [index('tr_from_idx').on(t.fromId)]);

export const links = pgTable('links', {
  id: serial('id').primaryKey(),
  userId: text('user_id').notNull(),
  productId: integer('product_id').notNull(),
  clicks: integer('clicks').notNull().default(0),
  createdAt: created(),
}, t => [uniqueIndex('links_user_product_uq').on(t.userId, t.productId)]);

export const notifications = pgTable('notifications', {
  id: serial('id').primaryKey(),
  userId: text('user_id'),                    // null = annonce à tous
  body: text('body').notNull(),
  readAt: ts('read_at'),
  createdAt: created(),
}, t => [index('notif_user_idx').on(t.userId)]);

export const auditLogs = pgTable('audit_logs', {
  id: serial('id').primaryKey(),
  actorId: text('actor_id'),
  action: text('action').notNull(),
  target: text('target').notNull().default(''),
  details: jsonb('details'),
  ip: text('ip').notNull().default(''),
  createdAt: created(),
});

export const fraudFlags = pgTable('fraud_flags', {
  id: serial('id').primaryKey(),
  kind: text('kind').notNull(),
  userId: text('user_id'),
  orderId: text('order_id'),
  details: text('details').notNull().default(''),
  resolved: boolean('resolved').notNull().default(false),
  createdAt: created(),
});

export const promoCodes = pgTable('promo_codes', {
  code: text('code').primaryKey(),
  percent: integer('percent').notNull(),
  active: boolean('active').notNull().default(true),
  createdAt: created(),
});

export const settings = pgTable('settings', {
  key: text('key').primaryKey(),
  value: jsonb('value').notNull(),
});

export const testimonials = pgTable('testimonials', {
  id: serial('id').primaryKey(),
  body: text('body').notNull(),
  author: text('author').notNull(),
  createdAt: created(),
});

/* Images stockées en base lorsque aucun stockage cloud (Cloudinary) n'est configuré */
export const media = pgTable('media', {
  id: text('id').primaryKey(),
  mime: text('mime').notNull(),
  data: text('data').notNull(),          // contenu encodé en base64
  bytes: integer('bytes').notNull(),
  ownerId: text('owner_id'),
  createdAt: created(),
});

/* ---------- Fournisseurs (anciennement vendeurs) ---------- */
export const suppliers = pgTable('suppliers', {
  userId: text('user_id').primaryKey(),
  shop: text('shop').notNull(),
  rccm: text('rccm').notNull(),
  nif: text('nif').notNull(),
  country: text('country').notNull(),
  city: text('city').notNull(),
  phone: text('phone').notNull(),
  products: text('products').notNull().default(''),
  docId: text('doc_id').notNull(),                       // registre de commerce, stockage privé
  docName: text('doc_name').notNull().default(''),
  status: text('status').notNull().default('en_attente'), // en_attente | valide | refuse
  note: text('note').notNull().default(''),
  submittedAt: ts('submitted_at').notNull().defaultNow(),
  decidedAt: ts('decided_at'),
  decidedBy: text('decided_by'),
});

/* ---------- Vérification d'identité ---------- */
export const kyc = pgTable('kyc', {
  userId: text('user_id').primaryKey(),
  docType: text('doc_type').notNull(),                   // cni | passeport | permis
  docNumber: text('doc_number').notNull(),
  expiresOn: date('expires_on').notNull(),
  rectoId: text('recto_id').notNull(),
  versoId: text('verso_id'),
  status: text('status').notNull().default('en_attente'), // en_attente | valide | refuse
  note: text('note').notNull().default(''),
  submittedAt: ts('submitted_at').notNull().defaultNow(),
  decidedAt: ts('decided_at'),
  decidedBy: text('decided_by'),
});

/* Pièces sensibles (identité, registre de commerce) : chiffrées (AES-256-GCM), jamais publiques */
export const privateFiles = pgTable('private_files', {
  id: text('id').primaryKey(),
  ownerId: text('owner_id').notNull(),
  purpose: text('purpose').notNull(),                    // kyc | registre
  mime: text('mime').notNull(),
  name: text('name').notNull().default(''),
  iv: text('iv').notNull(),
  tag: text('tag').notNull(),
  data: text('data').notNull(),                          // contenu chiffré, base64
  bytes: integer('bytes').notNull(),
  createdAt: created(),
}, t => [index('pf_owner_idx').on(t.ownerId)]);

/* Clôtures hebdomadaires : points de la semaine convertis et versés sur le solde disponible */
export const weekCloses = pgTable('week_closes', {
  id: serial('id').primaryKey(),
  userId: text('user_id').notNull(),
  weekStart: date('week_start').notNull(),
  cents: bigint('cents', { mode: 'number' }).notNull(),
  createdAt: created(),
}, t => [uniqueIndex('week_closes_uq').on(t.userId, t.weekStart)]);
