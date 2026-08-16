# H-BOSS — Cahier des charges applicatif

## 1. Présentation générale

**H-BOSS** est une application (web + mobile) de mise en relation éducative qui connecte trois publics : les élèves et leurs parents, les professeurs (salariés d'un établissement ou indépendants), et les établissements scolaires. Elle combine un espace de gestion pédagogique classique (cours, supports, résultats) avec une fonctionnalité de cours particuliers en direct (visioconférence interactive), et une vitrine publique permettant aux établissements et professeurs indépendants de faire leur promotion.

### 1.1 Objectifs principaux

- Centraliser le suivi scolaire d'un élève (cours suivis, résultats, supports pédagogiques) accessible à la fois par l'élève/parent et par l'établissement.
- Permettre aux professeurs de gérer leurs cours, leurs supports et leurs élèves depuis un seul outil.
- Offrir un canal de cours particuliers en direct (visio + partage d'écran + chat), façon Zoom/Google Meet, intégré nativement à l'application.
- Donner de la visibilité aux établissements scolaires et aux professeurs indépendants via une page d'accueil publique de type vitrine/annuaire.
- Fournir à l'administrateur de la plateforme un contrôle total sur les comptes, les établissements et les fonctionnalités actives.

### 1.2 Plateformes cibles

Application **multiplateforme** : une base de code partagée pour le web (navigateur, utile aux établissements et à l'administration) et le mobile iOS/Android (usage prioritaire pour élèves, parents et professeurs en mobilité).

---

## 2. Rôles et comptes utilisateurs

L'application repose sur 4 profils d'accès, avec un système de permissions strict (RBAC — contrôle d'accès basé sur les rôles).

| Rôle | Portée | Rattachement |
|---|---|---|
| Administrateur | Plateforme entière | Aucun (super-admin) |
| Établissement | Son établissement uniquement | Créé/validé par l'admin |
| Professeur | Ses cours et ses élèves | Rattaché à un ou plusieurs établissements, ou indépendant |
| Élève / Parent | Son propre profil et ceux des enfants rattachés | Rattaché à un établissement et/ou à des professeurs indépendants |

### 2.1 Compte Administrateur

- Gestion des établissements : validation, ajout, modification, suspension, suppression.
- Gestion de tous les comptes (élèves, parents, professeurs, établissements) : création, désactivation, suppression, réinitialisation d'accès.
- Activation/désactivation de fonctionnalités par établissement ou globalement (ex : activer le module Live pour un établissement donné, activer un module de paiement, etc.).
- Tableau de bord global : nombre d'utilisateurs actifs, établissements inscrits, volume de cours live, signalements/modération.
- Modération des contenus publics (fiches établissements, fiches professeurs indépendants sur la page d'accueil).
- Gestion des rôles et permissions fines (ex : créer un rôle "modérateur" avec droits limités).
- Journal d'audit des actions sensibles (traçabilité).

### 2.2 Compte Établissement

- Tableau de bord de performance : statistiques de résultats par classe, par matière, par professeur, taux de réussite, évolution dans le temps.
- Gestion du personnel : ajout/suppression de professeurs et de personnel administratif, attribution des matières et classes.
- Gestion des élèves inscrits : inscriptions, classes, niveaux, transferts.
- Gestion des résultats scolaires : saisie ou import des notes/bulletins, visibles ensuite par les élèves/parents concernés.
- Gestion du planning des cours (présentiel et/ou live) au sein de l'établissement.
- Fiche vitrine de l'établissement (visible sur la page d'accueil publique) : présentation, filières, photos, avis, coordonnées.
- Espace de communication avec les parents/élèves (annonces, notifications).

### 2.3 Compte Professeur

- Gestion des cours : création, modification, planification (cours à l'établissement et/ou cours particuliers en live).
- Ajout de supports pédagogiques : PDF, documents, vidéos, liens, exercices.
- Gestion des élèves : liste des élèves inscrits à ses cours, suivi individuel, envoi de retours/notes.
- Lancement et animation de sessions live (cours particuliers) avec interaction directe (voir section 4).
- Profil professionnel : description du parcours, diplômes, spécialités, matières enseignées, tarifs (si indépendant), avis/notes des élèves.
- Statut double possible : professeur rattaché à un ou plusieurs établissements, et/ou professeur indépendant proposant ses propres cours particuliers.
- Statistiques personnelles : nombre d'élèves, taux de présence aux cours live, revenus (si monétisation activée).

### 2.4 Compte Élève / Parent

- Vue d'ensemble des cours auxquels l'élève est inscrit (à l'établissement et en cours particuliers).
- Accès aux cours et informations de l'établissement où l'élève est scolarisé (emploi du temps, résultats, annonces).
- Accès aux supports pédagogiques partagés par les professeurs.
- Participation aux sessions live (cours particuliers) avec interaction directe.
- Suivi des résultats scolaires et de la progression.
- Un compte parent peut être rattaché à plusieurs profils élèves (fratrie) et consulter/gérer chacun d'eux.
- Recherche et inscription à des cours particuliers auprès de professeurs indépendants via la page d'accueil.
- Messagerie avec les professeurs et l'établissement.

---

## 3. Fonctionnalité de cours en direct (Live)

Module central de l'application, pensé sur le modèle Zoom/Google Meet mais intégré nativement.

- **Visioconférence en direct** entre le professeur et un ou plusieurs élèves, avec activation caméra/micro.
- **Partage d'écran** par le professeur (et par l'élève si autorisé) pour les explications.
- **Chat textuel en temps réel** pendant la session.
- **Interaction directe** : main levée, questions en direct, éventuellement micro-sondages ou quiz rapides pendant le cours.
- **Tableau blanc partagé** (optionnel en V1, recommandé en V2) pour annoter et écrire en direct.
- **Planification des sessions** : calendrier de disponibilité du professeur, réservation par l'élève/parent, rappels automatiques.
- **Salle d'attente virtuelle** avant que le professeur ne démarre la session.
- **Enregistrement de la session** (optionnel, avec consentement) pour que l'élève puisse la revisionner.
- **Partage de supports en direct** (le PDF ou document ajouté par le professeur s'affiche pendant le live).
- Fonctionne aussi bien en 1-to-1 (cours particulier) qu'en petit groupe.

*Remarque technique* : ce type de fonctionnalité nécessite un service de visioconférence temps réel (WebRTC) — soit développé sur une base WebRTC directe, soit via un SDK spécialisé (ex : LiveKit, Agora, Daily.co, Twilio Video) pour accélérer le développement et garantir la fiabilité à grande échelle. Ce choix est à valider avec l'équipe technique selon le budget et le volume d'utilisateurs simultanés attendu.

---

## 4. Page d'accueil publique (vitrine)

Accessible sans connexion, elle sert de porte d'entrée et d'outil de promotion.

- Présentation générale de H-BOSS et de sa proposition de valeur.
- Annuaire/mise en avant des **établissements partenaires** : fiche établissement (description, filières, résultats mis en avant, localisation, avis).
- Annuaire/mise en avant des **professeurs indépendants** : fiche professionnelle (parcours, matières, tarifs, avis, disponibilités).
- Moteur de recherche et filtres (matière, niveau, ville/région, type de cours — particulier ou établissement, tarif).
- Témoignages / avis d'élèves et de parents.
- Appels à l'action clairs : "Trouver un professeur", "Découvrir un établissement", "S'inscrire", "Se connecter".
- Mise en avant éventuelle (sponsorisée) des établissements ou professeurs qui souhaitent plus de visibilité — à cadrer selon un futur modèle de monétisation.

---

## 5. Architecture technique proposée

*Recommandations à valider avec l'équipe de développement selon compétences et budget disponibles.*

- **Frontend web** : React (Next.js) — SEO nécessaire pour la page vitrine publique.
- **Application mobile** : React Native (partage maximal de logique avec le web) ou Flutter selon les préférences de l'équipe.
- **Backend / API** : Node.js (NestJS) ou équivalent, API REST ou GraphQL, architecture modulaire par domaine (utilisateurs, établissements, cours, live, paiements).
- **Base de données** : PostgreSQL (données relationnelles : utilisateurs, établissements, cours, résultats) + éventuellement un stockage objet (S3 ou équivalent) pour les fichiers PDF et supports.
- **Service de live/visio** : SDK WebRTC managé (LiveKit, Agora ou Daily.co recommandés pour réduire le temps de développement).
- **Authentification** : email/mot de passe + option de connexion sociale, 2FA recommandée pour les comptes administrateur et établissement.
- **Notifications** : push mobile + email (rappels de cours, résultats publiés, annonces établissement).
- **Paiement** (si monétisation prévue — cours particuliers payants, abonnements établissements) : intégration d'un prestataire de paiement adapté au marché visé (carte bancaire + mobile money selon la zone géographique ciblée).
- **Hébergement** : infrastructure cloud scalable (ex : AWS, GCP ou OVH selon contraintes de localisation des données).

---

## 6. Modèle de données simplifié (entités principales)

- **Utilisateur** (compte de base : email, mot de passe, rôle, statut)
- **Administrateur**
- **Établissement** (nom, description, adresse, filières, personnel rattaché)
- **Professeur** (profil, parcours, matières, établissement(s) de rattachement, statut indépendant ou non)
- **Élève** (profil, niveau, classe, établissement de rattachement)
- **Parent** (rattaché à un ou plusieurs élèves)
- **Cours** (titre, matière, type — établissement ou particulier, professeur, élèves inscrits, planning)
- **Support pédagogique** (fichier PDF/document, rattaché à un cours)
- **Session Live** (date, heure, participants, statut, lien d'enregistrement éventuel)
- **Résultat / Note** (élève, matière, note, période, commentaire)
- **Avis** (élève/parent → professeur ou établissement)
- **Abonnement / Paiement** (si monétisation)

---

## 7. Sécurité, confidentialité et conformité

- Système de permissions strict par rôle (RBAC), avec cloisonnement des données entre établissements.
- Protection renforcée des données des mineurs (élèves) : consentement parental, accès limité aux informations sensibles.
- Chiffrement des données sensibles (mots de passe, résultats scolaires) au repos et en transit (HTTPS/TLS).
- Journalisation des actions sensibles (suppression de compte, modification de résultats) pour audit.
- Conformité aux réglementations applicables sur la protection des données personnelles selon les pays de déploiement.

---

## 8. Roadmap suggérée

**Phase 1 — MVP**
- Création des 4 types de comptes et authentification.
- Gestion de base des cours (création, inscription, supports PDF).
- Module live simple (visio + chat + partage d'écran, 1-to-1 et petits groupes).
- Page d'accueil publique avec annuaire basique établissements/professeurs.
- Gestion des résultats scolaires côté établissement, visible côté élève/parent.

**Phase 2 — Enrichissement**
- Tableau blanc interactif dans le live.
- Statistiques avancées côté établissement (tableaux de bord de performance).
- Système d'avis et de notation des professeurs/établissements.
- Messagerie interne entre les différents rôles.
- Module de paiement (cours particuliers payants, abonnements établissements).

**Phase 3 — Optimisation et intelligence**
- Recommandations personnalisées (matching élève ↔ professeur selon besoins/niveau).
- Analytics avancés pour l'administrateur et les établissements.
- Mise en avant sponsorisée sur la page d'accueil.
- Enregistrement et bibliothèque de replays des sessions live.

---

## 9. Livrables attendus de l'équipe de développement

- Maquettes UI/UX (web + mobile) pour les 4 profils et la page d'accueil publique.
- Architecture technique détaillée et choix des technologies validés.
- Application web fonctionnelle et applications mobiles iOS/Android.
- Documentation technique (API, modèle de données, guide de déploiement).
- Plan de tests (fonctionnels, sécurité, charge — notamment sur le module live).
- Plan de déploiement et de maintenance post-lancement.

---

## 10. Points à clarifier avant le développement

- Zone géographique de lancement (impacte le choix des moyens de paiement et l'hébergement des données).
- Modèle économique visé (gratuit, commission sur cours particuliers, abonnement établissement, publicité).
- Volume d'utilisateurs simultanés attendu sur le module live (dimensionne le choix du SDK de visio).
- Langue(s) de l'application (français uniquement ou multilingue).
- Nécessité ou non d'une validation manuelle des établissements/professeurs avant publication sur la vitrine publique.
