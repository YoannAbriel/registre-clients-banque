#!/bin/sh
# Deux projets jetables. Aucun accès aux volumes et secrets de la démo.
set -eu
cd "$(dirname "$0")/.."
project="test-profils-$(openssl rand -hex 8)"
tmp=$(mktemp -d)
export BANQUE_IMAGE="$project:local"

compose() {
  env_name=$1
  shift
  BANQUE_ENV="$env_name" BANQUE_SECRETS="$tmp/secrets" docker compose \
    -p "$project-$env_name" -f compose.yaml -f compose.profils.yaml "$@"
}

cleanup() {
  failed=0
  for profile in dev recette; do
    compose "$profile" down -v || failed=1
  done
  if docker image inspect "$BANQUE_IMAGE" >/dev/null 2>&1; then
    docker image rm "$BANQUE_IMAGE" >/dev/null || failed=1
  fi
  rm -rf "$tmp"
  if [ "$failed" -ne 0 ]; then exit 1; fi
}
trap cleanup EXIT

sql() {
  compose "$1" exec -T db psql -X -U postgres -d "clients_$1" -At -v ON_ERROR_STOP=1 -c "$2"
}

check_data() {
  actual=$(sql "$1" 'SELECT prenom FROM temoin')
  [ "$actual" = "$2" ] || { echo "Donnée inattendue en $1" >&2; exit 1; }
}

# Le même binaire sert aux deux profils, y compris pour les insertions de test.
docker build -t "$BANQUE_IMAGE" backend
cp banque "$tmp/"
for invalid in "" prod dev,recette; do
  if "$tmp/banque" "$invalid" init; then exit 1; fi
  if docker run --rm --network none -e SPRING_PROFILES_ACTIVE="$invalid" "$BANQUE_IMAGE" >"$tmp/log" 2>&1; then exit 1; fi
  grep -q 'Choisir un seul profil' "$tmp/log"
done

for profile in dev recette; do
  if "$tmp/banque" "$profile" up >"$tmp/log" 2>&1; then exit 1; fi
  grep -q 'Secret absent ou vide' "$tmp/log"
  "$tmp/banque" "$profile" init
  if "$tmp/banque" "$profile" init; then exit 1; fi
  compose "$profile" up -d --no-build --wait --wait-timeout 90 || { compose "$profile" logs; exit 1; }
  compose "$profile" logs api | grep -q "Connexion vérifiée pour $profile sur clients_$profile"
  rights=$(sql "$profile" "SELECT rolsuper OR rolcreatedb OR rolcreaterole FROM pg_roles WHERE rolname='app_$profile'")
  [ "$rights" = f ] || { echo "Compte applicatif absent ou privilégié" >&2; exit 1; }
  sql "$profile" "CREATE TABLE temoin (prenom text); GRANT SELECT, INSERT ON temoin TO app_$profile;"
done

insert() {
  # Spring exécute ce script uniquement dans le conteneur de test éphémère.
  echo "INSERT INTO temoin VALUES ('$2');" > "$tmp/$1.sql"
  chmod 444 "$tmp/$1.sql"
  compose "$1" run --rm -T --no-deps -v "$tmp/$1.sql:/temoin.sql:ro" api \
    --spring.main.web-application-type=none --spring.sql.init.mode=always \
    --spring.sql.init.data-locations=file:/temoin.sql
}

# Cette base existe et accepte la connexion, mais elle ne correspond pas au profil.
if compose dev run --rm -T --no-deps api --spring.main.web-application-type=none \
    --spring.datasource.url=jdbc:postgresql://db:5432/postgres >"$tmp/log" 2>&1; then
  echo "Une mauvaise base a été acceptée." >&2
  exit 1
fi
grep -q 'ne correspond pas au profil actif' "$tmp/log"

insert dev Lina
check_data recette ""
insert recette Marc
check_data dev Lina
check_data recette Marc
compose dev down
check_data recette Marc
compose dev up -d --no-build --wait --wait-timeout 90
compose recette restart db
compose recette up -d --no-build --wait --wait-timeout 90
check_data dev Lina
check_data recette Marc
echo "OK — Lina en dev, Marc en recette, y compris après recréation et redémarrage."
