# Conformité au cahier des charges Dolvebi

Correspondance entre les instructions du projet et l'application livrée.

| Exigence | Où la trouver |
|---|---|
| Application web dynamique, sécurisée, évolutive (pas un site vitrine) | Next.js 15 + PostgreSQL, logique dans `src/server/` |
| Écran de chargement circulaire, logo mis en avant | `src/components/Shell.tsx` (anneau animé autour du badge Dolvebi) |
| Mobile-first, Android et iPhone | barre d'onglets mobile, rail latéral sur ordinateur, `globals.css` |
| Landing page premium distincte de l'authentification | `/` (accueil public) ; `/connexion`, `/inscription` à part |
| Navigation fixe, Hero, fonctionnalités, vitrine, avantages, tarifs, FAQ, CTA, pied de page | `src/app/page.tsx` |
| Témoignages clients authentiques | Gestion → Messages (publiés uniquement s'ils sont saisis) |
| Portail Rayons séparé, 37 rayons avec visuels de couverture, sous-catégories, 5 niveaux | `/rayons`, `/rayons/[id]`, `public/img/rayons/`, `data/catalog.json` (441 catégories) |
| Fiche produit avec URL propre | `/produit/[slug]` + données structurées schema.org |
| Recherche, catégories, promotions, panier, paiement, commandes | `/recherche`, `/promotions`, `/panier`, `/commande`, `/commande/[id]` |
| Authentification e-mail + mot de passe + OTP 6 chiffres, 5 min, renvoi, limite d'essais, anti-abus | `src/server/auth.ts`, `/verification` |
| Tableau de bord membre | `/espace` |
| Portefeuille, solde en POINT (2 décimales), conversion POINT → $ → devise locale, solde disponible | `/espace/portefeuille`, `src/server/finance.ts` |
| Retraits, historique financier | `/espace/retrait`, `/espace/historique` |
| Ventes, commissions, liens affiliés (suivi des visites) | `/espace/ventes`, `/espace/commissions`, `/espace/liens`, `/a/CODE/produit` |
| Points de la semaine (lundi → dimanche, remise à zéro) | tableau de bord, colonne `week_*` des portefeuilles |
| Compteur des points générés par tout le réseau | accueil public et tableau de bord |
| Transfert de points par identifiant DRE… | `/espace/transfert` (mot de passe + plafond 24 h) |
| Parrainage : code, lien, filleuls, suivi des inscriptions | `/espace/parrainage`, `/rejoindre/CODE` |
| Profil, notifications, paramètres, assistance et FAQ | `/espace/profil`, `/espace/notifications`, `/espace/parametres`, `/espace/assistance` |
| Achat sans compte via lien affilié, sans proposition de compte, message, aucun paiement en espèces, quittance par e-mail | `/a/CODE/produit` → `/commande` ; quittance envoyée à la confirmation |
| Commission en attente puis disponible après vérification | `src/server/finance.ts` (`onOrderPaid`, `markDelivered`, `releaseDue`) + tâche planifiée |
| Grades Débutant → Senior Drex, générations 2 à 10 | Gestion → Plan Drex (réglable) |
| Adhésion Drex annuelle (10 000 FCFA) | `/espace/adhesion` (solde ou paiement en ligne) |
| Paiements par API et agrégateurs internationaux (sans MTN/Orange en direct) | Flutterwave, Stripe, CinetPay — `src/server/payments.ts` |
| Paiements et retraits confirmés par le backend, identifiant unique, montant, date, statut | tables `payments`, `withdrawals`, `ledger` |
| Aucun utilisateur ne peut modifier son solde | toutes les écritures passent par des transactions serveur verrouillées |
| Admin : utilisateurs, produits, catégories, stocks, commandes, paiements, commissions, Pools, retraits, remboursements, affiliations, parrainage, statistiques, journal, rôles | `/admin/*` (18 pages) |
| Niveaux d'autorisation | rôles membre, support, logistique, finance, administrateur, super administrateur |
| Anti-fraude : faux comptes, auto-parrainage, auto-achats, manipulation de solde, abus OTP, doubles paiements, doubles retraits, remboursements | `src/server/auth.ts`, `finance.ts`, `payments.ts`, Gestion → Alertes |
| Registre comptable traçable | table `ledger` (écritures non modifiées), journal d'audit |
| SEO : titres, descriptions, URL propres, Open Graph, sitemap, robots.txt | métadonnées Next.js, `/sitemap.xml`, `/robots.txt` |
| Performances : images différées, pagination, requêtes optimisées | `loading="lazy"`, pagination des listes d'administration, index SQL |
| Documents juridiques (9 politiques) | `/legal/*`, texte dans `src/lib/legal.ts` |
| Documentation technique | `README.md` |
| Vérifications réglementaires (Cameroun, CEMAC) avant lancement | à réaliser avec un juriste (voir README §6) |

## Ajouts (version 3)

| Exigence | Où |
|---|---|
| Photo de profil du membre (ajout, remplacement, retrait) | `/espace/profil`, `avatarAction`, `src/server/storage.ts` |
| Affichage de la photo : tableau de bord, barre latérale, filleuls, gestion des membres | `Avatar` dans `src/components/ui.tsx` |
| Stockage cloud des images (Cloudinary) ou base de données à défaut | `src/server/storage.ts`, `/api/media/[id]`, table `media` |
| Admin : ajouter et supprimer des produits, photos envoyées depuis l'appareil | `/admin/produits`, `/admin/produits/[id]`, `productAction` |
| Admin : changer le visuel d'un rayon, supprimer une catégorie vide | `/admin/categories`, `categoryAction` |
| 37 rayons du nouveau cahier des charges | `data/catalog.json`, migration `drizzle/0001_images.sql` |

## Ajouts (version 4)

| Exigence | Où |
|---|---|
| Prénom / nom séparés, prénom utilisé pour saluer | `/inscription`, `/espace/profil`, `users.first_name/last_name` |
| Mot de passe : majuscule, minuscule, chiffre, symbole | `passwordIssue` (`src/lib/shared.ts`), règles visibles à la saisie |
| Numéro d'appel + WhatsApp obligatoires, drapeau et indicatif | `PhoneField` (`src/components/fields.tsx`), inscription, commande, adhésion, profil, fournisseur |
| Code de parrainage obligatoire, nom du parrain affiché, verrouillé via lien | `SponsorField`, `/api/parrain`, `register()` |
| Compte = Distributeur Débutant, mode acheteur / business | `users.mode`, `modeAction`, tableau de bord |
| Bulle « non connecté » sur la commande | `/commande` |
| Identifiant produit DV-xxxxx, recherche directe | `productRef`, `/aller`, `/recherche` |
| Points et lien affilié prêts sur chaque produit (distributeur) | `ProductCard`, fiche produit |
| Vérifier la disponibilité (appel / WhatsApp), Commander via WhatsApp | `src/components/avail.tsx`, fiche produit |
| Produits visibles uniquement dans les rayons, promotions signalées sur le produit | accueil, `/rayons`, `/promotions` redirigé |
| Paiement en 3 tranches sur rendez-vous | `/commande`, `/commande/[id]`, statuts `rdv_a_fixer` / `contrat_signe` |
| Option Fournisseur (NIF + registre), 10 % par vente | `/espace/fournisseur`, `/admin/fournisseurs`, `products.supplier_id/commission_pct` |
| Vérification d'identité obligatoire pour percevoir les commissions | `/espace/identite`, `/admin/identites`, `requireKyc` (`src/server/finance.ts`) |
| Pièces sensibles chiffrées, accès restreint et journalisé | `src/server/private.ts`, `/api/prive/[id]` |
| Adhésion Drex 5 000 FCFA : 2 000 au parrain, 3 000 à l'administration ; masquée au public | `drexSplit`, `/espace/adhesion`, Gestion › Plan |
| Centre de contrôle : navigation groupée, file « À traiter », fiche compte complète | `src/app/admin/layout.tsx`, `/admin`, `/admin/membres/[id]` |
