#!/bin/sh
# Turns the public site (app.callnine.eu) on and off. The site is on Vercel; its API and database run on this laptop.
#   double-click, or scripts/live.command    switch to the other state
#   scripts/live.command on|off|status
# Needs: Docker Desktop, cloudflared, and the Vercel CLI signed in to the account that owns the project.
set -eu
cd "$(dirname "$0")/.."
site=https://app.callnine.eu
project=callnine
state=.live # ignored by git
mkdir -p "$state"

running() { # our own tunnel only, never the voice one
    [ -f "$state/tunnel.pid" ] && ps -p "$(cat "$state/tunnel.pid")" -o command= 2>/dev/null | grep -q cloudflared
}
stop() {
    if running; then kill "$(cat "$state/tunnel.pid")"; fi
    rm -f "$state/tunnel.pid"
}
answers() { curl -fsS -m 10 -o /dev/null "$1" 2>/dev/null; }

action=${1:-}
[ -n "$action" ] || { if running; then action=off; else action=on; fi; }

case $action in
status)
    if running && answers "$site/api/public/catalog"; then echo "ON: $site"
    elif running; then echo "NOT WORKING: the tunnel runs, but $site cannot reach it. Run: scripts/live.command on"
    else echo "OFF"; fi
    exit 0 ;;
off)
    stop
    echo "OFF. $site can no longer reach this laptop. http://localhost:8080 and the phone line are unchanged."
    exit 0 ;;
on) ;;
*) echo "Use: scripts/live.command [on|off|status]" >&2; exit 1 ;;
esac

if ! docker info > /dev/null 2>&1; then
    echo "Starting Docker..."
    open -a Docker
    for _ in $(seq 60); do docker info > /dev/null 2>&1 && break; sleep 2; done
fi
[ -f .env.school ] || { echo "Run ./infrastructure/start.sh once first." >&2; exit 1; }
docker compose --env-file .env.school up -d --wait > "$state/docker.log" 2>&1 ||
    { echo "The app did not start; see $state/docker.log" >&2; exit 1; }

stop
trap 'stop; echo "Failed, so the site stays off." >&2' EXIT
nohup cloudflared tunnel --no-autoupdate --url "http://localhost:${SCHOOL_PORT:-8080}" > "$state/tunnel.log" 2>&1 &
echo $! > "$state/tunnel.pid"
# Keep the Mac awake for as long as the tunnel runs (closing the lid still puts it to sleep).
nohup caffeinate -i -w "$(cat "$state/tunnel.pid")" > /dev/null 2>&1 &
url=""
for _ in $(seq 60); do
    url=$(grep -o 'https://[a-z0-9-]*\.trycloudflare\.com' "$state/tunnel.log" | head -1 || true)
    [ -n "$url" ] && answers "$url/health" && break
    url=""
    sleep 2
done
[ -n "$url" ] || { echo "The tunnel did not answer; see $state/tunnel.log" >&2; exit 1; }

# The tunnel address is new on every start, so Vercel has to rebuild with it (about a minute).
echo "Telling Vercel the new address..."
[ -f "$state/.vercel/project.json" ] || vercel link --cwd "$state" --project "$project" --yes > "$state/vercel.log" 2>&1
printf %s "$url" | vercel env add API_URL production --force --cwd "$state" >> "$state/vercel.log" 2>&1
vercel redeploy "$site" --target production --cwd "$state" >> "$state/vercel.log" 2>&1 ||
    { echo "Vercel did not deploy; see $state/vercel.log" >&2; exit 1; }
for _ in $(seq 30); do
    if answers "$site/api/public/catalog"; then
        trap - EXIT
        echo "ON: $site"
        echo "Keep the laptop open and online. Turn off: scripts/live.command off"
        exit 0
    fi
    sleep 2
done
echo "$site does not reach this laptop yet; see $state/vercel.log" >&2
exit 1
