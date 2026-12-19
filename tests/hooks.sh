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
printf '#!/bin/sh\nexit 0\n' > tests/verify.sh
chmod +x tests/verify.sh
echo journal > decision.md
base=$(commit)
git update-ref refs/remotes/origin/main "$base"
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
  printf 'APPROVED %s %s\n' "$1" "$2" > "$reviews/$3"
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
printf '#!/bin/sh\nexit 1\n' > tests/verify.sh
head=$(commit)
check feat refus
approve_all
# La copie locale réussit, mais le commit envoyé doit toujours échouer.
printf '#!/bin/sh\nexit 0\n' > tests/verify.sh
check feat refus
# Une donnée fictive ajoutée uniquement lors de la fusion doit être détectée.
git show HEAD:tests/verify.sh > tests/verify.sh
git switch -q -c side "$base"
echo note > note
commit > /dev/null
git switch -q main
git merge -q --no-commit side
printf 'ghp_%s\n' "$(openssl rand -hex 18)" > token.txt
printf '#!/bin/sh\nexit 0\n' > tests/verify.sh
head=$(commit)
approve_all
check feat refus
echo "OK — publication du journal, revues et blocage des tests en échec."
