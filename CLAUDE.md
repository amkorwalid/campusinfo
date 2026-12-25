# Campus Info — plateforme d'orientation étudiante

## Stack

Next.js (apps/web), NestJS + Prisma + PostgreSQL (apps/api), BullMQ + Redis (apps/worker),
stockage S3 compatible (RustFS en local : MinIO ne publie plus d'images). Monorepo pnpm. UI en français ;
anglais et arabe (RTL) ensuite.

- `packages/db` : schéma Prisma, migrations, seed et client, partagés par l'api et le worker.
- `packages/shared` : énumérations, graphe des transitions du dossier, contrat des files de jobs.
  Sans Prisma, donc importable par web. Un test vérifie que ses énumérations = celles de Prisma.
- Tout est en ESM. Imports relatifs écrits en `.ts` (réécrits en `.js` à la compilation), sauf dans web.
- `packages/*` sont compilés dans `dist/` : `pnpm dev`, `pnpm test` et `pnpm typecheck` les compilent d'abord.
- Une seule `.env`, à la racine (modèle : `.env.example`). Web la charge avec dotenv dans `next.config.ts`
  (`@next/env` garde en cache le chargement d'apps/web et ignorerait la racine).
- Next.js 16 : lire `apps/web/AGENTS.md` (généré par `next dev`) et la doc embarquée dans
  `node_modules/next/dist/docs/` avant d'écrire du code web.

## Domaine — source de vérité : docs/uml et docs/c4

- Les noms viennent du diagramme de classes (Dossier, Candidature, DocumentRequis…).
- StatutDossier est une machine à états (docs/uml, diagramme 10). Toute transition passe par
  DossierService.changerStatut() et écrit dans HistoriqueStatut. Graphe : `packages/shared/src/transitions-dossier.ts`.
- Écarts au diagramme de classes : commentaires `ÉCART` dans `packages/db/prisma/schema.prisma`.
- Contraintes en base hors Prisma : contraintes CHECK écrites à la main en fin de migration initiale.
  Les index partiels (un dossier actif par étudiant, une offre choisie) sont dans le schéma (préversion
  `partialIndexes`).

## Authentification et autorisation (apps/api/src/auth, apps/api/src/autorisation)

- Sécurisé par défaut : `AuthentificationGuard` et `RolesGuard` sont globaux. Une route ouverte porte
  `@Public()` ; une route réservée porte `@Roles(...)` (l'administrateur passe les routes `CONSEILLER`,
  via `aLeRole` de packages/shared).
- Toute route avec `:dossierId` porte `@UseGuards(AccesDossierGuard)` (404 inconnu, 403 refusé) ; une
  liste se filtre dans le service selon le rôle (voir `DossierService.lister`).
- Session : JWT d'accès 15 min (`JWT_SECRET`) + jeton de rafraîchissement 14 j tourné à chaque usage
  (rejeu = famille révoquée), en cookies httpOnly `SameSite=Strict` posés par l'API ; le web ne les lit
  jamais (`apps/web/src/lib/api.ts` rafraîchit une fois sur 401).
- Jetons envoyés par email (activation, réinitialisation, invitation) : usage unique, empreinte SHA-256
  en base, lien en fragment `#jeton=` vers une page web qui fait le POST.
- Erreurs : `ErreurMetier` avec un `code` de `CodeErreur` (packages/shared) que le web traduit.
- Corps de requête validés par `valider(schemaZod, corps)` : le 400 nomme les champs, jamais les valeurs.

## Notifications et web

- Toute notification passe par `NotificationsService.notifier()` (apps/api/src/notifications) : ligne dans
  l'application + email + WhatsApp (désactivé par défaut, `WHATSAPP_ACTIVE`) via les files, jamais pendant la requête.
- Web : écrans client (`'use client'`) qui appellent l'API par `useApi`/`agir` (apps/web/src/lib/utiliser-api.ts) ;
  composants du design dans `apps/web/src/components/ui.tsx`, styles dans `globals.css`, libellés français des
  énumérations dans `lib/libelles.ts` (un test vérifie qu'aucune valeur n'est oubliée). Espaces : `/etudiant`,
  `/conseiller` (l'administrateur y a accès), `/admin`.

- Site public (`apps/web/src/app/(public)`) : textes par défaut et clés autorisées dans `packages/shared/src/site.ts`,
  édités par l'administrateur (`/admin/site`) ; aucun chiffre affiché tant qu'il n'est pas saisi ; un témoignage
  n'est publiable qu'avec la date de l'accord de la personne (CHECK en base). Langues : `src/i18n` (fr ouvert ;
  en et ar préparés).

## Règles non négociables

- PAS de paiement en ligne. L'administrateur enregistre les paiements reçus (espèces ou virement).
- Chaque endpoint vérifie l'accès au dossier : conseiller assigné, admin ou étudiant propriétaire.
  Chaque règle d'accès a son test.
- Fichiers : on enregistre une clé de stockage, jamais d'URL. Les URL signées durent 5 min.
- Données personnelles (loi 09-08) : jamais dans les logs ; consentement horodaté.
- Emails, WhatsApp et PDF passent par la file de jobs, jamais pendant la requête HTTP.

## Exploitation

- Revue de sécurité : `docs/SECURITE.md` ; sauvegardes, supervision, recette, CNDP : `docs/EXPLOITATION.md`.
- Sauvegarde chiffrée : `scripts/sauvegarde.sh` ; test de restauration : `scripts/test-restauration.sh <fichier>`
  (avec `PG_CONTAINER=campusinfo-postgres-1` en local).
- En-têtes de sécurité posés dans `apps/api/src/app.ts` et `apps/web/next.config.ts` (test : `test/entetes.test.ts`).

## Commandes

- `make up` lance tout en conteneurs, api, worker et web compris (`Dockerfile` multi-cibles + profil `app` de
  docker-compose.yml ; ports 3000/3001 : arrêter `pnpm dev` avant). `make infra` ne lance que les services, pour
  `make dev`.
- `make help` liste les raccourcis du `Makefile` (`make setup`, `make dev`, `make check`, `make test-api FILE=...`).

- Démarrage : `cp .env.example .env` · `docker compose up -d` · `pnpm install` · `pnpm db:deploy` · `pnpm db:seed` · `pnpm dev`
- Vérifications : `pnpm lint` · `pnpm typecheck` · `pnpm test` · `pnpm format`
- Un seul fichier de test : `pnpm --filter @campusinfo/api exec vitest run src/sante/sante.controller.test.ts`
- Tests de l'api : projet `unit` (`src/`, sans base) et `integration` (`test/`, API complète sur
  `campusinfo_test` + Redis, file d'emails remplacée par un faux) :
  `pnpm --filter @campusinfo/api exec vitest run --project integration test/acces.test.ts`
- Tests de packages/db : projet `unit` sans base, projet `integration` sur `campusinfo_test`
  (vidée puis migrée à chaque lancement) : `pnpm --filter @campusinfo/db exec vitest run --project unit`
- Schéma : modifier `schema.prisma` puis `pnpm db:migrate` (nouvelle migration) ; `pnpm db:studio` pour explorer.
  Ne pas modifier une migration déjà appliquée.
- Parcours de bout en bout dans Chrome (api, web et base seedée en marche) :
  `E2E_WEB=http://localhost:3000 pnpm --filter @campusinfo/web e2e` (`apps/web/e2e/parcours.e2e.mjs`, hors `pnpm test`)
- Email de test via la file et le worker : `pnpm --filter @campusinfo/worker email:test`, visible sur http://localhost:8025
- Ports : web 3000 · api 3001 (`/api`, santé : `/api/sante`) · Postgres 5432 · Redis 6379 · S3 9000 (console : http://localhost:9001/rustfs/console/) · Mailpit 8025
- Comptes de démo : `admin@`, `conseiller1..3@`, `etudiant01..10@example.test`, mot de passe `SEED_PASSWORD`
