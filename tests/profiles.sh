#!/bin/sh
# Deux projets jetables. Aucun accès aux volumes et secrets de la démo.
set -eu
cd "$(dirname "$0")/.."
project="test-profils-$(openssl rand -hex 8)"
tmp=$(mktemp -d)
export BANQUE_PORT=0 BANQUE_WEB_PORT=0 BANQUE_WEB_IMAGE="$project:web"
export BANQUE_IMAGE="$project:local" BANQUE_PROJECT="$project"
cp banque compose*.yaml "$tmp/"
cp -R postgres "$tmp/"
unset POSTGRES_PASSWORD APP_PASSWORD BANQUE_AGE_MINIMUM

compose() {
  env_name=$1
  shift
  BANQUE_ENV="$env_name" docker compose --env-file "$tmp/.env.$env_name" \
    -p "$project-$env_name" -f "$tmp/compose.yaml" -f "$tmp/compose.profils.yaml" "$@"
}

cleanup() {
  failed=0
  if [ "${suspendue:-0}" = 1 ]; then compose dev unpause db || failed=1; fi
  for profile in dev recette; do
    BANQUE_ENV="$profile" docker compose --env-file /dev/null -p "$project-$profile" \
      -f "$tmp/compose.yaml" -f "$tmp/compose.profils.yaml" down -v || failed=1
  done
  if docker image inspect "$BANQUE_IMAGE" >/dev/null 2>&1; then
    docker image rm "$BANQUE_IMAGE" >/dev/null || failed=1
  fi
  if docker image inspect "$BANQUE_WEB_IMAGE" >/dev/null 2>&1; then
    docker image rm "$BANQUE_WEB_IMAGE" >/dev/null || failed=1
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
./banque build --check-ports
cp -R tests/web "$tmp/web"
(cd "$tmp/web" && npm ci --ignore-scripts --no-fund)

# Même un ancien lanceur qui imposerait banque-dev ne peut pas cibler la démo.
export REAL_DOCKER
REAL_DOCKER=$(command -v docker)
cat > "$tmp/docker" <<'GUARD'
#!/bin/sh
set -eu
case " $* " in
  " compose "*" -p $BANQUE_PROJECT-dev "*|" compose "*" -p $BANQUE_PROJECT-recette "*|\
  " volume ls "*" name=$BANQUE_PROJECT-dev_pgdata "|" volume ls "*" name=$BANQUE_PROJECT-recette_pgdata "|\
  " volume inspect "*" $BANQUE_PROJECT-dev_pgdata "|\
  " volume inspect "*" $BANQUE_PROJECT-recette_pgdata "|\
  " run "*" $BANQUE_IMAGE "*|" image inspect $BANQUE_IMAGE "|" image rm $BANQUE_IMAGE "|\
  " image inspect $BANQUE_WEB_IMAGE "|" image rm $BANQUE_WEB_IMAGE ") ;;
  *) echo "Projet Docker de test obligatoire" >&2; exit 1 ;;
esac
exec "$REAL_DOCKER" "$@"
GUARD
chmod +x "$tmp/docker"
export PATH="$tmp:$PATH"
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
  if [ "$profile" = recette ]; then
    BANQUE_AGE_MINIMUM=21 "$tmp/banque" "$profile" up
  else
    "$tmp/banque" "$profile" up
  fi
  compose "$profile" logs api | grep -q "Connexion vérifiée pour $profile sur clients_$profile"
  rights=$(sql "$profile" "SELECT rolsuper OR rolcreatedb OR rolcreaterole FROM pg_roles WHERE rolname='app_$profile'")
  [ "$rights" = f ] || { echo "Compte applicatif absent ou privilégié" >&2; exit 1; }
  sql "$profile" "CREATE TABLE temoin (prenom text); GRANT SELECT, INSERT ON temoin TO app_$profile;"
done

port() {
  address=$(compose "$1" port "${2:-api}" 8080)
  case "$address" in
    127.0.0.1:*) echo "${address##*:}" ;;
    *) echo "Port local absent ou exposé au réseau" >&2; exit 1 ;;
  esac
}

# La même copie peut relancer son interface sur le port déjà publié.
BANQUE_WEB_PORT=$(port dev web) "$tmp/banque" dev web

dev_port=$(port dev)
recette_port=$(port recette)
python3 tests/lecture.py "$dev_port" "$recette_port"
dev_web="http://127.0.0.1:$(port dev web)"
recette_web="http://127.0.0.1:$(port recette web)"
python3 -B tests/limites.py "$dev_port" "$(port dev web)"
node "$tmp/web/registre.mjs" "$dev_web" "$recette_web"
node "$tmp/web/ajout.mjs" "$recette_web" "http://127.0.0.1:$recette_port"
node "$tmp/web/sante.mjs" "$recette_web"
node "$tmp/web/percentile.mjs" "$recette_web"
node "$tmp/web/modification.mjs" "$recette_web"
python3 -B tests/creation.py "$dev_port" "$recette_port"
sql recette "INSERT INTO registre.client (nom, prenom, email, date_naissance)
    VALUES ('Test', 'Alex', 'ancienne@example.org', CURRENT_DATE - INTERVAL '19 years')"
python3 -B tests/modification.py "$dev_port" "$recette_port"
for seuil in -1 texte '2 1'; do
  if (export BANQUE_AGE_MINIMUM="$seuil"; compose dev run --rm -T --no-deps api \
      --spring.main.web-application-type=none) >"$tmp/log" 2>&1; then
    echo "Seuil invalide accepté" >&2
    exit 1
  fi
  grep -Ei 'age.minimum|ageMinimum|âge minimum' "$tmp/log" >/dev/null
done

# Une erreur interne doit rester distincte d’une base indisponible.
sql dev "ALTER TABLE registre.client RENAME TO indisponible"
python3 tests/lecture.py erreur "$dev_port"
sql dev "ALTER TABLE registre.indisponible RENAME TO client"
compose dev logs api db > "$tmp/serveur"
if grep -Eq 'example\.org|Lina|Morel|Aubry|Éloïse|SELECT id, nom|org.postgresql.util.PSQLException' "$tmp/serveur"; then
  echo "Détail confidentiel dans les journaux applicatifs" >&2
  exit 1
fi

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
# Une seconde copie ne peut pas reprendre la base arrêtée ni changer ses accès.
mkdir "$tmp/autre"
cp banque compose*.yaml "$tmp/autre/"
if "$tmp/autre/banque" dev reset >"$tmp/log" 2>&1; then exit 1; fi
grep -q 'autre copie' "$tmp/log"
check_data recette Marc
"$tmp/banque" dev up
compose recette restart db
compose recette up -d --no-build --wait --wait-timeout 90
check_data dev Lina
check_data recette Marc
echo "OK — Lina en dev, Marc en recette, y compris après recréation et redémarrage."

# Chaque opération doit conserver les lignes et ne modifier que les accès de dev.
cp "$tmp/.env.recette" "$tmp/recette-avant"
for action in rotate reset; do
  cp "$tmp/.env.dev" "$tmp/avant"
  if [ "$action" = reset ]; then
    compose dev down
    mv "$tmp/.env.dev" "$tmp/perdu"
  fi
  "$tmp/banque" dev "$action"
  compose dev exec -T api wget -q -O /dev/null http://127.0.0.1:8080/actuator/health
  cmp -s "$tmp/.env.recette" "$tmp/recette-avant"
  check_data dev Lina
  check_data recette Marc
  for role in postgres app_dev; do
    key=POSTGRES_PASSWORD
    if [ "$role" = app_dev ]; then key=APP_PASSWORD; fi
    # shellcheck disable=SC2016
    if sed -n "s/^$key=//p" "$tmp/avant" | compose dev exec -T db sh -ec '
      read -r PGPASSWORD
      export PGPASSWORD
      psql -X -w -h db -U "$1" -d clients_dev -Atc "SELECT 1"
    ' sh "$role" >"$tmp/refus" 2>&1; then
      echo "Ancien accès encore valide" >&2
      exit 1
    fi
    grep -q 'password authentication failed' "$tmp/refus"
  done
done
echo "OK — rotation et récupération après perte du fichier, anciens accès refusés."

# Attendre la prise du verrou puis une vraie lecture en attente avant de couper.
attendre_verrou() {
  tentative=0
  while [ "$tentative" -lt 30 ]; do
    if [ "$(sql dev "SELECT EXISTS (SELECT FROM pg_locks
      WHERE relation = 'registre.client'::regclass AND $1)")" = t ]; then
      return
    fi
    tentative=$((tentative + 1))
    sleep 0.1
  done
  echo "Verrou attendu absent" >&2
  exit 1
}

# Une demande qui dépasse le délai du serveur web ne doit pas aboutir plus tard.
instantane="SELECT * FROM registre.client ORDER BY id"
sql dev "$instantane" >"$tmp/avant-attente"
sql dev "BEGIN; LOCK TABLE registre.client IN SHARE MODE; SELECT pg_sleep(12); COMMIT" >"$tmp/attente" &
blocage=$!
attendre_verrou "granted AND mode = 'ShareLock'"
python3 -B tests/limites.py attente "$(port dev web)"
wait "$blocage"
sql dev "$instantane" >"$tmp/apres-attente"
cmp "$tmp/avant-attente" "$tmp/apres-attente"

# Le serveur lit la version courante puis attend la fin de la correction en base.
sql dev "$(cat tests/correction.sql)" >"$tmp/correction" &
correction=$!
attendre_verrou "granted AND mode = 'RowExclusiveLock'"
python3 -B tests/modification.py suppression "$(port dev)"
wait "$correction"

# Sans réponse du serveur, le pilote doit aussi limiter l’attente sur un canal ouvert.
dev_web_port=$(port dev web)
curl -fsS "http://127.0.0.1:$dev_web_port/api/clients" >/dev/null
suspendue=1
compose dev pause db
python3 -B tests/limites.py suspension "$dev_web_port"
compose dev unpause db
suspendue=0
# Après la suspension, Compose peut encore voir le dernier échec de la sonde.
tentative=0
until [ "$(compose dev ps --format '{{.Health}}' db)" = healthy ]; do
  tentative=$((tentative + 1))
  if [ "$tentative" -ge 20 ]; then
    echo "PostgreSQL ne répond pas après la suspension." >&2
    exit 1
  fi
  sleep 1
done

# Une suppression volontaire ne doit pas être annulée par le prochain démarrage.
sql dev "DELETE FROM registre.client"
compose dev restart api
compose dev up -d --no-build --no-recreate --wait --wait-timeout 90
python3 tests/lecture.py vide "$(port dev)"
dev_port=$(port dev)
sql dev "BEGIN; LOCK TABLE registre.client IN ACCESS EXCLUSIVE MODE; SELECT pg_sleep(45)" >"$tmp/verrou" 2>&1 &
verrou=$!
attendre_verrou "granted AND mode = 'AccessExclusiveLock'"
python3 tests/lecture.py panne "$dev_port" &
lecture=$!
attendre_verrou "NOT granted AND mode = 'AccessShareLock'"
compose dev stop db
wait "$verrou" || :  # PostgreSQL interrompt la transaction pendant l'arrêt.
wait "$lecture"
python3 tests/lecture.py panne "$dev_port"
# Seul le groupe PostgreSQL est visible par le navigateur.
bilan=$(curl -sS --max-time 12 -o "$tmp/bilan" -w '%{http_code}' "http://127.0.0.1:$(port dev web)/api/sante")
[ "$bilan" = 503 ] || exit 1
python3 -c 'import json,sys; assert json.load(sys.stdin) == {"status":"DOWN"}' < "$tmp/bilan"
compose dev logs api > "$tmp/panne"
if grep -Eq '\.java:[0-9]+|org\.postgresql\.util\.PSQLException' "$tmp/panne"; then
  echo "Trace Java dans le journal pendant la panne" >&2
  exit 1
fi
compose dev start db
compose dev up -d --no-build --no-recreate --wait --wait-timeout 90
python3 tests/lecture.py vide "$(port dev)"
echo "OK — suppression persistante, erreur 503 et reprise."
