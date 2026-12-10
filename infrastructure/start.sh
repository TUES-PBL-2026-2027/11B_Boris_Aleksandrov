#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
# Keep the school's DB and staff credentials separate from the prototype.
if [ ! -f .env.school ]; then
    (umask 077; set -C
     printf 'SCHOOL_DB_PASSWORD=%s\nSTAFF_PASSWORD=%s\n' "$(openssl rand -hex 24)" "$(openssl rand -hex 12)" > .env.school)
fi
if [ "$#" -eq 1 ]; then
    exec docker compose --env-file "$1" --env-file .env.school up -d --build --wait
fi
exec docker compose --env-file .env.school up -d --build --wait
