#!/bin/sh
# The light switch of CallNine. The app and its database run on this laptop; Tailscale Funnel (free) lets
# https://app.callnine.eu reach them while it is on. Bookings are kept when it is off.
#   double-click, or scripts/callnine.command    switch to the other state
#   scripts/callnine.command on|off|status
set -eu
cd "$(dirname "$0")/.."
PATH=/opt/homebrew/bin:/usr/local/bin:$PATH # a double-click may start without Homebrew
local=http://localhost:${SCHOOL_PORT:-8080}
site=https://app.callnine.eu
state=$HOME/.local/state/callnine # holds this laptop's key for Tailscale, so it stays outside the repo
answers() { curl -fsS -m 10 -o /dev/null "$1" 2>/dev/null; }
ts() { tailscale --socket="$state/ts.sock" "$@"; }
linked() { ts status > /dev/null 2>&1; }
daemon() { pgrep -f "tailscaled .*--socket=$state/ts.sock"; }

action=${1:-}
[ -n "$action" ] || { if answers "$local/health"; then action=off; else action=on; fi; }

case $action in
status)
    if answers "$local/health"; then echo "Laptop: ON, $local"; else echo "Laptop: OFF"; fi
    if answers "$site/api/public/catalog"; then echo "Public site: ON, $site"; else echo "Public site: OFF"; fi ;;
off)
    pids=$(daemon || true)
    [ -z "$pids" ] || kill $pids # the public link closes first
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
    echo "Laptop: ON, $local"

    command -v tailscaled > /dev/null || { echo "Public site stays off. Run: brew install tailscale" >&2; exit 1; }
    mkdir -p "$state"; chmod 700 "$state"
    if ! daemon > /dev/null; then
        # Opens the tunnel. This mode needs no admin password and leaves the laptop's network alone.
        nohup tailscaled --tun=userspace-networking --statedir="$state" --socket="$state/ts.sock" \
            > "$state/tailscaled.log" 2>&1 &
        # Keep the Mac awake while the site is public (closing the lid still puts it to sleep).
        nohup caffeinate -i -w $! > /dev/null 2>&1 &
    fi
    for _ in $(seq 15); do linked && break; sleep 1; done
    linked || ts up --hostname=callnine # only the first time: prints a sign-in link and waits
    ts funnel --bg "$local" # the first time it prints a link to approve and waits
    for _ in $(seq 30); do
        if answers "$site/api/public/catalog"; then
            echo "Public site: ON, $site"
            echo "The first 5-10 minutes some requests may still fail: the internet's phone book (DNS) is catching up."
            open "$site/staff"
            exit 0
        fi
        sleep 2
    done
    echo "The app runs here, but $site cannot reach it yet. Check again: scripts/callnine.command status" >&2
    exit 1 ;;
*) echo "Use: scripts/callnine.command [on|off|status]" >&2; exit 1 ;;
esac
