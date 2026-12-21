#!/bin/sh
# Starts the school stack on http://localhost:8080.
#   ./infrastructure/start.sh                 build the images from this checkout
#   ./infrastructure/start.sh --pull          run the latest images published by CI
#   ./infrastructure/start.sh path/to/.env    also pass the voice settings from that file
set -eu
cd "$(dirname "$0")/.."
# Keep the school's DB and staff credentials separate from the prototype.
if [ ! -f .env.school ]; then
    (umask 077; set -C
     printf 'SCHOOL_DB_PASSWORD=%s\nSTAFF_PASSWORD=%s\n' "$(openssl rand -hex 24)" "$(openssl rand -hex 12)" > .env.school)
fi
mode=--build
if [ "${1:-}" = "--pull" ]; then
    shift
    export IMAGE_TAG=latest
    docker compose --env-file .env.school pull api web
    mode=--no-build
fi
if [ "$#" -eq 1 ]; then
    docker compose --env-file "$1" --env-file .env.school up -d $mode --wait
else
    docker compose --env-file .env.school up -d $mode --wait
fi
echo "Open http://localhost:${SCHOOL_PORT:-8080}/staff as staff@callnine.local, password STAFF_PASSWORD from .env.school."
