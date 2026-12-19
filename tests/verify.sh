#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
python3 tests/agents.py
shellcheck banque tests/*.sh .githooks/pre-push
docker compose -f compose.yaml config --quiet
./tests/hooks.sh
./tests/postgres.sh
./tests/profiles.sh
