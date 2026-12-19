#!/bin/sh
# Les avis simulés et les commits restent dans un dépôt jetable.
set -eu
cd "$(dirname "$0")/.."
hook="$PWD/.githooks/pre-push"
test -x "$hook" || { echo "Hook absent" >&2; exit 1; }
for variable in $(git rev-parse --local-env-vars); do unset "$variable"; done
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
cd "$tmp"
git init -q -b main
git config user.name Test
git config user.email test@example.org
git config commit.gpgsign false
git config core.hooksPath /dev/null
commit() {
  git add .
  git commit -qm test
  git rev-parse HEAD
}
check() {
  if printf 'HEAD %s refs/heads/%s %s\n' "$head" "$1" "$base" | "$hook" origin >result 2>&1; then
    result=ok
  else
    result=refus
  fi
  if [ "$result" != "$2" ]; then cat result >&2; exit 1; fi
  rm result
}
mkdir tests
printf '#!/bin/sh\ntest ! -f failure\n' > tests/verify.sh
chmod +x tests/verify.sh
mkdir -p .codex/agents
echo "Protocole validé" > AGENTS.md
echo "Profil validé" > .codex/agents/quality.toml
echo journal > decision.md
base=$(commit)
reference=$base
git update-ref refs/remotes/origin/main "$reference"
echo note >> decision.md
head=$(commit)
check main ok
journal=$head
echo code > app
head=$(commit)
check main refus
base=$journal
check main refus
check feat refus
reviews=".git/reviews/$head"
mkdir -p "$reviews"
approve() {
  printf 'APPROVED %s %s %s\n' "$1" "$reference" "$2" > "$reviews/$3"
}
approve_all() {
  reviews=".git/reviews/$head"
  mkdir -p "$reviews"
  approve "$head" a quality
  approve "$head" b functional
  approve "$head" c security
}
approve "$head" a quality
approve "$head" b functional
approve "$base" c security
check feat refus
approve "$head" b security
check feat refus
approve "$head" c security
check feat ok
for role in quality functional security; do
  mv "$reviews/$role" "$reviews/hold"
  check feat refus
  mv "$reviews/hold" "$reviews/$role"
done
# La référence fait partie de chaque avis.
git update-ref refs/remotes/origin/main "$journal"
check feat refus
git update-ref refs/remotes/origin/main "$reference"
touch failure
head=$(commit)
check feat refus
approve_all
# La copie locale réussit, mais le commit envoyé doit toujours échouer.
rm failure
check feat refus
# Une donnée fictive ajoutée uniquement lors de la fusion doit être détectée.
touch failure
git switch -q -c side "$base"
echo note > note
commit > /dev/null
git switch -q main
git merge -q --no-commit side
printf 'ghp_%s\n' "$(openssl rand -hex 18)" > token.txt
rm failure
head=$(commit)
approve_all
check feat refus
# Modifier les règles ou un profil exige un quatrième avis indépendant.
# Utiliser une branche propre, sans la fusion contenant la donnée fictive.
git switch -q -c policy "$reference"
for file in AGENTS.md .codex/agents/quality.toml .codex/agents/audit.toml tests/agents.py; do
  echo "Proposition" > "$file"
  head=$(commit)
  approve_all
  check feat refus
  approve "$head" a audit
  check feat refus
  approve "$head" d audit
  check feat ok
  mission=$("$hook" --mission quality </dev/null)
  echo "$mission" | grep -q 'Protocole validé'
  echo "$mission" | grep -q 'Profil validé'
  if echo "$mission" | grep -q 'Proposition'; then exit 1; fi
  git switch -q --detach "$reference"
done
if "$hook" --mission absent </dev/null 2>/dev/null; then exit 1; fi
# Le profil candidat ne peut pas servir de référence à sa propre création.
echo "Proposition" > .codex/agents/audit.toml
if "$hook" --mission audit </dev/null 2>/dev/null; then exit 1; fi
echo "OK — publication du journal, revues et blocage des tests en échec."
