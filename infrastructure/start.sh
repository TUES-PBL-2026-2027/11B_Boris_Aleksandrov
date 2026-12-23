#!/bin/sh
# Opens the restaurant: starts the database, Java, the website and Nginx on http://localhost:8080.
#   ./infrastructure/start.sh                 build the images from this checkout
#   ./infrastructure/start.sh --pull          run the latest images published by CI
#   ./infrastructure/start.sh path/to/.env    also pass the voice settings from that file
set -eu
cd "$(dirname "$0")/.."
# Make the passwords the first time. Later runs keep them.
./infrastructure/passwords.sh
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
