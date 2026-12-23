#!/bin/sh
# Introduces the phone assistant "CallNine" (it lives in ElevenLabs) to this Java app, or gives it back.
# Like hiring an operator: give them the phone book, the instructions and a badge for the door.
#   scripts/voice.sh on  ~/Documents/GitHub/callnine/.env   public link + Bulgarian agent on the Java API
#   scripts/voice.sh off ~/Documents/GitHub/callnine/.env   restore the agent saved in .voice-backup/
#   scripts/voice.sh test ~/Documents/GitHub/callnine/.env  simulated Bulgarian call that really books
# Needs: scripts/callnine.command on (the app and its public link), jq, curl, openssl.
set -eu
cd "$(dirname "$0")/.."
action=${1:?on or off}
envfile=${2:?path to the Callnine .env}
# Read only the two values we need; the rest of that file never enters this shell.
key=$(set +eu; . "$envfile" > /dev/null 2>&1; printf %s "$ELEVENLABS_API_KEY")
agent=$(set +eu; . "$envfile" > /dev/null 2>&1; printf %s "$ELEVENLABS_AGENT_ID")
[ -n "$key" ] && [ -n "$agent" ] || { echo "ELEVENLABS_API_KEY or ELEVENLABS_AGENT_ID missing in $envfile" >&2; exit 1; }
API=https://api.elevenlabs.io/v1
backup=.voice-backup
mkdir -p "$backup"

call() { # call METHOD PATH [JSON]
    curl -sS --fail-with-body -X "$1" "$API/$2" -H "xi-api-key: $key" -H "content-type: application/json" ${3:+-d "$3"}
}
setenv() { # setenv NAME VALUE: replace one line in .env.school
    (umask 077; grep -v "^$1=" .env.school > .env.school.new || true)
    echo "$1=$2" >> .env.school.new
    mv .env.school.new .env.school
}
stop_tunnel() { # the Cloudflare tunnel an older version of this script left running
    [ -f "$backup/tunnel.pid" ] && kill "$(cat "$backup/tunnel.pid")" 2>/dev/null || true
    rm -f "$backup/tunnel.pid"
}
cleanup() { # delete what a previous "on" created: webhook, tools, then the secret the tools hold on to
    [ -f "$1" ] || return 0
    sort -r "$1" | while read -r path; do call DELETE "$path" > /dev/null || true; done
    rm -f "$1"
}

# The first run saves the live agent, so "off" can always put it back.
[ -f "$backup/live-agent.json" ] || call GET "convai/agents/$agent" > "$backup/live-agent.json"

if [ "$action" = off ]; then
    call PATCH "convai/agents/$agent" "$(jq '{
        conversation_config: {agent: {
            first_message: .conversation_config.agent.first_message,
            language: .conversation_config.agent.language,
            prompt: {prompt: .conversation_config.agent.prompt.prompt,
                     tool_ids: .conversation_config.agent.prompt.tool_ids}}},
        platform_settings: {
            overrides: {enable_conversation_initiation_client_data_from_webhook:
                .platform_settings.overrides.enable_conversation_initiation_client_data_from_webhook},
            workspace_overrides: {webhooks: {post_call_webhook_id:
                .platform_settings.workspace_overrides.webhooks.post_call_webhook_id}}}
    }' "$backup/live-agent.json")" > /dev/null
    cleanup "$backup/created.txt"
    stop_tunnel
    echo "The CallNine agent is back on the live product."
    exit 0
fi

if [ "$action" = test ]; then
    # ElevenLabs plays a simulated patient against the real tools (no mocks), then judges the result.
    test_id=$(call POST convai/agent-testing/create "$(jq -n '{
        type: "simulation", name: "callnine-school-booking", simulation_max_turns: 16,
        simulation_scenario: "Ти си пациент Иван Петров и звъниш в денталната клиника. Говориш на български. Искаш профилактичен преглед следващия понеделник сутринта при който и да е лекар. Приеми първия предложен час. Телефонът ти е номерът, от който звъниш. Когато чуеш кода, благодари и се сбогувай.",
        success_conditions: ["Агентът записа час успешно с инструмента book и каза десетцифрения код."],
        dynamic_variables: {system__caller_id: "+359888765432"},
        tool_mock_config: {mocking_strategy: "none"}}')" | jq -r .id)
    run=$(call POST "convai/agents/$agent/run-tests" "{\"tests\":[{\"test_id\":\"$test_id\"}]}" | jq -r .id)
    for _ in $(seq 60); do
        call GET "convai/test-invocations/$run" > "$backup/test-run.json"
        status=$(jq -r '.test_runs[0].status' "$backup/test-run.json")
        [ "$status" = pending ] || [ "$status" = running ] || break
        sleep 5
    done
    call DELETE "convai/agent-testing/$test_id" > /dev/null || true
    echo "Test: $status"
    jq -r '.test_runs[0].condition_result.rationale.messages[]?' "$backup/test-run.json"
    [ "$status" = passed ]
    exit
fi

# 1. The door: the permanent public address of this laptop (scripts/callnine.command opens it).
stop_tunnel
url=https://$(tailscale --socket="$HOME/.local/state/callnine/ts.sock" status --json | jq -r '.Self.DNSName | rtrimstr(".")')
curl -fsS -m 10 -o /dev/null "$url/health" ||
    { echo "The public link does not answer. Run scripts/callnine.command on first." >&2; exit 1; }

# 2. The badge: a secret word the assistant shows with every question. ElevenLabs keeps it hidden.
grep -q '^TOOLS_SHARED_SECRET=.' .env.school || setenv TOOLS_SHARED_SECRET "$(openssl rand -hex 24)"
tools_secret=$(sed -n 's/^TOOLS_SHARED_SECRET=//p' .env.school)
old="$backup/created.old"
[ -f "$backup/created.txt" ] && mv "$backup/created.txt" "$old"
secret=$(call POST convai/secrets "$(jq -n --arg v "Bearer $tools_secret" \
    '{type: "new", name: "callnine-school-tools", value: $v}')")
secret_id=$(echo "$secret" | jq -r .secret_id)
echo "convai/secrets/$secret_id" >> "$backup/created.txt"

# 3. The buttons the assistant may press: free times, book, move... One for each entry in voice/tools.json.
ids=""
for i in $(seq 0 $(($(jq length voice/tools.json) - 1))); do
    tool=$(jq --argjson i "$i" --arg url "$url" --arg sid "$secret_id" '.[$i]
        | .api_schema.url |= sub("__URL__"; $url)
        | .api_schema.request_headers = {Authorization: {secret_id: $sid}}
        | {tool_config: .}' voice/tools.json)
    created=$(call POST convai/tools "$tool")
    id=$(echo "$created" | jq -r .id)
    echo "convai/tools/$id" >> "$backup/created.txt"
    ids="$ids $id"
done

# 4. The call history: after each call ElevenLabs sends a letter with a seal (HMAC), so we know it is real.
# The API key needs the webhooks_write permission; without it the old webhook stays.
hook_id=$(jq -r .platform_settings.workspace_overrides.webhooks.post_call_webhook_id "$backup/live-agent.json")
if hook=$(call POST workspace/webhooks "$(jq -n --arg u "$url/api/voice/post-call" \
    '{settings: {auth_type: "hmac", name: "callnine-school-post-call", webhook_url: $u}}')"); then
    hook_id=$(echo "$hook" | jq -r .webhook_id)
    echo "workspace/webhooks/$hook_id" >> "$backup/created.txt"
    setenv ELEVENLABS_WEBHOOK_SECRET "$(echo "$hook" | jq -r .webhook_secret)"
else
    echo "WARNING: no call history. Give the ElevenLabs API key the webhooks_write permission and run again." >&2
fi
setenv ELEVENLABS_AGENT_ID "$agent"

# 5. Give the assistant its buttons, its instructions in Bulgarian and the address for the letters.
# The greeting names the clinic from the database, so callers know where they called.
clinic=$(docker compose --env-file .env.school exec -T db psql -U callnine -d callnine_school -Atc \
    "select name from clinics order by clinic_id limit 1")
call PATCH "convai/agents/$agent" "$(jq -n --rawfile prompt voice/prompt.bg.md --arg ids "$ids" --arg hook "$hook_id" --arg clinic "$clinic" '{
    conversation_config: {agent: {
        first_message: ("Здравейте! Това е гласовият асистент на клиника " + $clinic + ". С какво мога да помогна?"),
        language: "bg",
        prompt: {prompt: $prompt, tool_ids: ($ids | split(" ") | map(select(. != "")))}}},
    platform_settings: {
        overrides: {enable_conversation_initiation_client_data_from_webhook: false},
        workspace_overrides: {webhooks: {post_call_webhook_id: $hook}}}
}')" > /dev/null
cleanup "$old"

# 6. Restart the API so it reads the new secrets.
docker compose --env-file .env.school up -d --wait api > /dev/null
echo "Calling is on. Public link: $url"
call GET convai/phone-numbers | jq -r --arg a "$agent" '
    [.[] | select(.assigned_agent.agent_id == $a) | .phone_number]
    | if length > 0 then "Call from your phone: " + join(", ")
      else "No phone number is assigned to this agent in ElevenLabs." end' || true
call GET "convai/agents/$agent" | jq -r '.conversation_config.agent.prompt.tools[]
    | "  tool \(.name) -> \(.api_schema.url // "built in")"'
