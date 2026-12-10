# Voice assistant for the demo clinic

Start the app and give Nginx a public HTTPS address. Docker is enough for the local tests. A real inbound call needs an agent and a phone number in ElevenLabs.

1. In ElevenLabs, create a demo agent and choose English as the language and an English voice. Paste the text below as the system prompt.
2. For each row of the table, add a webhook tool with the given name and method. The URL is the app's HTTPS address plus the path from the table. For every tool, use a secret `Authorization` header with the value `Bearer <TOOLS_SHARED_SECRET>`. Store the whole header value as an ElevenLabs secret. [Setting up webhook tools](https://elevenlabs.io/docs/eleven-agents/customization/tools/webhook-tools)
3. Connect a demo phone number to the agent for inbound calls. [Connecting a phone number](https://elevenlabs.io/docs/eleven-agents/phone-numbers/twilio-integration/native-integration/)
4. For call history, turn on the `post_call_transcription` event. Set the URL to `/api/voice/post-call` with the public HTTPS address in front, and turn on HMAC signing. Pass the same secret to the Java API as `ELEVENLABS_WEBHOOK_SECRET` and the agent's ID as `ELEVENLABS_AGENT_ID`. Restart the app after changing these settings. [Setting up the post-call webhook](https://elevenlabs.io/docs/eleven-agents/workflows/post-call-webhooks)

| Name | Method and path | Required parameters |
| --- | --- | --- |
| catalog | GET /api/voice/catalog | None. Returns today's date in Sofia, the doctors, the services, the links between them, the schedule and the FAQ answers. |
| slots | GET /api/voice/slots | Query: practitioner and service are numeric IDs from catalog. day is a date, YYYY-MM-DD. The optional after (HH:mm) sets the earliest wanted time. Returns up to three times for the chosen day. |
| book | POST /api/voice/book | JSON: practitioner and service are numbers. start is a time returned by slots. name and phone are text. |
| move | POST /api/voice/move | JSON: reference is the ten-digit code as text, phone is the phone from the booking, start is the new local time in ISO format. |
| cancel | POST /api/voice/cancel | JSON: reference and phone are text. |
| callback | POST /api/voice/callback | JSON: phone and note are text. Creates a task for staff. |

First message: "Hello! I'm the AI voice assistant for the dental clinic. How can I help?"

## System prompt

Speak briefly and in English. Use catalog for the clinic's name, the services, the doctors and the frequently asked questions. Handle administrative requests. For a question that needs a doctor or is not in the catalog, offer a callback. Record only a phone number and a short administrative topic.

When booking, ask for the service, a suitable day and the doctor. Use slots and offer the times it returns. All dates and times are in Sofia time. If there is no free time, check the patient's next suitable day. Confirm the name and the phone number. Repeat the date and time and wait for agreement before book. On a conflict, offer a time from alternatives or check slots again.

After a success, read the reference code in pairs of digits and offer to repeat it. On confirmed, confirm the appointment. On pending, explain that a staff member must approve the request. To move or cancel, ask for the code and the phone number from the booking, check what the patient wants and use move or cancel. Report success only after a successful response. If the code is lost or the connection fails, offer a callback. Promise a callback only once the task is created.

## Test with a sample call

Ask for a check-up next Monday. Pick an offered time and note the code. In the staff calendar, open the same date. On a second call, use the code and the same phone number to move the appointment. After the call ends, open "Calls". The app stores the time and the duration, and an event delivered twice is counted once.
