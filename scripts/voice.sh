#!/bin/sh
# Connects the ElevenLabs agent "CallNine" (and its phone number) to this Java app, or gives it back.
#   scripts/voice.sh on  ~/Documents/GitHub/callnine/.env   public link + Bulgarian agent on the Java API
#   scripts/voice.sh off ~/Documents/GitHub/callnine/.env   restore the agent saved in .voice-backup/
#   scripts/voice.sh test ~/Documents/GitHub/callnine/.env  simulated Bulgarian call that really books
# Needs: the school stack running (infrastructure/start.sh), cloudflared, jq, curl, openssl.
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
stop_tunnel() { # only our own tunnel, never other cloudflared processes
    [ -f "$backup/tunnel.pid" ] && kill "$(cat "$backup/tunnel.pid")" 2>/dev/null || true
    rm -f "$backup/tunnel.pid"
}
cleanup() { # delete the tools, secret and webhook a previous "on" created
    [ -f "$1" ] || return 0
    while read -r path; do call DELETE "$path" > /dev/null || true; done < "$1"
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

# 1. A public HTTPS link to the local gateway (free Cloudflare quick tunnel, new address each start).
stop_tunnel
nohup cloudflared tunnel --no-autoupdate --url "http://localhost:${SCHOOL_PORT:-8080}" > "$backup/tunnel.log" 2>&1 &
echo $! > "$backup/tunnel.pid"
url=""
for _ in $(seq 60); do
    url=$(grep -o 'https://[a-z0-9-]*\.trycloudflare\.com' "$backup/tunnel.log" | head -1 || true)
    [ -n "$url" ] && curl -fsS -o /dev/null "$url/health" 2>/dev/null && break
    url=""
    sleep 2
done
[ -n "$url" ] || { echo "The public link did not answer; see $backup/tunnel.log" >&2; exit 1; }

# 2. The voice tools send "Authorization: Bearer <TOOLS_SHARED_SECRET>", stored as an ElevenLabs secret.
grep -q '^TOOLS_SHARED_SECRET=.' .env.school || setenv TOOLS_SHARED_SECRET "$(openssl rand -hex 24)"
tools_secret=$(sed -n 's/^TOOLS_SHARED_SECRET=//p' .env.school)
old="$backup/created.old"
[ -f "$backup/created.txt" ] && mv "$backup/created.txt" "$old"
secret=$(call POST convai/secrets "$(jq -n --arg v "Bearer $tools_secret" \
    '{type: "new", name: "callnine-school-tools", value: $v}')")
secret_id=$(echo "$secret" | jq -r .secret_id)
echo "convai/secrets/$secret_id" >> "$backup/created.txt"

# 3. One ElevenLabs tool per endpoint in voice/tools.json.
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

# 4. Call history: ElevenLabs signs each finished call (HMAC) and posts it to the Java API.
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

# 5. Point the agent at the new tools, the Bulgarian prompt and the webhook.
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
