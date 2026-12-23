#!/bin/sh
# Builds a toy copy of the whole system, tries everything in it and throws it away.
set -eu
cd "$(dirname "$0")/.."
project="callnine-school-test-$(openssl rand -hex 5)"
export SCHOOL_PORT=0 STAFF_USER=staff@callnine.local STAFF_PASSWORD=fixture-user SCHOOL_DB_PASSWORD=fixture-db
export TOOLS_SHARED_SECRET=fixture-voice ELEVENLABS_AGENT_ID=fixture-agent ELEVENLABS_WEBHOOK_SECRET=fixture-sign CLINIC_ID=1
compose() { docker compose --env-file /dev/null -p "$project" "$@"; }
# Only this run's throwaway containers and volume are removed.
trap 'compose down -v >/dev/null' EXIT
compose up --build -d --wait
# 1. The server: does every address answer as it should?
compose exec -T web node --input-type=module < tests/flows.mjs
# Optional: needs `npm ci --prefix tests` and a Playwright Chromium (CI installs both).
if [ -n "${E2E_BROWSER:-}" ]; then
  BASE_URL="http://$(compose port gateway 80)" node tests/browser.mjs
fi
# 2. Throw the boxes away and make new ones. The data must still be there.
compose up -d --force-recreate --wait db api gateway
compose exec -T db psql -v ON_ERROR_STOP=1 -U callnine -d callnine_school -c \
  "DO \$\$ BEGIN IF (SELECT count(*) FROM calls) <> 1 THEN RAISE EXCEPTION 'Missing call after restart'; END IF;
   IF (SELECT count(*) FROM appointments WHERE status = 'rescheduled') < 2 THEN RAISE EXCEPTION 'Move left no history'; END IF; END \$\$;"
# 3. Row-level security: each clinic sees only its own rows. The app role sees nothing until it says which clinic it works for.
[ "$(compose exec -T db psql -tA -U callnine_app -d callnine_school -c 'SELECT count(*) FROM appointments')" = 0 ]
[ "$(compose exec -T db psql -tA -U callnine_app -d callnine_school -c "SET app.clinic_id = '1'; SELECT count(*) FROM appointments" | tail -1)" -gt 0 ]
