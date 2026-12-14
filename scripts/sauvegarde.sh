#!/usr/bin/env bash
# Sauvegarde chiffrée de la base PostgreSQL (à lancer chaque nuit par cron / planificateur du serveur).
#
#   BACKUP_PASSPHRASE   phrase secrète de chiffrement (gardée hors du serveur, avec la procédure de restauration)
#   BACKUP_DIR          dossier de destination local (défaut : ./sauvegardes)
#   BACKUP_RETENTION    nombre de jours conservés en local (défaut : 14)
#   BACKUP_COPY_CMD     commande de copie hors site, reçoit le chemin du fichier en argument
#                       (ex. « rclone copyto --s3-... » ou « aws s3 cp --sse AES256 »)
#   PG_CONTAINER        si défini, pg_dump est exécuté dans ce conteneur Docker (développement)
#
# Le fichier produit (.dump.enc) contient des données personnelles : il ne quitte jamais le serveur en clair.
set -euo pipefail

: "${BACKUP_PASSPHRASE:?BACKUP_PASSPHRASE est obligatoire}"
dossier="${BACKUP_DIR:-./sauvegardes}"
retention="${BACKUP_RETENTION:-14}"
base="${POSTGRES_DB:-campusinfo}"
utilisateur="${POSTGRES_USER:-campusinfo}"
horodatage="$(date -u +%Y%m%dT%H%M%SZ)"
fichier="${dossier}/${base}-${horodatage}.dump.enc"

mkdir -p "$dossier"
umask 077

if [[ -n "${PG_CONTAINER:-}" ]]; then
  dump=(docker exec "$PG_CONTAINER" pg_dump -U "$utilisateur" -d "$base" --format=custom --no-owner)
else
  dump=(pg_dump --format=custom --no-owner "$base")
fi

# Chiffrement AES-256 ; la phrase passe par l'environnement, jamais par la ligne de commande.
export BACKUP_PASSPHRASE
"${dump[@]}" | openssl enc -aes-256-cbc -pbkdf2 -iter 600000 -salt -pass env:BACKUP_PASSPHRASE -out "$fichier"

taille="$(wc -c <"$fichier")"
if [[ "$taille" -lt 1024 ]]; then
  echo "Sauvegarde suspecte (${taille} octets) : $fichier" >&2
  exit 1
fi

if [[ -n "${BACKUP_COPY_CMD:-}" ]]; then
  # shellcheck disable=SC2086
  $BACKUP_COPY_CMD "$fichier"
fi

find "$dossier" -name "${base}-*.dump.enc" -mtime +"$retention" -delete
echo "Sauvegarde créée : $fichier (${taille} octets)"
