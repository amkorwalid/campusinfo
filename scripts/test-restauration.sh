#!/usr/bin/env bash
# Test de restauration : déchiffre une sauvegarde, la restaure dans une base jetable et compare les effectifs
# des tables avec la base source. À faire à chaque changement d'hébergement et au moins chaque trimestre.
#
#   usage : scripts/test-restauration.sh <fichier.dump.enc>
#   BACKUP_PASSPHRASE   phrase de chiffrement utilisée par sauvegarde.sh
#   PG_CONTAINER        conteneur Docker PostgreSQL (développement) ; sinon psql/pg_restore locaux
set -euo pipefail

fichier="${1:?usage : test-restauration.sh <fichier.dump.enc>}"
: "${BACKUP_PASSPHRASE:?BACKUP_PASSPHRASE est obligatoire}"
base="${POSTGRES_DB:-campusinfo}"
utilisateur="${POSTGRES_USER:-campusinfo}"
jetable="${base}_restauration_$$"

if [[ -n "${PG_CONTAINER:-}" ]]; then
  psql_() { docker exec -i "$PG_CONTAINER" psql -U "$utilisateur" -v ON_ERROR_STOP=1 "$@"; }
  restaurer() { docker exec -i "$PG_CONTAINER" pg_restore -U "$utilisateur" -d "$jetable" --no-owner; }
else
  psql_() { psql -v ON_ERROR_STOP=1 "$@"; }
  restaurer() { pg_restore -d "$jetable" --no-owner; }
fi

nettoyer() { psql_ -d postgres -q -c "DROP DATABASE IF EXISTS \"$jetable\"" >/dev/null || true; }
trap nettoyer EXIT

psql_ -d postgres -q -c "CREATE DATABASE \"$jetable\""
export BACKUP_PASSPHRASE
openssl enc -d -aes-256-cbc -pbkdf2 -iter 600000 -pass env:BACKUP_PASSPHRASE -in "$fichier" | restaurer

comptes='SELECT string_agg(format($$SELECT %L AS t, count(*) AS n FROM %I$$, table_name, table_name), $$ UNION ALL $$ ORDER BY table_name) FROM information_schema.tables WHERE table_schema = $$public$$ AND table_type = $$BASE TABLE$$ AND table_name <> $$_prisma_migrations$$'
effectifs() {
  local cible="$1"
  psql_ -d "$cible" -At -c "$comptes" | psql_ -d "$cible" -At | sort
}
attendu="$(effectifs "$base")"
obtenu="$(effectifs "$jetable")"

if [[ "$attendu" == "$obtenu" ]]; then
  echo "Restauration vérifiée : $(echo "$obtenu" | wc -l) tables, effectifs identiques à la base source."
else
  echo "ÉCART entre la base source et la restauration :" >&2
  diff <(echo "$attendu") <(echo "$obtenu") >&2 || true
  exit 1
fi
