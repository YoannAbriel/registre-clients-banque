#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
shellcheck tests/*.sh .githooks/pre-push
docker compose -f compose.yaml config --quiet
./tests/hooks.sh
./tests/postgres.sh
