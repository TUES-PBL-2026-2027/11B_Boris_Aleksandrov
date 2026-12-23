#!/bin/sh
# Turns CallNine on and off on this laptop. Bookings are kept when it is off.
#   double-click, or scripts/callnine.command    switch to the other state
#   scripts/callnine.command on|off|status
set -eu
cd "$(dirname "$0")/.."
site=http://localhost:${SCHOOL_PORT:-8080}
running() { curl -fsS -m 5 -o /dev/null "$site/health" 2>/dev/null; }

action=${1:-}
[ -n "$action" ] || { if running; then action=off; else action=on; fi; }

case $action in
status) if running; then echo "ON: $site"; else echo "OFF"; fi ;;
off)
    if docker info > /dev/null 2>&1; then docker compose --env-file .env.school stop; fi
    echo "OFF. Your bookings are kept." ;;
on)
    if ! docker info > /dev/null 2>&1; then
        echo "Starting Docker..."
        open -a Docker
        for _ in $(seq 60); do docker info > /dev/null 2>&1 && break; sleep 2; done
    fi
    if [ -f .env.school ]; then docker compose --env-file .env.school up -d --wait
    else ./infrastructure/start.sh; fi # the first run builds the app and creates the passwords
    echo "ON: $site"
    open "$site/staff" ;;
*) echo "Use: scripts/callnine.command [on|off|status]" >&2; exit 1 ;;
esac
