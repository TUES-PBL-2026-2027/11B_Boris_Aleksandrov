# CallNine handoff for Claude

Updated 14 December 2026 · School project · TUES, grade 11

## Start here

**Do not push to GitHub until Boris explicitly approves.** No commit, push, deployment or GitHub Actions run was made during this work. The user chose downloadable Docker images and no public deployment. Keep the work local.

Open the existing working directory `~/Documents/GitHub/11B_Boris_Aleksandrov`. The branch is `main`, based on `f7f836b` (Phase 2 database design). At handoff, the README is modified and **almost all implementation files are untracked**. Nothing is staged. A fresh clone, a branch checkout elsewhere or a patch made with just `git diff` will miss the implementation. Preserve the working tree. Avoid `git clean`, resets and volume deletion.

Run from the repository root.

```sh
git status --short --untracked-files=all
git diff --stat
docker compose --env-file infra.env -f infrastructure/compose.yaml ps
```

All four services were healthy at handoff. Visit [the public page](http://127.0.0.1:8088/) and [the staff dashboard](http://127.0.0.1:8088/staff). If the stack is stopped or source has changed, run `./infrastructure/start.sh`.

Boris needs to explain the code in school. Keep the UI and project documentation in Bulgarian, use clear names and straightforward control flow, and avoid unnecessary dependencies. The final sections of [README.md](README.md) describe the working implementation and include a presentation guide. Earlier sections still describe the original plan. [PRODUCT.md](PRODUCT.md) records the audience and design goals.

## What changed and why

1. The school repository originally had the Bulgarian project plan, brand assets and PostgreSQL design. Boris asked to bring over his separate CallNine prototype and use Java for the school backend.
2. Copied the tracked source from the sibling `../callnine` repository into the local, ignored `prototype/` reference folder. The sibling was at `36f0813` when checked. Copied its root `.env` separately and verified the files match. The active application uses Spring Boot, PostgreSQL and Next.js. The Python/FastAPI and Supabase prototype remains available for reference. It has additional functionality that was never ported.
3. Adapted the existing Next.js calendar and brand assets, added the Bulgarian staff screens and connected them to the new Java API. Added Docker Compose, database migrations, test fixtures and GitHub Actions.
4. Replaced the login-only home page with a public product page. Boris selected “Explore how CallNine works” as the primary visitor goal. Staff login moved to `/staff`.
5. Reviewed [Multica](https://multica.ai), [Framer](https://www.framer.com) and [the official CallNine website](https://callnine.eu). Boris owns CallNine and explicitly authorized reuse of the website and test recording. His latest direction prioritizes the long official CallNine layout, motion and footer. The current page is a Bulgarian adaptation with working local features. Earlier short landing-page iterations were superseded.
6. Added the actual test recording, synchronized transcript, interactive calendar, explanation of the booking process, comparison with alternatives, FAQ, demo request form and animated footer. Added server-side validation and a staff task for each demo request.

## Credentials and data

| Item | Purpose |
| --- | --- |
| `.env` | Original prototype credentials. Ignored by Git and excluded from Docker builds. The school app does not use this file. Do not source it, print it, or connect to its remote databases or paid services for tests. |
| `infra.env` | Local school credentials, generated once by the startup script. Keep this file with the existing database volume. Replacing it breaks authentication against an initialized database. |
| Staff login | `admin@example.test` with the local `CN_ADMIN_PASSWORD` from `infra.env`. The seed runs only if there are no clinics. |
| Voice tools | Use the server-side `CN_TOOLS_KEY` as a bearer token. Never expose it in browser code or in the agent prompt. |
| `prototype/` | Local reference copy, excluded from Git. It may contain private project material. |
| `frontend/public/audio/test-call.mp3` | Explicitly approved public test call from the sibling project. Git and Docker have an exception for this file only. Keep real patient recordings and transcripts private. |

Use fictional data. Keep secrets out of logs, documents and screenshots. Before any future commit review `git status --short --untracked-files=all` and `git check-ignore .env infra.env prototype/`. Avoid printing expanded Compose configuration with secrets. The user has not authorized enabling paid APIs.

## Running and developing

Docker Compose v2 and OpenSSL are sufficient for normal startup. The four services are defined in [infrastructure/compose.yaml](infrastructure/compose.yaml). The project name is `callnine-school`. Nginx listens on loopback at port 8088 by default. It routes `/api/` and `/tools/` to Spring Boot and everything else to Next.js. PostgreSQL has a persistent volume and no published port.

```sh
./infrastructure/start.sh
docker compose --env-file infra.env -f infrastructure/compose.yaml ps
docker compose --env-file infra.env -f infrastructure/compose.yaml logs --tail 30 backend
docker compose --env-file infra.env -f infrastructure/compose.yaml restart backend
```

To stop the school stack while retaining data, run `docker compose --env-file infra.env -f infrastructure/compose.yaml down`. Do not add `--volumes` to that command. If the mounted Nginx configuration changes, run `docker compose --env-file infra.env -f infrastructure/compose.yaml exec -T nginx nginx -s reload` after rebuilding.

For frontend hot reload, keep Docker running and use Node 24 in `frontend/`. Run `npm ci` if dependencies are missing, then `npm run dev`. First check whether the existing dev server is already on port 3000. [frontend/next.config.ts](frontend/next.config.ts) proxies development API calls to port 8088. The Docker URL serves the most recent container build.

## Backend and database map

Java 21, Spring Boot 3.5.16, Maven, Spring JDBC, JUnit, Flyway and PostgreSQL 17. Java source lives under [backend/src/main/java/bg/callnine](backend/src/main/java/bg/callnine).

| File | Responsibility |
| --- | --- |
| `CallNine.java` | Spring Boot entry point. |
| `Access.java` | Checks staff HTTP Basic credentials using PostgreSQL bcrypt or checks the voice bearer key. Sets the configured clinic ID for the transaction. |
| `AppointmentController.java` | Transaction boundaries, shared staff and voice booking routes, calendar feed, confirmations, call summaries, callbacks and internal health check. |
| `AvailabilityService.java` | Reads doctor shifts, service duration, breaks and existing visits. Tests start times every 15 minutes in Europe/Sofia. Returns the earliest three matching slots. |
| `AppointmentService.java` | Validates booking changes, rechecks availability, preserves the patient on moves and cancels visits. |
| `AppointmentRepository.java` | SQL for patient lookup and creation, locking the active visit, retiring old visits and inserting new ones. |
| `ClinicController.java` | Staff dashboard, role-based management operations and the public demo request endpoint. |

The browser and voice agent use snake_case JSON. See [docs/system_prompt.bg.md](docs/system_prompt.bg.md) for the Bulgarian ElevenLabs instructions and exact tool fields. The school schema uses integer identifiers. Do not reuse the original prototype’s UUID-based tool definitions unchanged.

- Both `/api` and `/tools` expose POST operations for `find_slots`, `book`, `reschedule` and `cancel`.
- Staff also use GET `/api/calendar`, GET `/api/clinic`, POST `/api/confirm/{id}` and POST `/api/manage/{kind}`.
- Voice-only POST routes are `/tools/context`, `/tools/find_booking` and `/tools/call`. A callback request creates a task. Live telephony has not been configured or verified in this school stack.
- Public POST `/api/demo` validates name, clinic and email, then creates an administrative task in the configured clinic. Nginx rate-limits this route. The submitted clinic name is plain contact information. Staff see it under “Обаждания” and can mark it complete. The form does not email anyone or reserve a meeting time.

[database/README.md](database/README.md), [database/ERD.md](database/ERD.md) and [database/schema.sql](database/schema.sql) document the original design. The running database is built from [database/migrations](database/migrations). V1 captures the original schema. V2 adds pgcrypto, appointment creation time and AI attribution, and application grants. Add a new numbered migration for future schema changes. Do not run `schema.sql` over a Flyway-managed database. [infrastructure/init.sh](infrastructure/init.sh) creates the restricted application role. [database/demo.sql](database/demo.sql) creates fictional staff, a doctor, service, hours, breaks and FAQ data.

One deployment serves one configured clinic. Row-level security uses the transaction-local `app.clinic_id`. Pending and confirmed visits both block time. The PostgreSQL exclusion constraint `appointments_no_overlap` handles competing writes. A reschedule retires the original visit and inserts a linked replacement in one transaction. If insertion fails, the original survives. Adjacent visits may touch at their boundaries.

## Frontend and design map

The product uses Next.js, React and TypeScript. Existing brand assets are in [brand](brand). The latest public page uses the official site’s locally hosted Source Serif 4 and Commissioner fonts with their licenses. The staff app retains Plus Jakarta Sans and the original brand tokens.

| Path | What to look for |
| --- | --- |
| `frontend/app/page.tsx` | Navigation, product explanation, operating modes, comparison, FAQ, contact section and footer. |
| `frontend/app/Example.tsx` | Hero, native audio player, timed subtitles, clickable transcript and interactive November 2026 sample calendar. The calendar uses fictional data independent of the staff database. |
| `frontend/app/transcript.json` | Speaker, timestamp and Bulgarian text for the 1 minute 42 second test call. The original repo contained an MP3. No MP4 was found. |
| `frontend/app/landing.css` | Official-style typography, voice orb, dotted wave, scroll effects, responsive layouts and reduced-motion behavior. |
| `frontend/app/DemoForm.tsx` | Submission, validation feedback, throttling and success state. |
| `frontend/app/RingWord.tsx` | Canvas wordmark. Click or use the keyboard to send a ripple and increment the counter. The official baseline of 321,423 is illustrative. Additional clicks persist only in that browser under `callnine-rings`. |
| `frontend/app/staff/page.tsx` | Login, appointments, confirmation, calls, tasks, patients and admin settings. |
| `frontend/app/demo/` | Calendar, day grid, week list, date helpers and styles. The staff calendar refreshes every five seconds and covers today plus 14 days. |
| `locales/bg.json` | Bulgarian dashboard strings. Public-page copy also lives directly in React components. |

The official site had a placeholder email action. The local form instead saves a task for human follow-up. The public contact number **0885 266 842** and Viber link came from the sibling project. The comparison explains concrete differences from voicemail and online forms. Avoid invented superiority claims, usage statistics or testimonials.

## Validation and release

The following checks passed locally during the implementation. At handoff only repository state, file presence, the environment copy and container health were rechecked.

- Docker build and startup, Flyway migration on a fresh PostgreSQL instance, JUnit interval checks, frontend ESLint, TypeScript and production build.
- API smoke tests covering authorization, concurrent booking (one success and one HTTP 409), pending approval, mismatched patient phone rejection, atomic rescheduling, cancellation, callback completion, invalid breaks, invalid demo email and staff demo follow-up.
- Chromium checks of staff login, booking, cancellation, calendar, settings and logout. Public-page checks at 1440, 960, 390 and 320 pixels included audio playback, transcript jumping, calendar selection, keyboard and pointer interaction with the footer, counter persistence and reduced motion. A browser test submitted a fictional request and completed it in the staff dashboard on the isolated stack.
- Impeccable 4.12.1 was already installed locally. Its launcher permission was fixed. The final rendered landing-page scan reported no findings. This was an automated design check, not a full accessibility audit.
- GitHub Actions workflow linting with actionlint, local image packaging and a clean-volume startup using the downloaded-image procedure. Actual hosted Actions and Linux AMD64 release delivery remain unverified.

Useful checks from the repository root, with Java 21 and Maven or Node 24 installed locally as needed.

```sh
(cd backend && mvn test)
(cd frontend && npm run lint && npm run typecheck && npm run build)
git diff --check
```

The Docker build also runs Maven tests, ESLint and Next.js compilation. The original Mac lacked Maven on PATH, so Docker is the simplest reproducible option.

**The smoke test writes records and changes the confirmation mode.** It expects a fresh database and port 18089. Changing the port alone would reuse the school database. Use a unique Compose project and a free port 18089. The following commands create a separate stack, use the local school credentials and remove only the disposable project after success. Run them together in a subshell from the repository root, with the normal `infra.env` already present.

```sh
(
  set -e
  export COMPOSE_PROJECT_NAME="callnine-check-$(date +%s)"
  export CN_PORT=18089
  ./infrastructure/start.sh
  node --env-file=infra.env backend/smoke.mjs
  docker compose --env-file infra.env -f infrastructure/compose.yaml -p "$COMPOSE_PROJECT_NAME" down --volumes
)
```

The test sources in the working tree are [backend/smoke.mjs](backend/smoke.mjs) and [AvailabilityTest.java](backend/src/test/java/bg/callnine/AvailabilityTest.java). The browser checks were temporary local scripts. There is no maintained Playwright suite in this repo.

[.github/workflows/callnine.yml](.github/workflows/callnine.yml) runs on pull requests, pushes to main and manual dispatch. The runner builds and starts the stack, checks the public and staff routes and runs the API smoke test. Only a manual dispatch from main packages the four images and startup files into the `callnine-linux-amd64` Actions artifact for 14 days. No registry or server deployment is configured. The README explains extraction, `docker load` and `./infrastructure/start.sh --no-build`.

## Remaining boundaries and next steps

- The latest requested application changes were complete locally. Ask Boris what he wants next if no new task is given. Do not assume push approval.
- The demo is intended for local school use. Keep it on loopback. Before any real clinic deployment, review HTTPS, stronger caller verification, staff authentication, privacy, retention and access to demo contact data. A name and phone match alone is insufficient for real patient identity verification.
- ElevenLabs instructions and server endpoints exist. Live call routing, a public HTTPS endpoint, SMS/Viber notifications and a production VM were not delivered. The Viber link opens a conversation manually. The recorded test call demonstrates the original prototype.
- The public claims about round-the-clock service describe the intended product. They are not uptime measurements. Any automatic email or scheduling of demos would require separate integration.
- If asked to prepare a release, review the entire untracked file list, confirm only the approved demo media is included, rerun relevant tests, and keep the original prototype and both environment files private. Wait for explicit approval before pushing.
