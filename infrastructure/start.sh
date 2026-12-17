#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
umask 077
if [ ! -f infra.env ]; then
  for key in CN_OWNER_PASSWORD CN_DB_PASSWORD CN_TOOLS_KEY CN_ADMIN_PASSWORD; do
    printf '%s=%s\n' "$key" "$(openssl rand -hex 32)"
  done > infra.env
fi
compose() { docker compose --env-file infra.env -f infrastructure/compose.yaml "$@"; }
if [ "${1:-}" = "--no-build" ]; then
  compose up -d --wait --no-build
else
  compose up -d --wait --build
fi
if [ "$(compose exec -T db psql -U postgres -d callnine -Atc 'select count(*) from clinics')" = 0 ]; then
  {
    printf '\\set password %s\n' "$(sed -n 's/^CN_ADMIN_PASSWORD=//p' infra.env)"
    cat database/demo.sql
  } | compose exec -T db psql -X -v ON_ERROR_STOP=1 -U postgres -d callnine
fi
echo "http://127.0.0.1:${CN_PORT:-8088}  admin@example.test  (CN_ADMIN_PASSWORD in infra.env)"
