# Travex Global Forwarding — réservation et cotation expédition

Application web mobile-first permettant à un client de réserver et de coter :

- le transport expédition de son véhicule : **les références du véhicule suffisent** à établir la cotation. Si le client demande l'enlèvement, il ajoute la localisation du véhicule — le **port de départ le plus proche** (Anvers ou Hambourg), la **distance** et le **prix du déplacement** (forfait 227 € couvrant le premier km, puis 0,43 € par km supplémentaire) sont alors calculés automatiquement ;
- un service complémentaire (dédouanement, transport routier, assurance cargo, groupage).

Aucun compte n'est obligatoire : le visiteur peut envoyer une demande dans chaque onglet. Le compte client sert uniquement à conserver ses références et à suivre ses demandes. L'espace administrateur permet de piloter les départs, les ports, le slider, les services, les cotations et les utilisateurs.

---

## Démarrage rapide

Prérequis : **Node.js 20 ou plus**.

```bash
npm install
npm start
```

L'application est disponible sur `http://localhost:3000`.

La base de démonstration est créée automatiquement au premier démarrage (`data/db.json`). Pour la réinitialiser :

```bash
npm run seed
```

> `npm run seed` modifie le fichier de base. Si le serveur tourne déjà, redémarrez-le pour qu'il recharge la base en mémoire.

### Comptes de démonstration

| Rôle | Identifiant | Mot de passe |
|---|---|---|
| Administrateur | `admin@transit.app` | `admin123` |
| Client | `client@transit.app` | `client123` |

La page de connexion propose aussi des boutons « Admin » et « Client » pour entrer en un clic.

### Identité visuelle — « Bleu & Jaune belge »

| Rôle | Valeur | Usage |
|---|---|---|
| Blanc `#FFFFFF` | `--paper` / `--bg` / `--surface` | fond du site — la page reste blanche |
| Bleu nuit `#0E2A47` | `--deep` / `--nav` | chrome sombre (masthead, bandeau CTA, barre admin), texte courant, titres |
| Bleu éclairci `#1B3A5C` | `--deep-700` | tracés, ronds d'extrémité |
| Bleu consultable `#113A5F` | `--logo` | liens et icônes textes sur blanc |
| Jaune belge adouci `#E8D149` | `--gold` | **l’accent unique** (moins lumineux que #FFD500) : boutons primaires, barre de sélection, onglet actif, liserés, focus |
| Jaune pâle `#F7F1CD` | `--gold-bg` | fonds de notice, cartes sélectionnées, onglet actif admin |
| Hairline `#E4E7EC` | `--paper-2` / `--line` | filets bleutés (1 px) |
| Gris bleuté `#4B5563` | `--muted` | textes secondaires |
| Rouge belge `#CE1126` | `--danger` | erreurs uniquement |

Conventions **à-plat intégral — aucune ombre portée nulle part** (cartes, boutons, bandeaux) ; les séparations se font par filets 1 px et ruptures de fond (blanc / bleu nuit / jaune plein). Typographie **ultra-bold uppercase** très trackée (eyebrows, CTA) ; boutons en blocs à 10–14 px de rayon, `2 px` de filet bleu nuit, jaune belge toujours posé sur bleu. Slider **pleine largeur** (`margin: 0`, rayon 0, liseré 6 px jaune en bas), **détaché du contenu** (26–44 px sous le bloc), **hauteur réduite** (240 → 360 px). Navigateur actif = bloc jaune plein. `prefers-reduced-motion` respecté. Navy & Or (v15), Ivory & Signal (v17), Terracotta & Sable (v18) et Bleu & Jaune belge vif (v19–v20) restent dans l'historique Git ; tout le thème est piloté par les variables `:root`.


---

## Fonctionnalités

### Parcours visiteur

- **Page de connexion** avec choix « Se connecter / Créer un compte / Mot de passe oublié » et bouton **Continuer en visiteur**.
- **Accueil** : slider de 5 images (défilement automatique toutes les 5 s, pause au survol/toucher, flèches, indicateurs), puis les services et un bandeau d'appel. Aucun départ, port ni trajet n'est visible sur l'accueil ni dans l'onglet expédition.
- **expédition** : le client ne choisit **rien** qui ressemble à un trajet — ni départ, ni port, ni pays, ni ville d'arrivée. La page ne contient que la demande de cotation. Deux chemins selon l'option d'acheminement :
  - *« Je souhaite que vous déplaciez mon véhicule jusqu'au port »* → un champ **Où se trouve le véhicule ?** avec **saisie assistée** : dès les premières lettres, une liste déroulante propose des villes (répertoire local embarqué, 4 100 villes — aucune requête pendant la frappe, hors ligne compris) ; ↑/↓ pour naviguer, Entrée pour choisir, Échap pour fermer ; **le port de départ n'est pas un choix du client** : c'est le port de chargement le plus proche de la ville saisie, retenu tout seul. La distance est calculée en silence (itinéraire routier, sinon vol d'oiseau) pour produire `227 € + 0,43 € × (km − 1)`, mais **le client ne voit que le montant** : dans le bloc localisation s'affiche uniquement le prix, jamais le kilométrage, jamais le port, jamais aucune ligne d'explication. Sur la page de confirmation ne figure que « Enlèvement estimé : X € ». Le kilométrage et le port partent dans la demande et restent lisibles côté administration.
  - *« Je vais déplacer mon véhicule moi-même jusqu'au port »* → **rien de plus à saisir** : le bloc localisation, la distance et l'estimation disparaissent, la demande ne contient que les références du véhicule et les coordonnées.
- **Deux étapes** : l’étape 1 (Expédition) ne contient que **véhicule + acheminement + destination** (et la cotation). Le bouton **Votre expédition** capture un brouillon côté client et mène à une **page cachée** (`#/roro/coordonnees`, non liée dans la navigation, accès direct sans étape 1 → retour sur l’étape 1) qui reprend **uniquement « Vos coordonnées »** ; le récapitulatif du brouillon (véhicule, acheminement, destination) y est affiché pour rappel, avec un lien « Modifier ».
  - **Coordonnées (étape 2, uniquement pour Expédition)** : deux blocs — **Expéditeur** (nom complet, téléphone / WhatsApp, e-mail, **adresse complète**) et **Destinataire du véhicule** (nom, téléphone / WhatsApp, e-mail, **adresse**) — tous obligatoires, car livraison et documents d’export en dépendent. La commande part avec le bouton **Envoyer ma commande**. Les cinq nouveaux champs (adresse expéditeur, nom/contact/e-mail/adresse destinataire) partent avec la demande, apparaissent sur la confirmation, dans l’e-mail client et dans l’alerte admin, et restent visibles côté administration (fiche demande : bloc « Destinataire du véhicule »).
  Ni carte, ni GPS, ni sélecteur de port : Travex attribue le navire, le port d'arrivée et la date de dépôt dans la réponse — le client n'a jamais à les choisir.
- **Autres services** : 4 services avec page de cotation dédiée.
- **Confirmation** : numéro de demande généré (`RR-2026-0001`, `CT-2026-0001`, `SV-2026-0001`), récapitulatif, copie du numéro, lien WhatsApp de confirmation.
- **Compte client** : historique des demandes et statuts, références véhicules réutilisables, profil, mot de passe, langue. Les demandes envoyées en visiteur avec le même e-mail ou téléphone sont rattachées automatiquement à la création du compte.
- **Mode hors ligne complet (simulation, sans backend)** : quand aucun serveur ni base Supabase n'est accessible — typiquement l'APK installée sans secrets, premier lancement hors réseau — l'application **traite tout en local**, dans la page elle-même : cotation expédition, confirmation, historique client, connexion et espace client, back-office administrateur, contact. Les données sont persistées sur l'appareil (`localStorage`) et l'écran affiche un bref bandeau « Mode hors ligne ». Comptes pré-provisionnés identiques à la démo (`admin@transit.app / admin123`, `client@transit.app / client123`) ; contenu et départs chargent depuis le fichier embarqué `demo-content.json` ; la photo du véhicule est conservée dans le navigateur (jamais téléversée). ⚠️ Simulation uniquement : rien n'est synchronisé, la réinstallation ou l'effacement des données du site remet à zéro. Pour une mise en production, configurez Supabase (secrets CI) comme indiqué plus bas.

### Espace administrateur

- **Tableau de bord** : demandes totales, à traiter, départs à venir, clients, demandes récentes.
- **Cotations** : filtres par onglet, statut, recherche (numéro, nom, e-mail, téléphone) et dates ; détail complet ; réponse avec prix et message ; changement de statut.
- **Départs expédition** : création, modification, suppression, statuts ouvert / complet / parti.
- **Ports** : nom, pays, rôle (chargement / déchargement / les deux), coordonnées GPS exactes. Le rôle « chargement » définit à lui seul les ports que l'onglet expédition retient pour un client : le client, lui, ne voit aucun sélecteur de port.
- **Slider** : ajouter, remplacer, réordonner, supprimer (contrainte de 5 à 6 images).
- **Services** : gestion des services complémentaires.
- **Utilisateurs** : consultation, activation/désactivation, changement de rôle, suppression des comptes clients.
- **Notifications** : alerte à chaque nouvelle demande, marquage comme lu, ouverture directe de la demande.

---

## Stack technique

| Domaine | Choix |
|---|---|
| Backend | Node.js + Express 5 |
| Persistance | **Supabase (PostgreSQL)** — base, authentification et stockage managés, sans serveur. En local, un fichier JSON (`data/db.json`) reste disponible pour le développement. |
| Authentification | Supabase Auth (sessions JWT, mots de passe hachés par le service) |
| Frontend | HTML/CSS/JavaScript vanilla, SPA par hash routing |
| Trajet | Tracé « votre ville → port » en SVG dans le formulaire (uniquement en enlèvement) — aucune carte, aucune tuile, aucun fond de plan à charger |
| Géocodage | Nominatim (OpenStreetMap) |
| Itinéraire | OSRM Public Demo Server (`router.project-osrm.org`) |
| E-mails | Nodemailer (facultatif, via SMTP) |
| PWA | Manifest + service worker (installation possible) |

### Pourquoi plus aucune carte ?

L'application n'affiche **aucune carte**. Les fonds de plan (tuiles OpenStreetMap, CARTO, Esri…) étaient bloqués sur le réseau de plusieurs utilisateurs — erreurs 403, iframes d'aperçu, connexions mobiles filtrées — et ils font appel à des serveurs extérieurs à chaque affichage. À la place, tout est **tracé ou calculé localement** :

- **Formulaire expédition — tracé « votre ville → port »** : le véhicule et le port sont placés sur une ligne, le kilométrage sert au calcul de l'enlèvement (le client ne lit que le montant). Il n'apparaît que lorsque le client demande l'enlèvement.
- **Aucune dépendance extérieure** : ni Leaflet, ni tuiles, ni clé API. Le tracé fonctionne hors ligne, sur tous les réseaux, et pèse quelques kilo-octets dans l'APK.

Seuls les services de **distance** restent externes, et ils sont facultatifs : Nominatim pour trouver une adresse, OSRM pour l'itinéraire routier. Au premier échec, l'application bascule sur le répertoire de villes embarqué et la distance à vol d'oiseau — le formulaire reste utilisable de bout en bout.

### Recherche de ville et distance sans réseau

Quand Nominatim ou OSRM ne répondent pas (réseau bloqué, connexion lente), l'application bascule sur un **répertoire local** de 4 100 villes (`public/data/gazetteer.json`, 219 Ko, données GeoNames) enrichi de 47 villes supplémentaires (`public/data/cities.json`) : « Douala », « Yaoundé », « Anvers, Belgique » sont reconnus en français. La distance est alors calculée **à vol d'oiseau** et signalée comme telle (« Itinéraire détaillé indisponible : distance estimée à vol d'oiseau »). Dès que le réseau revient, l'itinéraire routier détaillé et le temps de trajet remplacent l'estimation.

### Pourquoi le formulaire n'utilise plus la géolocalisation

Le parcours expédition ne demande **aucune autorisation de localisation** et n'affiche pas de bouton « Me localiser ». La permission GPS est refusée ou impossible dans un cadre embarqué (aperçu d'iframe, WebView Android/iOS, connexion d'entreprise) et elle impose de toute façon du HTTPS ; elle ferait échouer la réservation pour des clients qui, de toute manière, doivent écrire la ville du véhicule. Le champ de saisie unique — résolu par géocodage puis par le répertoire embarqué — couvre le même besoin sans blocage ni temporisation.

La géolocalisation reste utilisée à un seul endroit, côté administrateur : le bouton « Utiliser ma position » du formulaire de port, qui remplit les coordonnées GPS du terminal.

---

## Configuration

Copier `.env.example` vers `.env` puis adapter :

| Variable | Rôle |
|---|---|
| `PORT` | Port d'écoute (3000 par défaut) |
| `APP_URL` | URL publique, utilisée dans les liens de réinitialisation |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS` | Envoi d'e-mails (facultatif) |
| `SMTP_FROM` | Expéditeur des e-mails (`Travex Global Forwarding <no-reply@travex.app>` par défaut) |
| `ADMIN_EMAIL` | Alerte e-mail à chaque nouvelle demande (facultatif) |

Sans configuration SMTP, les e-mails sont simulés : les confirmations restent visibles dans l'application et les notifications administrateur, et le lien de réinitialisation est affiché dans la console du serveur pour la démonstration.

### Géolocalisation

Le parcours client ne la demande pas. Seul le formulaire administrateur de port peut l'utiliser ; elle exige alors une connexion sécurisée (**HTTPS**) ou `localhost`. Si la permission est refusée, les coordonnées GPS s'écrivent à la main.

---

## Structure du projet

```
server/
  index.js        API Express (auth, cotations, admin, uploads)
  db.js           Persistance JSON, sessions, hachage des mots de passe
  seed.js         Données de démonstration
  mailer.js       E-mails sortants (Nodemailer)
public/
  index.html      Point d'entrée SPA
  css/styles.css  Design mobile-first
  js/api.js       Client HTTP
  js/ui.js        Composants, icônes, statuts, modales, toasts
  js/geo.js       Géocodage, recherche de ville, itinéraire, distance jusqu'au port
  js/app.js       Routes, pages publiques, compte client, administration
  data/           Répertoires de villes (gazetteer, cities) et contenu de démonstration
  img/            Visuels du slider, icônes PWA
  sw.js           Service worker
scripts/
  api-test.js     Test d'intégration API
  e2e-ui.js       Test de bout en bout (jsdom, GPS simulé)
  smoke-test.js   Test de chargement des pages
  backup.js       Sauvegarde horodatée de la base
  generate_icons.py  Génération des icônes PWA
data/db.json      Base de démonstration (ignorée par Git)
```

---

## Tests

Démarrer le serveur puis :

```bash
npm run test:supabase  # 24 vérifications : toute l'application sur Supabase (mock PostgREST)
npm run test:api       # 54 assertions sur l'API Node (développement)
npm run test:e2e       # parcours UI avec géocodage/itinéraire simulés
```

`test:supabase` n'a besoin d'aucun projet Supabase : un serveur local imite PostgREST et l'authentification.

Les tests créent des données de démonstration. Pour retrouver un état propre :

```bash
npm run seed
# puis redémarrer le serveur
```

---

## Choix d'implémentation et points à valider

Le cahier des charges listait plusieurs points à valider avant le développement. Les choix suivants ont été faits pour livrer un prototype complet :

| Point | Choix retenu | À confirmer |
|---|---|---|
| « Références » | Véhicules : marque, modèle, châssis (VIN), type, année. | Ajouter d'autres champs (cylindrée, couleur, numéro de plaque…) ? |
| Onglets supplémentaires | 4 services : Dédouanement & transit, Transport routier, Assurance cargo, Groupage & consolidation | Noms et contenu exacts |
| Carte | Aucune carte : tracé en SVG + distance Nominatim/OSRM | Réintroduire une carte si un fournisseur fiable avec SLA est choisi |
| Canal de réponse | E-mail (SMTP) + WhatsApp (lien), notifications in-app | Canal prioritaire |
| Langues | **Interface traduite en français, anglais et allemand** : sélecteur FR · EN · DE intégré à l'en-tête (toutes les pages, y compris la connexion) et à la barre de l'accueil, choix mémorisé (`localStorage`), français par défaut. Les textes de démonstration portés par le CMS (slider, services) sont traduits aussi via dictionnaire ; tout contenu CMS ultérieurement modifié reste dans la langue de saisie | Traduire aussi les contenus CMS via le CMS ? |
| Devises | Prix saisi librement par l'administrateur (FCFA, EUR…) | Devises et règles d'affichage |
| Tarif d'enlèvement | **Forfait 227 EUR** couvrant le premier km, puis **0,43 EUR/km** supplémentaire — constants dans `public/js/app.js` (`PORTAGE_BASE_AMOUNT`, `PORTAGE_PRICE_PER_KM`, `PORTAGE_CURRENCY`) ; l'estimation est jointe à la réservation, jamais facturée d'office | Montant, devise, barème par tranche ? |
| Port de chargement | Deux ports de chargement ouverts : **Anvers** et **Hambourg** (Marseille retiré) | Confirmer qu'Anvers et Hambourg restent les seuls ports |
| Port d'arrivée et navire | Rien n'est demandé au client : l'administrateur attribue navire, port d'arrivée et date de dépôt dans la réponse (`toPortId` et `departureId` restent acceptés par l'API pour ça) | Faut-il proposer un départ au client, ou est-ce toujours à l'agence de le choisir ? |
| Paiement | Aucun paiement en ligne : simple demande de prix | — |

### Prérequis réseau

Aucun. Les tracés sont dessinés par l'application à partir des coordonnées GPS déjà stockées dans la base : aucune tuile, aucun domaine de cartographie à autoriser. Seuls la recherche d'adresse (Nominatim) et l'itinéraire routier (OSRM) sortent du navigateur, et leur échec est prévu : l'application bascule sur son répertoire de villes local et la distance à vol d'oiseau.

### Version Android (APK)

L'application est empaquetée avec **Capacitor** : l'APK ouvre l'application dans un WebView natif, plein écran, avec son icône « Travex » et son écran de démarrage. Le parcours client ne demande aucune autorisation ; la permission de localisation, déclarée dans le manifeste Android, ne sert qu'au formulaire de port de l'espace administrateur.

**Prérequis** : un projet Supabase configuré (voir « Hébergement » ci-dessus). L'APK contient l'interface complète et parle directement à Supabase — **aucun serveur, aucun domaine** n'est nécessaire pour l'application installée.

#### Construire l'APK automatiquement (GitHub Actions)

1. Donner à GitHub les trois valeurs (Project Settings → API pour les deux premières) — **GitHub → Settings → Secrets and variables → Actions → Secrets** :
   | Secret | Valeur |
   |---|---|
   | `SUPABASE_URL` | `https://votre-projet.supabase.co` |
   | `SUPABASE_ANON_KEY` | clé `anon public` (commence par `eyJ...` ou `sb_publishable_...`) |
   | `PUBLIC_APP_URL` | URL publique de l'application (liens de réinitialisation) |

   Alternative : ouvrir `.github/workflows/android.yml` et remplacer `${{ secrets.* }}` par vos valeurs. La clé `anon` est **publique par conception** : elle ne donne que les droits définis par les politiques RLS.
2. Pousser le code : `git push`. Aller dans l'onglet **Actions** du dépôt GitHub.
3. Choisir **Android APK** → **Run workflow** (ou pousser un tag `v1.0.0`).
4. À la fin du travail, télécharger l'artefact **transit-apk** (≈ 10 Mo) :
   - `app-debug.apk` — build de débogage (activation « sources inconnues ») ;
   - `app-release.apk` — **build de release signé** (clé générée/persistée par la CI via le cache GitHub,
     jamais dans le dépôt) — c'est lui qui est publié en téléchargement direct sur la page des releases ;
     les mises à jour s'installent par-dessus.

   Lien direct : onglet **Actions** → dernière exécution **Android APK** → **Artifacts** → `transit-apk`.

> ℹ️ Tant que les secrets `SUPABASE_URL` et `SUPABASE_ANON_KEY` ne sont pas renseignés, l'application installée fonctionne en **mode local (simulation)** : l'accueil, la cotation (enregistrement sur l'appareil), le connexion et l'administration marchent hors ligne, mais **aucune donnée n'est partagée ni synchronisée** — c'est un jeu de démonstration confiné à chaque téléphone. Ajoutez les secrets, relancez « Android APK » (onglet Actions → Run workflow, ou poussez un commit), puis téléchargez le nouvel APK pour obtenir une application branchée sur la base de production.

#### Construire l'APK sur sa machine

```bash
npm ci
SUPABASE_URL=https://votre-projet.supabase.co \
SUPABASE_ANON_KEY=eyJhbGciOi... \
PUBLIC_APP_URL=https://votre-site.com npm run build:android
cd android && ./gradlew assembleDebug
```

Nécessite **JDK 17** et le **SDK Android 34** (Android Studio ou `sdkmanager`). L'APK se trouve dans `android/app/build/outputs/apk/debug/`.

#### Publier sur le Play Store

```bash
keytool -genkey -v -keystore transit.keystore -alias transit -keyalg RSA -keysize 2048 -validity 10000
cd android && ./gradlew assembleRelease
# signer avec apksigner puis téléverser le .aab/.apk sur Play Console
```

### Hébergement — plus de serveur

L'application ne contient **aucun serveur à administrer** : l'interface est statique (GitHub Pages, Netlify, n'importe quel hébergeur gratuit) et les données vivent dans **Supabase** (PostgreSQL + authentification + stockage, offre gratuite).

| Élément | Rôle | Où |
|---|---|---|
| `public/` | Interface web + application mobile | Hébergement statique gratuit (GitHub Pages) |
| Supabase | Base, authentification, fichiers, e-mails | https://supabase.com (gratuit) |
| APK / iOS | Fenêtres natives qui parlent à Supabase | GitHub Actions |

#### Mise en place (≈ 15 minutes)

1. **Créer le projet** sur https://supabase.com (offre gratuite, 500 Mo).
2. **Créer les tables** : SQL Editor → coller `supabase/schema.sql` → **Run**.
3. **Charger la démonstration** : SQL Editor → coller `supabase/seed.sql` → **Run**.
4. **Récupérer les clés** : Project Settings → API → `Project URL` et `anon public`.
5. **Configurer l'application** : renseigner `supabaseUrl`, `supabaseAnonKey` et `appUrl` dans `public/js/config.js`.
6. **Créer le compte admin** : s'inscrire dans l'application avec `admin@transit.app`, puis dans SQL Editor :
   ```sql
   update public.profiles set role = 'admin' where email = 'admin@transit.app';
   ```
7. **Désactiver la confirmation par e-mail** (comptes de démonstration) : Authentication → Providers → Email → décocher « Confirm email ». Sinon l'utilisateur doit valider son adresse avant de se connecter.

#### E-mails de notification

Une fonction Supabase prévient l'administrateur à chaque demande (le client est répondu à la main depuis votre téléphone) :

```bash
npx supabase login
npx supabase link --project-ref VOTRE-PROJET
npx supabase secrets set RESEND_API_KEY=... ADMIN_EMAIL=... APP_URL=... MAIL_FROM=...
npx supabase functions deploy notify
```

Puis **Database → Webhooks** : table `quotes`, événement *Insert*, URL `https://VOTRE-PROJET.supabase.co/functions/v1/notify`.

> Le domaine d'envoi doit être vérifié dans Resend (Domaines → Ajouter). Avec l'expéditeur de test `onboarding@resend.dev`, Resend n'envoie qu'à l'adresse de votre compte Resend.
>
> Chaque e-mail reçu contient le numéro, le type de demande, le nom, l'e-mail et le téléphone du client, plus un lien direct vers la demande. Le bouton **Répondre** de votre messagerie écrit au client (`reply_to` = son adresse).

#### Site web

Pousser le dépôt et activer **GitHub Pages** (branche `main`, dossier `/docs` ou à la racine) — ou déposer `public/` sur Netlify. Aucun backend à déployer.

### Application iPhone (iOS)

Le projet iOS est généré avec Capacitor (`ios/`) : même interface, icône et écran de démarrage dédiés.

**Trois façons d'obtenir l'application sur un iPhone :**

| Méthode | Coût | Ce qu'il faut |
|---|---|---|
| **PWA** — Safari → « Sur l'écran d'accueil » | Gratuit | L'application hébergée en HTTPS |
| **Xcode** — installation sur votre propre iPhone | Gratuit (compte Apple ID) | Un Mac + Xcode, signature valable 7 jours |
| **TestFlight / App Store** | 99 $/an | Compte Apple Developer, certificats de signature |

**Build automatique (GitHub Actions)** : le workflow `iOS` construit deux artefacts — un `.app` pour le simulateur iOS et une archive iPhone non signée :

https://github.com/Yanntchinda/notify-/actions/workflows/ios.yml

Sur un Mac, pour installer sur votre iPhone avec un compte Apple ID gratuit :
```bash
SUPABASE_URL=https://votre-projet.supabase.co SUPABASE_ANON_KEY=eyJ... npm run build:ios
npx cap open ios        # ouvre Xcode
# Dans Xcode : Signing & Capabilities → votre équipe → Brancher l'iPhone → Run
```

### Sécurité et déploiement

- **Aucun serveur applicatif** : fichiers statiques + Supabase. Le serveur Node (`npm start`) reste disponible pour le développement local et les tests, mais n'est plus nécessaire en production.
- HTTPS obligatoire (cookies sécurisés ; permission de localisation du formulaire admin).
- Mots de passe hachés par **Supabase Auth**, sessions JWT, chaque table protégée par des politiques **RLS** ; les visiteurs ne peuvent pas lire les demandes des autres (création via la fonction `submit_quote`).
- Sauvegardes : Supabase conserve un historique des sauvegardes quotidiennes sur l'offre payante ; en offre gratuite, exportez depuis **Database → Backups** ou l'éditeur SQL.
- En production : remplacer la persistance JSON par une base de données, ajouter une limitation de débit, un CSP adapté et un hébergement SMTP.
- Les serveurs publics Nominatim/OSRM conviennent à la démonstration ; prévoir un hébergement dédié ou un fournisseur pour la production.

---

## Limites connues du prototype

- Persistance JSON mono-processus (pas de montée en charge concurrente).
- Pas de traduction anglaise effective.
- Pas de paiement en ligne (conforme au cahier des charges).
- Les e-mails nécessitent une configuration SMTP ; sinon ils sont simulés.
- Les distances sont calculées côté navigateur via les services publics ; une clé/fournisseur dédié est recommandé en production.
