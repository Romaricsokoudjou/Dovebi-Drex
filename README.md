# Dolvebi — application web

Marketplace (portail Rayons), affiliation et réseau de distributeurs, avec points par produit, clôture hebdomadaire, réseau Pro sur 3 générations, retraits et administration complète.

**Technologies** : Next.js 15 (App Router, Server Actions) · TypeScript · PostgreSQL · Drizzle ORM · paiements Flutterwave, Stripe et CinetPay · e-mails Resend. Hébergement : Cloudflare Workers (OpenNext), base PostgreSQL Neon, code sur GitHub.

---

## 1. Essayer en local (5 minutes, sans aucun compte)

Prérequis : [Node.js 20 ou plus](https://nodejs.org).

```bash
npm install
cp .env.example .env
```

Dans `.env`, mettez :

```
DATABASE_URL=pglite:./.data/dev
AUTH_SECRET=une-phrase-secrete-de-plus-de-32-caracteres
APP_URL=http://localhost:3000
PAYMENT_SANDBOX=true
EMAIL_DEV_LOG=true
ADMIN_EMAIL=vous@exemple.com
ADMIN_PASSWORD=UnMotDePasse2026!
```

Puis :

```bash
npm run setup     # crée les tables, les 37 rayons, les 246 produits et le super administrateur
npm run dev       # http://localhost:3000
```

`pglite` est une base PostgreSQL embarquée : rien à installer. Les codes de vérification (OTP) et les quittances s'affichent dans le terminal. Les paiements sont simulés : un bandeau orange « Environnement de recette » le rappelle.

Connectez-vous avec `ADMIN_EMAIL` / `ADMIN_PASSWORD`, puis saisissez le code affiché dans le terminal : le menu **Gestion** apparaît.

## 2. Mise en production (GitHub + Cloudflare Workers + Neon)

1. **Base de données** — projet Neon « Dolvebi Drex » (Francfort). Les migrations et les données de départ y sont appliquées ; pour les suivantes : `DATABASE_URL=… npm run db:migrate`.
2. **Cloudflare** — *Workers & Pages → Create → Import a repository* → `Dovebi-Drex`. Commande de construction : `npx opennextjs-cloudflare build` ; commande de déploiement : `npx opennextjs-cloudflare deploy`. Chaque commit sur `main` redéploie le site.
3. **Variables du Worker** (*Settings → Variables and Secrets*, type « Secret » pour les clés) :
   - `DATABASE_URL` : chaîne Neon *pooled* ;
   - `AUTH_SECRET` : longue phrase secrète (32 caractères minimum, ne jamais la changer : elle protège les sessions, les pièces d'identité et la tâche planifiée) ;
   - `APP_URL` : adresse publique (ex. `https://dolvebi-drex.<compte>.workers.dev`, puis votre domaine) ;
   - `RESEND_API_KEY` et `EMAIL_FROM` (ex. `Dolvebi <no-reply@dolvebi.com>`) ;
   - `CINETPAY_API_KEY`, `CINETPAY_SITE_ID`, et les `INTOUCH_…` (voir `.env.example`) ;
   - `PAYMENT_SANDBOX=false`, `EMAIL_DEV_LOG=false`.
4. **Tâche planifiée** — déclarée dans `wrangler.jsonc` (toutes les 15 minutes) : validation des points après livraison et clôture hebdomadaire du lundi 00 h UTC.
5. **Notifications de paiement** — CinetPay : `APP_URL/api/webhooks/cinetpay` (renseignée automatiquement à chaque paiement). InTouch : adresse de rappel signée, envoyée avec chaque demande de paiement.
6. **E-mails** — domaine `dolvebi.com` déclaré chez Resend ; ajoutez ses enregistrements DNS puis vérifiez-le.
7. **Offre Cloudflare** — l'offre gratuite limite chaque requête à 10 ms de calcul ; la vérification des mots de passe et les pages riches la dépassent. L'offre **Workers Paid** (5 $ par mois) est nécessaire pour une boutique en production.
8. **Essai local dans le moteur Cloudflare** — `npm run cf:preview` (variables dans `.dev.vars`).

## 3. Règles métier

| Sujet | Règle appliquée |
|---|---|
| POINT | 1 PT = 1 $ = 550 FCFA, fixe (1 € = 655,957 FCFA). Montants stockés en centièmes entiers, affichés « PT 1 250,75 ». |
| Points du vendeur | Fixés sur chaque produit (par défaut 3 % du prix de vente, réglable dans Gestion → Plan de gains), visibles sur la fiche par les distributeurs. |
| Distributeur | Gratuit, activé depuis l'espace avec le code d'un parrain distributeur (racine : DREX0001). |
| Distributeur Pro certifié | 6 500 FCFA payés en ligne ; 2 300 FCFA de prime au parrain, le reste à l'administration. Perçoit 1,5 % / 1 % / 0,5 % du prix des ventes de ses générations 1 à 3. |
| Cycle | Paiement vérifié → points « en attente » → livraison → points de la semaine → clôture le lundi 00 h (UTC) : conversion sur le solde disponible, compteur remis à zéro. Annulation ou remboursement → points repris. |
| Zones | XAF, XOF, EUR, USD détectées automatiquement (fuseau horaire, puis indicatif du téléphone à l'inscription). Chaque produit est vendu dans une ou plusieurs zones ; les visiteurs ne voient que les produits de leur zone. |
| Langues | Français, anglais, espagnol (sélecteur FR · EN · ES). |
| Transferts | Depuis le solde disponible, par identifiant DRE…, mot de passe exigé, plafond sur 24 h. |
| Achat par lien affilié | `/a/CODE/produit` : le client commande sans compte, quittance par e-mail. Attribution conservée 30 jours. |
| Inscription | Compte client, sans code de parrainage. Numéros d'appel et WhatsApp obligatoires, OTP par e-mail. Les coordonnées s'exportent en CSV depuis Gestion → Comptes. |
| Rôles | Super administrateur (tout, crée les rôles et l'équipe), administrateur financier, administrateur catalogue, logistique, service client, et rôles sur mesure. |
| Suivi de livraison | `/suivi/RÉFÉRENCE` : étapes, transporteur, n° de suivi, date estimée, message de l'équipe. |
| Identité | Pour transférer ou retirer : pièce officielle validée par l'administration, chiffrée (AES-256-GCM), consultations journalisées. |
| Fournisseur | NIF et registre de commerce validés par l'administration ; 10 % prélevés par défaut. |
| 3 tranches | À partir de 100 000 FCFA, contrat signé au bureau, premier versement électronique. |

## 4. Sécurité

- Mots de passe chiffrés (bcrypt, coût 12) ; verrouillage 15 minutes après 5 échecs.
- Code OTP à 6 chiffres haché, valable 5 minutes, 5 essais, 3 renvois, 60 secondes entre deux envois.
- Sessions en cookie `httpOnly` (jeton haché en base, 30 jours) ; limitation de débit en base.
- Un paiement n'est jamais validé sur la foi d'une redirection ou d'un webhook : le serveur interroge l'API du prestataire, contrôle le montant et la devise, de façon idempotente (aucun double crédit).
- Chaque mouvement de solde se fait dans une transaction, sur une ligne verrouillée, avec contrôle « jamais négatif » et une écriture non modifiable dans le registre.
- Rôles : membre, support client, logistique, finance, administrateur, super administrateur.
- Journal d'audit de toutes les actions sensibles ; alertes automatiques : auto-achat, auto-parrainage (même adresse IP), abus de codes OTP, double paiement, montant incohérent, solde négatif après remboursement.

## 5. Arborescence

```
src/app/              pages : accueil, rayons, produit, recherche, panier, commande, authentification, légal
src/app/espace/       espace membre (15 pages)
src/app/admin/        administration (18 pages)
src/app/api/          retour de paiement, webhooks, tâche planifiée
src/app/actions.ts    toutes les actions de formulaire (côté serveur)
src/server/           logique métier : auth, finance (commissions, portefeuille), paiements, commandes, e-mails
src/db/schema.ts      schéma de la base (20 tables)
drizzle/              migrations SQL
data/catalog.json     catalogue initial : 37 rayons (avec visuels de couverture), 441 catégories, 246 produits
tests/                tests du moteur financier (npm test)
```

## 6. Mise en ligne pas à pas (checklist du jour J)

1. Cloudflare : Worker importé depuis GitHub, variables complètes (section 2), `PAYMENT_SANDBOX=false`, `EMAIL_DEV_LOG=false`.
2. Resend : domaine vérifié, clé API enregistrée dans le Worker.
3. Connectez-vous avec Direction@dolvebi.com (identifiant DREX0001), changez le mot de passe provisoire, créez l'équipe dans *Gestion → Équipe et rôles*.
4. Faites une commande réelle de faible montant avec CinetPay puis avec Orange Money / MTN (InTouch), puis remboursez-les.

## 7. À faire avant le lancement commercial

- **Prix** : les coûts d'achat du catalogue initial sont des estimations, marquées « estimé » dans Gestion → Produits. Remplacez-les par vos prix fournisseurs.
- **Photos** : depuis Gestion › Produits, envoyez les photos réelles directement depuis l'ordinateur ou le téléphone (8 par produit). Les visuels des rayons se remplacent depuis Gestion › Catégories (« Changer le visuel »). Les visuels livrés dans `public/img/rayons/` sont provisoires.
- **Stockage des images** : renseignez `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` et `CLOUDINARY_API_SECRET` pour stocker les photos sur Cloudinary (recommandé en production). Sans ces variables, les images sont conservées dans PostgreSQL et servies par `/api/media/…`. Toutes les images sont vérifiées (JPEG, PNG ou WebP réels), redimensionnées et converties en WebP côté serveur.
- **Photo de profil** : chaque membre ajoute, change ou retire sa photo depuis Mon espace › Profil ; elle apparaît dans le tableau de bord, la barre latérale, la liste des filleuls et la gestion des membres.
- **Suppression de produits** : un produit qui n'a jamais été commandé est supprimé définitivement ; un produit présent dans des commandes est seulement retiré des rayons, pour préserver l'historique comptable.
- **Vidéo** : renseignez l'adresse de la vidéo de présentation (MP4, format 19:9) dans Gestion → Paramètres.
- **Juridique** : les documents juridiques (`src/lib/legal.ts`) sont une base de rédaction. Faites-les valider par un juriste, ainsi que le modèle de rémunération et les flux financiers (OHADA, COBAC/CEMAC, protection des données), avant l'ouverture au public.
