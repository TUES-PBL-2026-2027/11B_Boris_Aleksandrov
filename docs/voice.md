# Гласов асистент (ElevenLabs)

**Просто казано:** агентът е телефонист, който работи в друга сграда. Той не може да пише в нашия тефтер. Има само шест бутона, например „покажи свободни часове“ и „запиши“. Всеки бутон пита Java, а Java решава.

Пациентът звъни на номера на CallNine. ElevenLabs вдига, а агентът „CallNine“ говори на български. Когато трябват данни, агентът извиква инструменти. Всеки инструмент е HTTPS заявка към Java API на учебната версия.

```mermaid
sequenceDiagram
    actor P as Пациент
    participant E as ElevenLabs агент
    participant T as Tailscale Funnel
    participant J as Java API
    participant D as PostgreSQL
    P->>E: Обаждане
    E->>T: GET /api/voice/catalog (Bearer секрет)
    T->>J: localhost:8080
    J->>D: SQL
    E->>T: GET /api/voice/slots
    E->>T: POST /api/voice/book
    J->>D: Транзакция и заключване
    J-->>E: reference + status
    E-->>P: Кодът цифра по цифра
    E->>T: След края: подписан post-call webhook
```

## Включване с една команда

Приложението трябва да е включено (`./scripts/callnine.command on`). Нужни са `tailscale` (`brew install tailscale`), `jq`, `curl` и `openssl`. Подайте пътя до `.env` на проекта Callnine. Скриптът чете от него само `ELEVENLABS_API_KEY` и `ELEVENLABS_AGENT_ID`.

```sh
./scripts/voice.sh on   ~/Documents/GitHub/callnine/.env   # агентът и номерът работят с Java API
./scripts/voice.sh test ~/Documents/GitHub/callnine/.env   # симулирано обаждане, което наистина записва час
./scripts/voice.sh off  ~/Documents/GitHub/callnine/.env   # агентът се връща към продукта Callnine
```

`on` прави следното:

1. Взема постоянния публичен HTTPS адрес на лаптопа от Tailscale Funnel (безплатен). `scripts/callnine.command` го отваря и затваря.
2. Записва секрета `Authorization: Bearer <TOOLS_SHARED_SECRET>` като ElevenLabs secret. Самият секрет е в `.env.school`.
3. Създава шест инструмента от [voice/tools.json](../voice/tools.json) с този адрес.
4. Създава подписан post-call webhook за историята на обажданията, ако API ключът има право `webhooks_write`.
5. Сменя промпта на агента с [voice/prompt.bg.md](../voice/prompt.bg.md), инструментите и webhook-а.
6. Рестартира `api`, за да прочете новите секрети.

При първото пускане оригиналният агент се запазва в `.voice-backup/live-agent.json`. Папката не влиза в git. `off` връща промпта, инструментите, първото изречение и webhook-а от този файл и изтрива създаденото от `on`.

Докато е включено, всички обаждания към номера на Callnine идват в учебната версия. Лаптопът трябва да е включен, а `scripts/callnine.command status` да показва `Public site: ON`.

## Инструменти

Това са бутоните на телефониста:

| Име | Заявка | Параметри |
| --- | --- | --- |
| catalog | GET /api/voice/catalog | Няма. Връща днешната дата, лекарите, услугите, връзките, работното време и въпросите. |
| slots | GET /api/voice/slots | `practitioner`, `service`, `day` (YYYY-MM-DD), по желание `after` (HH:mm). До три часа. |
| book | POST /api/voice/book | `practitioner`, `service`, `start` (от slots), `name`, `phone`. |
| move | POST /api/voice/move | `reference`, `phone`, `start`. |
| cancel | POST /api/voice/cancel | `reference`, `phone`. |
| callback | POST /api/voice/callback | `phone`, `note`. Създава задача за служител. |

Bearer секретът е пропускът на вратата. Без него Java API връща 401. Преместване и отмяна изискват кода и телефона от записа.

## Проверено

`scripts/voice.sh test` създава тест в ElevenLabs, в който изкуствен пациент звъни на агента. Инструментите не са симулирани, така че часът се записва в PostgreSQL. ElevenLabs оценява разговора. На 23.12.2026 тестът премина: агентът записа час със статус `confirmed`, прочете кода цифра по цифра и затвори с `end_call`.

## Ако нещо не работи

- `The public link does not answer`: пуснете `./scripts/callnine.command on` и опитайте отново.
- `WARNING: no call history`: дайте на ElevenLabs API ключа правото `webhooks_write` и пуснете `on` отново.
- Агентът казва, че няма връзка: публичната връзка е спряла. Пуснете `./scripts/callnine.command on`.
