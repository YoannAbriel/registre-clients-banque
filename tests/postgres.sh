#!/bin/sh
# Chaque exécution utilise son propre projet Docker et un volume jetable.
set -eu
cd "$(dirname "$0")/.."
project="test-clients-$(openssl rand -hex 8)"
tmp=$(mktemp -d)
export POSTGRES_SECRET_FILE="$tmp/password"

compose() {
  docker compose -p "$project" -f compose.yaml "$@"
}

cleanup() {
  status=$?
  failed=0
  compose down --volumes || failed=1
  rm -f "$tmp/password" "$tmp/empty" "$tmp/wrong" || failed=1
  rmdir "$tmp" || failed=1
  if [ "$status" -ne 0 ]; then exit "$status"; fi
  exit "$failed"
}
trap cleanup EXIT

sql() {
  # Les variables sont lues par le shell du conteneur.
  # shellcheck disable=SC2016
  compose exec -T db sh -ec '
    export PGPASSWORD="$(cat "$POSTGRES_PASSWORD_FILE")"
    exec psql -X -w -h db -U postgres -d clients -v ON_ERROR_STOP=1 -Atc "$1"
  ' sh "$1"
}

check_row() {
  value=$(sql 'SELECT valeur FROM temoin') || { echo "Lecture impossible après $1" >&2; exit 1; }
  [ "$value" = Lina ] || { echo "Donnée perdue après $1" >&2; exit 1; }
  echo "OK : ligne retrouvée après $1."
}

# Dossier privé côté hôte. Le compte postgres doit pouvoir lire le fichier monté.
openssl rand -hex 32 > "$tmp/password"
chmod 444 "$tmp/password"
compose up -d --wait --wait-timeout 60 db
sql "CREATE TABLE temoin (valeur text); INSERT INTO temoin VALUES ('Lina');"
compose restart db
compose up -d --wait --wait-timeout 60 db
check_row redémarrage
compose down
compose up -d --wait --wait-timeout 60 db
check_row recréation

# Le volume initialisé ne doit pas masquer un secret devenu vide.
compose down
# Un fichier par scénario pour éviter de réutiliser un montage en cache.
export POSTGRES_SECRET_FILE="$tmp/empty"
touch "$POSTGRES_SECRET_FILE"
chmod 444 "$POSTGRES_SECRET_FILE"
if compose up -d --wait --wait-timeout 30 db; then
  echo "Un secret vide a été accepté." >&2
  exit 1
fi
compose logs db | grep -q 'Secret PostgreSQL vide' || { echo "Échec de démarrage inattendu" >&2; exit 1; }
compose down

# Un autre secret non vide doit faire échouer la sonde réseau.
export POSTGRES_SECRET_FILE="$tmp/wrong"
openssl rand -hex 32 > "$POSTGRES_SECRET_FILE"
chmod 444 "$POSTGRES_SECRET_FILE"
if compose up -d --wait --wait-timeout 60 db; then
  echo "La base est annoncée prête malgré un autre mot de passe." >&2
  exit 1
fi
health=$(docker inspect --format '{{.State.Health.Status}}' "$(compose ps -q db)")
if [ "$health" != unhealthy ]; then
  echo "La sonde devait atteindre unhealthy, état obtenu : $health" >&2
  exit 1
fi
compose logs db | grep -q 'password authentication failed' || { echo "Échec de connexion inattendu" >&2; exit 1; }
compose down
export POSTGRES_SECRET_FILE="$tmp/password"
compose up -d --wait --wait-timeout 60 db
check_row "restauration du secret"
