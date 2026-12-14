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

## Règles non négociables

- PAS de paiement en ligne. L'administrateur enregistre les paiements reçus (espèces ou virement).
- Chaque endpoint vérifie l'accès au dossier : conseiller assigné, admin ou étudiant propriétaire.
  Chaque règle d'accès a son test.
- Fichiers : on enregistre une clé de stockage, jamais d'URL. Les URL signées durent 5 min.
- Données personnelles (loi 09-08) : jamais dans les logs ; consentement horodaté.
- Emails, WhatsApp et PDF passent par la file de jobs, jamais pendant la requête HTTP.

## Commandes

- Démarrage : `cp .env.example .env` · `docker compose up -d` · `pnpm install` · `pnpm db:deploy` · `pnpm db:seed` · `pnpm dev`
- Vérifications : `pnpm lint` · `pnpm typecheck` · `pnpm test` · `pnpm format`
- Un seul fichier de test : `pnpm --filter @campusinfo/api exec vitest run src/sante/sante.controller.test.ts`
- Tests de packages/db : projet `unit` sans base, projet `integration` sur `campusinfo_test`
  (vidée puis migrée à chaque lancement) : `pnpm --filter @campusinfo/db exec vitest run --project unit`
- Schéma : modifier `schema.prisma` puis `pnpm db:migrate` (nouvelle migration) ; `pnpm db:studio` pour explorer.
  Ne pas modifier une migration déjà appliquée.
- Email de test via la file et le worker : `pnpm --filter @campusinfo/worker email:test`, visible sur http://localhost:8025
- Ports : web 3000 · api 3001 (`/api`, santé : `/api/sante`) · Postgres 5432 · Redis 6379 · S3 9000 (console : http://localhost:9001/rustfs/console/) · Mailpit 8025
- Comptes de démo : `admin@`, `conseiller1..3@`, `etudiant01..10@example.test`, mot de passe `SEED_PASSWORD`
