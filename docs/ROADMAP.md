# Campus Info — Roadmap de développement

Plateforme d'orientation et de placement étudiant : site public, espace étudiant,
back-office conseiller et back-office administrateur.

**Sources de vérité :** `docs/uml/UML_Campus_Info_v2.1.md` (classes, états, séquences),
`docs/c4/workspace.dsl` (architecture), `docs/design/` (maquettes), `CLAUDE.md` (règles).

**Comment utiliser ce fichier avec Claude Code :** une phase = une ou plusieurs conversations.
Commencer chaque phase en mode plan, valider le plan, construire, faire passer les tests,
cocher les cases ici, puis commit. Démarrer une nouvelle conversation (`/clear`) à chaque phase.

---

## Vue d'ensemble

| Phase | Objectif | Durée indicative* | Dépend de |
|---|---|---|---|
| 0 | Fondations : monorepo, Docker, CI, schéma de base | 1 semaine | — |
| 1 | Authentification, rôles et autorisations | 1 semaine | 0 |
| 2 | Dossier et machine à états | 1,5 semaine | 1 |
| 3 | Catalogue et documents | 2 semaines | 2 |
| 4 | Candidatures, visa, logement et accueil | 1,5 semaine | 3 |
| 5 | Facturation et enregistrement des paiements | 1 semaine | 2 |
| 6 | Notifications, messagerie, rendez-vous et tâches | 1,5 semaine | 2 |
| 7 | Écrans : espace étudiant et back-offices | 2,5 semaines | 3, 4, 5, 6 |
| 8 | Site public, contenu et langues | 1,5 semaine | 7 |
| 9 | Pilotage, audit et statistiques | 1 semaine | 5, 6 |
| 10 | Recette, sécurité et mise en production | 1,5 semaine | tout |

\* Un développeur à plein temps avec Claude Code. Total indicatif : 15 à 17 semaines.
Les phases 5 et 6 peuvent avancer en parallèle de la phase 4.

---

## Phase 0 — Fondations

**Objectif :** un projet qui démarre en une commande, avec la base de données issue du diagramme de classes.

- [x] Monorepo pnpm : `apps/web` (Next.js), `apps/api` (NestJS), `apps/worker` (Node.js + BullMQ), `packages/shared` (types, énumérations)
- [x] `docker-compose.yml` : PostgreSQL, Redis, stockage S3 compatible (RustFS : MinIO ne publie plus d'images), Mailpit (emails de test)
- [x] Prisma : schéma complet généré depuis le diagramme de classes (diagramme 3), première migration
- [x] Énumérations partagées : `StatutDossier`, `StatutDocument`, `StatutFacture`, `ModePaiement`, `TypeDocument`
- [x] Script de données de démo : 1 admin, 3 conseillers, 10 étudiants à des statuts différents, 2 destinations `[Pays]`
- [x] Lint, format, tests (Vitest ou Jest) et CI GitHub Actions : lint + tests à chaque pull request
- [x] Fichier `.env.example` documenté, aucun secret dans le dépôt

**Terminé quand :** `docker compose up -d && pnpm dev` lance les trois applications, `pnpm db:seed` charge les données de démo, la CI passe.

> Prompt de départ : « Lis CLAUDE.md, docs/uml et docs/c4. En mode plan, propose la structure du monorepo, le docker-compose et le schéma Prisma tiré du diagramme de classes. N'écris rien avant ma validation. »

---

## Phase 1 — Authentification, rôles et autorisations

**Objectif :** chacun se connecte et ne voit que ce qu'il a le droit de voir.

- [x] Inscription étudiant : crée `Utilisateur` INACTIF + `Etudiant` + `Dossier` PROSPECT + consentement horodaté, dans une transaction (séquence 6)
- [x] Email d'activation : jeton à usage unique, valable 24 h, activation en POST
- [x] Connexion, déconnexion, jeton d'accès + jeton de rafraîchissement, mot de passe oublié
- [x] Mots de passe hachés (Argon2), limite de tentatives de connexion
- [x] Rôles : ETUDIANT, CONSEILLER, ADMINISTRATEUR (l'administrateur a aussi les droits conseiller)
- [x] Guard d'accès au dossier : conseiller assigné, administrateur ou étudiant propriétaire
- [x] Création des comptes conseiller et administrateur par l'administrateur uniquement

**Terminé quand :** chaque règle d'accès a un test qui prouve qu'un autre utilisateur reçoit une erreur 403 (étudiant A vers le dossier de B, conseiller vers un dossier non assigné).

---

## Phase 2 — Dossier et machine à états

**Objectif :** le cœur du système, le cycle de vie du dossier.

- [x] `DossierService.changerStatut()` : seul point d'entrée pour changer un statut
- [x] Transitions autorisées exactement comme le diagramme d'états 10 ; toute autre transition renvoie 422
- [x] `HistoriqueStatut` écrit à chaque transition (ancien, nouveau, motif, auteur, date)
- [x] SUSPENDU et ANNULE depuis tout état actif, avec motif obligatoire ; retour à l'état d'origine après SUSPENDU
- [x] Assignation et réassignation d'un dossier à un conseiller (administrateur)
- [x] Un seul dossier actif par étudiant ; nouveau dossier possible après ARCHIVE

**Terminé quand :** un test couvre chaque transition autorisée et un échantillon de transitions interdites.

---

## Phase 3 — Catalogue et documents

**Objectif :** l'étudiant envoie ses pièces, le conseiller les valide.

- [x] Catalogue : pays, universités, programmes, documents requis par pays (avec durée de validité)
- [x] Checklist générée pour le dossier à partir de la destination choisie
- [x] Envoi de fichier : contrôle du type réel et de la taille, stockage chiffré sous une clé interne (séquence 9)
- [x] Versions : chaque nouvel envoi crée une version, les anciennes sont conservées
- [x] Consultation par URL signée de 5 minutes, consultation journalisée
- [x] Validation ou refus ; motif obligatoire au refus
- [x] Statut EXPIRE quand la date d'expiration est dépassée (tâche planifiée quotidienne)
- [x] Quand tous les documents requis sont validés : dossier → CANDIDATURES_EN_COURS

**Terminé quand :** un fichier n'est jamais accessible sans URL signée, et le passage automatique du dossier est testé.

---

## Phase 4 — Candidatures, visa, logement et accueil

- [x] Candidatures liées à un programme, statuts et réponse de l'université (pièce jointe)
- [x] Quand toutes les réponses sont reçues : CHOIX_OFFRE si au moins une acceptation, sinon REFUSE (séquence 7)
- [x] Choix de l'offre par l'étudiant, puis VISA_EN_COURS
- [x] Visa : tentatives multiples, étapes de la checklist visa, refus avec recours
- [x] Demandes de logement et d'accueil aéroport, traitées par le conseiller

**Terminé quand :** un dossier de démo peut aller de CANDIDATURES_EN_COURS à PREPARATION_DEPART par l'API.

---

## Phase 5 — Facturation et enregistrement des paiements

**Pas de paiement en ligne.** L'étudiant paie à l'agence (espèces) ou par virement ;
l'administrateur enregistre le paiement reçu (séquence 8).

- [x] Prestations et tarifs gérés par l'administrateur
- [x] Factures numérotées avec lignes ; statuts EMISE, PARTIELLEMENT_PAYEE, PAYEE, ANNULEE
- [x] Enregistrement d'un paiement : montant, mode (ESPECES ou VIREMENT), référence, date de réception
- [x] Contrôles : rôle administrateur, montant inférieur ou égal au reste dû, facture non annulée
- [x] Acompte entièrement payé : dossier ATTENTE_ACOMPTE → DOCUMENTS_EN_COLLECTE
- [x] Reçu PDF généré par le worker, déposé dans le stockage, envoyé par email
- [x] RIB de l'agence affiché à l'étudiant avec la référence du dossier

**Terminé quand :** paiement partiel puis complet testés, avec le reçu PDF généré.

---

## Phase 6 — Notifications, messagerie, rendez-vous et tâches

- [x] File de jobs BullMQ : nouvelles tentatives, jobs en échec visibles
- [x] Notifications dans l'application + emails (modèles en français)
- [x] WhatsApp Business API, derrière un interrupteur de configuration (désactivé par défaut)
- [x] Messagerie rattachée au dossier
- [x] Rendez-vous : étudiant ou prospect sans compte, conseiller, canal (agence, téléphone, visio)
- [x] Tâches et rappels des conseillers ; relances automatiques (acompte, documents manquants)

**Terminé quand :** aucun envoi email ou WhatsApp ne se fait pendant une requête HTTP.

---

## Phase 7 — Écrans : espace étudiant et back-offices

D'après les maquettes dans `docs/design/`.

- [x] Système de design : couleurs du logo (bleu #1F6FB2 / #3A8FCD, orange #F39200), typographie, composants
- [x] Espace étudiant : tableau de bord, bilan d'orientation, documents, candidatures, visa, logement, rendez-vous, factures, messages, profil
- [x] Back-office conseiller : tableau des dossiers par statut, fiche dossier, validation des documents, rendez-vous, tâches
- [x] Back-office administrateur : pilotage, dossiers à assigner, utilisateurs, catalogue, documents requis, tarifs et factures, journal d'audit
- [x] Responsive : l'espace étudiant doit être confortable sur téléphone
- [x] Accessibilité : contrastes, navigation au clavier, libellés de formulaires

**Terminé quand :** les parcours principaux de chaque rôle fonctionnent de bout en bout dans le navigateur.

---

## Phase 8 — Site public, contenu et langues

- [x] Page d'accueil selon la direction retenue (A Clair, B Énergie ou C Globe) — direction A réalisée par défaut ; à confirmer avec l'agence (question ouverte ci-dessous), les sections sont isolées pour changer de direction à moindre coût
- [x] Pages destinations et programmes, alimentées par le catalogue
- [x] Formulaire de rappel avec consentement (loi 09-08), création d'un prospect et d'un rendez-vous
- [x] Contenu du site géré par l'administrateur (textes, témoignages réels avec accord)
- [x] Français au lancement ; préparer l'anglais et l'arabe (mise en page de droite à gauche) — dictionnaires fr/en/ar de même clés (testé), `lang`/`dir` posés sur la racine du site, CSS en propriétés logiques ; en et ar ne sont pas encore ouverts au public (`LANGUES_OUVERTES`) : traductions à faire relire par l'agence ; le contenu édité par l'administrateur est en français
- [x] SEO : métadonnées, plan du site, une page par destination

---

## Phase 9 — Pilotage, audit et statistiques

- [x] Journal d'audit : consultation de documents, décisions, paiements enregistrés, changements de droits
- [x] Tableau de pilotage : dossiers par statut, charge des conseillers, encaissements, factures impayées
- [x] Exports CSV pour l'administrateur

---

## Phase 10 — Recette, sécurité et mise en production

Ce qui est réalisé dans le dépôt est coché ; le reste dépend de décisions ou d'actions de l'agence et de
l'hébergeur (détails et procédures dans `docs/SECURITE.md` et `docs/EXPLOITATION.md`).

- [x] Environnement de recette identique à la production, données fictives uniquement — procédure décrite
      (mêmes migrations et variables, seed fictif) ; à **installer** chez l'hébergeur retenu
- [x] Revue de sécurité : autorisations, envoi de fichiers, injections, en-têtes HTTP, dépendances —
      `docs/SECURITE.md`, en-têtes testés (`test/entetes.test.ts`), `pnpm audit --prod` sans alerte
- [x] Sauvegardes quotidiennes chiffrées hors site, test de restauration réalisé — `scripts/sauvegarde.sh` et
      `scripts/test-restauration.sh`, restauration vérifiée en développement ; **à planifier et à refaire sur
      le serveur de production** (copie hors site, phrase de chiffrement conservée à part)
- [x] Supervision : logs sans données personnelles, alertes d'erreurs, disponibilité — logs sans données
      personnelles, `/api/sante`, écran des jobs ; **sonde externe et alertes à brancher** (voir exploitation)
- [ ] Hébergement : au Maroc, ou à l'étranger après autorisation de la CNDP (décision de l'agence)
- [ ] Déclaration CNDP du traitement par l'agence ; politique de confidentialité publiée (texte de travail
      en ligne sur `/confidentialite` ; projet de dossier dans `docs/CNDP.md` ; à faire valider par l'agence
      et à compléter avec le numéro de récépissé)
- [ ] Recette par l'agence avec ses vrais cas, corrections, puis mise en production (cahier de recette prêt dans `docs/RECETTE.md`, déroulé de mise en production dans `docs/EXPLOITATION.md`)
- [ ] Formation des conseillers et de l'administrateur (programme prêt dans `docs/FORMATION.md`)

---

## Hors périmètre de la version 1

- Paiement en ligne (CMI ou autre)
- Intégration automatique avec les portails des universités
- Application mobile native (l'espace étudiant est responsive)
- Agents partenaires externes et commissions, sauf si l'agence le confirme

## Questions ouvertes à confirmer avec l'agence

- [ ] Les « agents » : conseillers internes uniquement, ou aussi des partenaires externes ?
- [ ] Hébergement : au Maroc, ou à l'étranger avec la demande d'autorisation CNDP ?
- [ ] Liste des prestations, tarifs, calendrier acompte / solde, RIB à afficher
- [ ] Qui enregistre les paiements : l'administrateur seul, ou aussi les conseillers à l'accueil ?
- [ ] Destinations, programmes et documents requis par pays
- [ ] Langues au lancement
- [ ] Direction de la page d'accueil : A, B ou C
- [ ] Chiffres affichés sur le site (inscrits, accompagnés, visas) à vérifier
