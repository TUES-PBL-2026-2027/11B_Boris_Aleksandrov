#!/bin/sh
# Fills the database with demo patients, bookings, calls and tasks (database/demo.sql).
#   ./scripts/demo-data.sh        the Docker Compose stack
#   ./scripts/demo-data.sh k8s    the Kubernetes cluster
set -eu
cd "$(dirname "$0")/.."
load='psql -v ON_ERROR_STOP=1 -q -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
if [ "${1:-}" = k8s ]; then
    kubectl --context kind-callnine -n callnine exec -i db-0 -- sh -c "$load" < database/demo.sql
else
    docker compose --env-file .env.school exec -T db sh -c "$load" < database/demo.sql
fi
echo "Demo data loaded."
