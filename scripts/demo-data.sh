#!/bin/sh
# Fills the running school stack with demo patients, bookings, calls and tasks (database/demo.sql).
set -e
cd "$(dirname "$0")/.."
docker compose --env-file .env.school exec -T db \
  sh -c 'psql -v ON_ERROR_STOP=1 -q -U "$POSTGRES_USER" -d "$POSTGRES_DB"' < database/demo.sql
echo "Demo data loaded."
