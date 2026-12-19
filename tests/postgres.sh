#!/bin/sh
# Ce test doit échouer si la base ne survit pas au remplacement du conteneur.
set -eu
cd "$(dirname "$0")/.."
test -f compose.yaml || { echo "Configuration PostgreSQL absente" >&2; exit 1; }

# Toutes les opérations, y compris le nettoyage, ciblent un projet jetable.
tmp=$(mktemp -d)
project="test-clients-$(openssl rand -hex 8)"
compose() {
  docker compose -p "$project" -f compose.yaml "$@"
}
cleanup() {
  compose down --volumes
  rm -f "$tmp/password"
  rmdir "$tmp"
}
trap cleanup EXIT
openssl rand -hex 32 > "$tmp/password"
chmod 444 "$tmp/password"  # Lecture par postgres dans le conteneur, dossier privé côté hôte.
export POSTGRES_SECRET_FILE="$tmp/password"

sql() {
  compose exec -T db psql -X -v ON_ERROR_STOP=1 -U postgres -d clients -Atc "$1"
}

compose up -d --wait --wait-timeout 60 db
sql "CREATE TABLE temoin (valeur text); INSERT INTO temoin VALUES ('Lina');"
compose restart db
compose up -d --wait --wait-timeout 60 db
[ "$(sql 'SELECT valeur FROM temoin')" = "Lina" ] || exit 1
echo "OK : ligne retrouvée après redémarrage."
compose down
compose up -d --wait --wait-timeout 60 db

if [ "$(sql "SELECT to_regclass('public.temoin')")" != "temoin" ] ||
   [ "$(sql 'SELECT valeur FROM temoin')" != "Lina" ]; then
  echo "Échec : donnée perdue après recréation." >&2
  exit 1
fi
echo "OK : ligne retrouvée après recréation du conteneur."
