# H-BOSS — MVP fonctionnel

Ce dépôt contient une implémentation fonctionnelle du **Phase 1 (MVP)** du cahier des charges H-BOSS : une application web complète qui connecte administrateur, établissements, professeurs et élèves/parents, avec un module de cours en direct (visio + chat + partage d'écran) et une vitrine publique.

C'est une base de code réelle et testée (pas une maquette) : authentification, base de données, API REST, et interface React fonctionnent de bout en bout. Elle est prête à être reprise par une équipe de développement pour la suite (mobile, paiement, mise à l'échelle, etc.).

## Architecture

```
hboss/
├── server/        API Node.js/Express + SQLite (better-sqlite3) + Socket.io (signalisation live)
└── client/        Application web React (Vite) + Tailwind CSS
```

- **Base de données** : SQLite fichier unique (`server/data.sqlite`), suffisante pour le développement et la démo. À remplacer par PostgreSQL en production (le schéma SQL dans `server/src/db.js` est directement transposable).
- **Authentification** : JWT (7 jours), mots de passe hachés avec bcrypt, contrôle d'accès par rôle (RBAC) sur chaque route API.
- **Live** : WebRTC natif (pair-à-pair, maillage) avec signalisation via Socket.io. Fonctionne bien en 1-à-1 et petits groupes. Pour un usage à grande échelle (beaucoup de participants simultanés par session), il est recommandé de migrer vers un SDK managé (LiveKit, Agora ou Daily.co) comme indiqué dans le cahier des charges — l'architecture actuelle (salle = `room_code`, chat, main levée) est conçue pour rendre cette migration simple.
- **Fichiers/supports** : upload local (`server/src/uploads`) via Multer. À remplacer par un stockage objet (S3 ou équivalent) en production.

## Lancer le projet en local

Prérequis : Node.js 20+.

### 1. Backend

```bash
cd server
npm install
cp .env.example .env      # ajuster JWT_SECRET en production
npm run seed               # crée la base + des comptes de démonstration
npm run start               # démarre l'API sur http://localhost:4000
```

### 2. Frontend

Dans un second terminal :

```bash
cd client
npm install
npm run dev                 # démarre l'app sur http://localhost:5173
```

Le serveur de développement Vite proxifie automatiquement `/api` et `/socket.io` vers `http://localhost:4000` (voir `client/vite.config.js`). Ouvrez simplement **http://localhost:5173**.

### Comptes de démonstration

Mot de passe pour tous : `Password123!`

| Rôle | Email |
|---|---|
| Administrateur | admin@hboss.app |
| Établissement | etablissement@hboss.app |
| Professeur (rattaché à un établissement) | prof@hboss.app |
| Professeur indépendant | prof.independant@hboss.app |
| Élève | eleve@hboss.app |
| Élève (fratrie, pour tester le multi-enfants) | eleve2@hboss.app |
| Parent (rattaché aux deux élèves ci-dessus) | parent@hboss.app |

## Fonctionnalités implémentées (MVP)

- **Authentification** et inscription libre (élève, parent, professeur indépendant, établissement — ces deux derniers avec statut "en attente" jusqu'à validation par l'administrateur).
- **Administrateur** : statistiques globales, validation/suspension/suppression des établissements, activation du module live par établissement, gestion des comptes utilisateurs.
- **Établissement** : tableau de bord de performance (moyennes par matière/classe), gestion du personnel enseignant, gestion des élèves inscrits, saisie des résultats, annonces, fiche vitrine publique.
- **Professeur** : création de cours (établissement ou particulier), ajout de supports pédagogiques (upload de fichier ou lien), gestion des élèves inscrits par cours, profil professionnel (bio, matières, diplôme, tarif horaire), lancement de sessions live.
- **Élève / Parent** : vue des cours inscrits et de leurs supports, résultats et moyenne, annonces de l'établissement, recherche/inscription à des cours particuliers, gestion multi-enfants pour un compte parent.
- **Live** : visioconférence WebRTC avec caméra/micro, partage d'écran, chat temps réel, main levée, liste des participants. Démarrage/fin de session pilotés par le professeur.
- **Vitrine publique** : page d'accueil, annuaire des établissements et des professeurs indépendants avec recherche/filtres, fiches détaillées, avis/notation.

## Ce qui reste à faire pour aller au-delà du MVP

Voir la section "Roadmap suggérée" du cahier des charges (`H-BOSS_Cahier_des_charges.md`) :

- **Application mobile** (React Native/Expo) réutilisant cette même API — non développée dans cet environnement (pas d'outil de build/test iOS/Android disponible ici).
- **Paiement** (cours particuliers payants, abonnements établissements) — non implémenté, à intégrer selon le marché visé (carte bancaire + mobile money par exemple).
- **Migration du module live** vers un SDK managé pour supporter davantage de participants simultanés et l'enregistrement des sessions.
- **Tableau blanc interactif** dans le live (V2 du cahier des charges).
- **Messagerie interne** entre les différents rôles.
- **Mise à l'échelle** : remplacer SQLite par PostgreSQL, le stockage local des fichiers par S3, ajouter un cache/Redis pour la présence live en cas de plusieurs instances serveur.
- **Déploiement** : conteneurisation (Docker), CI/CD, environnement de production avec HTTPS, sauvegardes de la base de données.

## Tests effectués

Le dossier `test/` contient des scripts Playwright utilisés pour valider le projet (parcours de chaque rôle, inscription → validation admin → visibilité publique, inscription à un cours, et test vidéo live à deux navigateurs avec chat). Ils servent de documentation du comportement attendu et peuvent être repris comme base de suite de tests automatisés.
