#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
project="callnine-school-test-$(openssl rand -hex 5)"
export SCHOOL_PORT=0 STAFF_USER=staff STAFF_PASSWORD=fixture-user SCHOOL_DB_PASSWORD=fixture-db
export TOOLS_SHARED_SECRET=fixture-voice ELEVENLABS_AGENT_ID=fixture-agent ELEVENLABS_WEBHOOK_SECRET=fixture-sign CLINIC_ID=1
compose() { docker compose --env-file /dev/null -p "$project" "$@"; }
# Only this run's throwaway containers and volume are removed.
trap 'compose down -v >/dev/null' EXIT
compose up --build -d --wait
compose exec -T web node --input-type=module < tests/flows.mjs
# Optional: needs `npm ci --prefix tests` and a Playwright Chromium (CI installs both).
if [ -n "${E2E_BROWSER:-}" ]; then
  BASE_URL="http://$(compose port gateway 80)" node tests/browser.mjs
fi
compose up -d --force-recreate --wait db api gateway
compose exec -T db psql -v ON_ERROR_STOP=1 -U callnine -d callnine_school -c \
  "DO \$\$ BEGIN IF (SELECT count(*) FROM calls) <> 1 THEN RAISE EXCEPTION 'Missing call after restart'; END IF; END \$\$;"
