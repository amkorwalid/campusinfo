# Campus Info — raccourcis pour les commandes courantes (voir CLAUDE.md).
# `make` ou `make help` liste les cibles.

.DEFAULT_GOAL := help
SHELL := bash

PNPM ?= pnpm
PG_CONTAINER ?= campusinfo-postgres-1

.PHONY: help setup env install up infra down logs dev build app-build app-logs \
        db-deploy db-migrate db-seed db-reset db-studio db-generate \
        lint typecheck test test-unit test-api test-db format format-check check \
        e2e email-test backup restore clean

help: ## Liste les cibles
	@awk 'BEGIN {FS = ":.*## "} /^[a-zA-Z0-9_-]+:.*## / {printf "  \033[36m%-14s\033[0m %s\n", $$1, $$2}' $(MAKEFILE_LIST)

## --- Démarrage ---------------------------------------------------------

env: ## Crée .env depuis .env.example s'il n'existe pas
	@test -f .env || { cp .env.example .env && echo ".env créé"; }

install: ## Installe les dépendances
	$(PNPM) install

up: env ## Lance tout en conteneurs : services + migrations + api, worker et web (ports 3000/3001)
	docker compose --profile app up -d --build

infra: env ## Démarre seulement Postgres, Redis, S3 (RustFS) et Mailpit
	docker compose up -d

down: ## Arrête tous les conteneurs, applications comprises (les données restent)
	docker compose --profile app down

logs: ## Suit les journaux de tous les conteneurs
	docker compose --profile app logs -f --tail=100

setup: env infra install db-deploy db-seed ## Première installation complète (jamais en production : le seed crée des comptes de démo)

dev: infra ## Lance api, web et worker en mode développement (arrête d'abord leurs conteneurs)
	# Sinon : ports 3000/3001 déjà pris, et deux workers se partageraient la file de jobs
	docker compose --profile app stop api worker web
	$(PNPM) dev

build: ## Compile tous les paquets et applications
	$(PNPM) build

app-build: ## Construit les images des applications (api, worker, web)
	docker compose --profile app build

app-logs: ## Suit les journaux de l'api, du worker et du web
	docker compose --profile app logs -f --tail=100 api worker web

## --- Base de données ---------------------------------------------------

db-generate: ## Régénère le client Prisma
	$(PNPM) db:generate

db-deploy: ## Applique les migrations existantes
	$(PNPM) db:deploy

db-migrate: ## Crée une migration après modification de schema.prisma (interactif)
	$(PNPM) db:migrate

db-seed: ## Charge les données de démo (développement uniquement)
	$(PNPM) db:seed

db-reset: ## Vide et recrée la base de développement (destructif)
	$(PNPM) db:reset

db-studio: ## Ouvre Prisma Studio
	$(PNPM) db:studio

## --- Qualité -----------------------------------------------------------

lint: ## ESLint sur tous les paquets
	$(PNPM) lint

typecheck: ## Vérification des types
	$(PNPM) typecheck

test: ## Toute la suite de tests (base campusinfo_test : ne pas lancer deux fois en parallèle)
	$(PNPM) test

test-unit: ## Tests unitaires de l'api, sans base
	$(PNPM) --filter @campusinfo/api exec vitest run --project unit

test-api: ## Tests d'intégration de l'api (FILE=test/acces.test.ts pour un seul fichier)
	$(PNPM) --filter @campusinfo/api exec vitest run --project integration $(FILE)

test-db: ## Tests d'intégration de packages/db
	$(PNPM) --filter @campusinfo/db exec vitest run --project integration

format: ## Met le code en forme (prettier --write)
	$(PNPM) format

format-check: ## Vérifie la mise en forme sans modifier
	$(PNPM) format:check

check: format-check lint typecheck test ## Ce que lance la CI

## --- Autres ------------------------------------------------------------

e2e: ## Parcours de bout en bout dans Chrome (api, web et base seedée en marche)
	E2E_WEB=$${E2E_WEB:-http://localhost:3000} $(PNPM) --filter @campusinfo/web e2e

email-test: ## Envoie un email de test via la file ; visible sur http://localhost:8025
	$(PNPM) --filter @campusinfo/worker email:test

backup: ## Sauvegarde chiffrée de la base (voir docs/EXPLOITATION.md)
	PG_CONTAINER=$(PG_CONTAINER) ./scripts/sauvegarde.sh

restore: ## Teste la restauration d'une sauvegarde : make restore FILE=sauvegardes/xxx.enc
	@test -n "$(FILE)" || { echo "Usage : make restore FILE=<fichier>"; exit 1; }
	PG_CONTAINER=$(PG_CONTAINER) ./scripts/test-restauration.sh $(FILE)

clean: ## Supprime les dossiers compilés (dist, .next)
	rm -rf packages/*/dist apps/*/dist apps/web/.next
