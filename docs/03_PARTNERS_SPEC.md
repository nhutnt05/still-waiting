# 03 — Partners, writer and verifier spec

Rule: **before writing any partner SDK call, fetch that partner's doc page (links in `06_RESOURCES.md`) and quote the line you relied on in a code comment.** Never guess method names, env var names or versions. Every partner must be called from a real code path in `convex/`; an installed package is not enough.

## 1. LLM adapter (`convex/writer/llm.ts`)

- **Default and only required path:** the Anthropic SDK (`@anthropic-ai/sdk`) pointed at the user's relay, **api.llmsrelay.com**. This is intended; don't flag or replace it.
  - Construct it explicitly from typed env: `new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, baseURL: env.ANTHROPIC_BASE_URL })`, with `env` from `./_generated/server`. The base URL value is set by the human with `npx convex env set`. Never hard-code it and never print it.
  - Model from `env.LLM_MODEL`, default **`claude-opus-5-5`** (already proven to work on this relay in the user's other project). The same model is used for the fallback extraction.
- **The relay ignores structured-output formats** (`output_config.format` / json_schema). So:
  - Don't send a schema format.
  - The system prompt demands "reply with only one JSON object, no markdown".
  - Code takes the outermost `{…}` from the reply (`parseJsonObject`), validates it with zod, and retries once with a "return only JSON" nudge.
  - If the retry fails too, the job uses the facts-only fallback intro (§4), never a crash.
- Temperature 0.4 for the writer, 0 for extraction. Max tokens 800. Timeout 45 s.
- Not used: the Convex AI Gateway (paid plan only). Leave a one-line comment saying why.

## 2. Firecrawl (`convex/ingest/firecrawl.ts`, `"use node"`)

- Package **`firecrawl`** (the current SDK, `import { Firecrawl } from "firecrawl"`; the older `@mendable/firecrawl-js` name is legacy), env `FIRECRAWL_API_KEY`.
- One `scrape` call with `formats: ["markdown", { type: "json", schema }]`. Docs: "In v2, the schema is embedded directly inside the format object". The working code is in `scripts/spike-fetch.ts` (P1). Re-use the approach, rewritten as a clean module.
- JSON schema to request:
  ```json
  { "name": "string", "shelterName": "string", "photoUrl": "string",
    "ageText": "string", "sex": "string", "weightText": "string", "breed": "string",
    "goodWithKids": "string", "goodWithCats": "string", "goodWithDogs": "string",
    "houseTrained": "string", "energy": "string", "specialNeeds": "string",
    "availableSinceText": "string", "intakeDateText": "string",
    "staffNotes": "string (the full free-text description written by the shelter, verbatim)",
    "adoptionStatusText": "string" }
  ```
- `notesText` stored for the verifier is `staffNotes` when it's longer than 80 chars and is found (normalized) inside the page markdown. Otherwise it's the main-content markdown section. **The verifier only trusts text that is actually on the page**, never an extractor paraphrase.
- Timeout 30 s, one retry. Record `fetchedVia: "firecrawl"`.

### 2b. Shelterluv enrichment (`convex/ingest/shelterluv.ts`) — P1 finding, deterministic

Many US shelters host their adoption pages on Shelterluv (`new.shelterluv.com/embed/animal/<UNIQUE-ID>`). All 20 P1 fixtures are Shelterluv pages, from 9 shelters.
- Firecrawl reads the page (notes, facts, photo). Its rendered HTML contains `window.shelterId = <id>`, but **not** the intake date, because the page's JSON blob is consumed by JS before Firecrawl captures it.
- The date and status come from Shelterluv's public listing endpoint, the same one the shelter's own embed calls: `GET https://new.shelterluv.com/api/v3/available-animals/<shelterId>?embedded=1`. Find our animal by `uniqueId` (the last URL segment). Take:
  - `intake_date` (unix seconds) → `availableSince`
  - `attributes[]` (strings such as "No cats", "Single Dog Home", "Good with Kids", "House training may be needed") → structured facts for the verifier
  - presence in the list → still available
- An animal missing from the list later → the adopted check (S2) marks it adopted or gone.
- Plain `fetch`, no API key, no LLM. Cache with action-cache (24 h). If the endpoint fails, the dog has no counter ("Long stay (per shelter)"); never guess.
- Shelter name: the `<title>` of `https://new.shelterluv.com/matchme/adopt/<PREFIX>/Dog`, where PREFIX is the part of the unique id before `-A-`. Cache it in `shelters`.
- Attribute → fact mapping lives in `convex/lib/facts.ts` and is unit-tested (e.g. "No cats" → `goodWithCats: "no"`, "Lived with cats" → `"yes"`, "Single Dog Home" / "No dogs" → `goodWithDogs: "no"`, "Housetrained" → `houseTrained: "yes"`, "House training may be needed" → `"no"`, "Active/Playful" → `energy: "high"`, "HW+" → `specialNeeds: "heartworm positive"`).

## 3. Anchor Browser fallback (`convex/ingest/anchor.ts`, `"use node"`)

- Package `anchorbrowser`, env `ANCHORBROWSER_API_KEY`, host `api.anchorbrowser.io`.
- Used when Firecrawl errors, returns a 403 or bot wall, or yields no notes of at least 80 chars. In P1, Firecrawl read 28/28 Shelterluv pages, so this is the safety net for other sites.
- Use **Web Unlocker**: `client.setConfig({ auth: () => env.ANCHORBROWSER_API_KEY }); await Tools.fetchWebpage({ body: { url } })`. It returns rendered HTML, solves bot walls, needs no session to clean up, and only successful fetches are billed. Docs: https://docs.anchorbrowser.io/advanced/web-unlocker.md. Convert the HTML to text, then run the same extraction: one LLM call with the same schema, at temperature 0.
- Record `fetchedVia: "anchorbrowser"`. The pipeline UI shows "Trying a real browser…" when this path runs; that's a nice visible moment.

## 4. The verifier (`convex/lib/verify.ts`) — the heart of the project

Input: `sentences[] {text, evidence}`, `notesText`, `facts`. Output: per-sentence `{kept, reason?, rule?}`.

Rules, applied in order (first failure removes the sentence):

1. **`evidence_missing`**: `evidence` is empty or under 12 characters.
2. **`evidence_not_found`**: `normalize(evidence)` is not a substring of `normalize(notesText)`. Normalization: NFKC, lowercase, straight quotes, collapse whitespace, strip bullets, emoji and trailing punctuation.
3. **`contradicts_<fact>`**: the sentence mentions a risky topic and contradicts the facts, or the facts are `unknown` and the evidence doesn't explicitly cover it. Topics are keyword or regex families:
   - kids / children / toddlers → `goodWithKids`
   - cats / kitties → `goodWithCats`
   - other dogs / dog-friendly / doggy pals → `goodWithDogs`
   - house-trained / potty / crate → `houseTrained`
   - calm / couch potato / low-key ↔ energetic / zoomies / active → `energy`
   - healthy / no health issues / medical → `specialNeeds`
   - numbers for age or weight → must equal facts within rounding
4. **`overclaim`**: absolute words with no matching absolute in the evidence ("loves everyone", "perfect with", "never", "always", "100%").
5. **`third_party_claim`**: claims about the adopter's life ("you'll never be lonely", "will fix your…") are removed.
6. **`length`**: more than 32 words.

Final rules:
- If fewer than 2 sentences survive, publish a minimal fallback intro built **from facts only**, with a code template, no LLM: "Hi, I'm {name}. I'm a {age}-year-old {breed}. I've been waiting {days} days." Flag it `fallback: true`.
- `reason` is human text for the UI, e.g. `Removed — shelter notes say "best as the only pet".` Quote the contradicting snippet when one exists.
- Pure, synchronous, no I/O: easy to unit-test and easy for judges to read.

## 5. Writer prompt (`convex/writer/prompt.ts`)

System, summarized:
- You write as the dog, in first person, warm and a little funny, never sad-guilt-tripping.
- 4–6 sentences, each 8–28 words.
- Every sentence must be supported by a verbatim quote from STAFF NOTES, copied exactly into `evidence`.
- Do not mention kids, cats, other dogs, training, health, energy, age or weight unless the notes say it.
- No promises about the reader's life. No "perfect", "always", "never" unless quoted.
- Output JSON: `{"sentences":[{"text":"…","evidence":"…"}]}`.

The user message carries FACTS (JSON), STAFF NOTES (verbatim), and DAYS WAITING (number or "unknown").

The writer inserts sentences into `intros` one by one as they're parsed, so the UI shows them appearing. If streaming is awkward, insert them after the call with a 250 ms scheduler stagger.

## 6. Photon iMessage (`convex/photon/*.ts`, `convex/http.ts`)

- **Decision (P7, 2026-12-25):** use Photon Beta's Convex component `@photon-ai/convex` (0.3.1), not `spectrum-ts`. Stable spectrum-ts sends only from a long-lived SDK process ("There is no public HTTP send-message endpoint"), which Convex doesn't have; the component verifies + stores webhooks before the 200 and sends through an outbox from the default runtime. Env: `PHOTON_PROJECT_ID`, `PHOTON_API_KEY`, `PHOTON_WEBHOOK_SECRET`, optional `PHOTON_BASE_URL`, plus `PHOTON_BOT_HANDLE` (shown on cards).
- **Groups:** a shared (free/pro) line "supports direct conversations, not group chats"; groups need a dedicated line. So **Mode B** is what ships.
- **Write this code fresh for this repo.** Build Break requires a new app, so copy no code from older projects; re-derive it from the docs.
- **Open question to settle first (before any Photon code):** how does the bot take part in a **group** chat? Can it be added to an existing iMessage group, and does it receive every group message or only mentions and replies? Read the spectrum-ts iMessage "connection and routing" and groups pages, quote them, and pick one of these modes:
  - **Mode A (group):** the bot is a member of the group. A link pasted in the group → card posted to the group; "❤️" / "foster" replies in the group → reactions.
  - **Mode B (fallback, always works):** the user DMs the bot a link and gets the card text plus link back. They forward it into their group themselves. Reactions happen on the web card page (one tap from the link).
  Build Mode B first; it's the guaranteed path. Add Mode A only if the docs confirm group delivery and it's tested live. The card page's "Send to group chat" text must match the mode that is actually live.
- Inbound (HTTP action → internalAction):
  - Message contains a URL → `dogs.submitUrl` with `source: "imessage"` and `photonSpaceId`. Reply "On it — visiting the shelter page 🐾", then send the card when the job is ready (the pipeline calls `photon.send.card` on publish when `photonSpaceId` is set).
  - Message is "❤️" / "heart" / "foster" / "I could foster" and replies to (or follows within 24 h) a card we sent → reaction with `via: "imessage"` for the latest dog shared in that space.
  - "dog of the day on|off" → toggle S4.
  - Anything else → one short help line. Never echo user text back into logs.
- Outbound card text (keep it short, no more than 3 lines plus the link):
  ```
  🐾 Biscuit has been waiting 412 days.
  "I nap like it's my job, and I'm very good at my job."
  Meet him (every word checked against the shelter's notes): https://…/d/biscuit-412d-x7k2
  ```
- Send through a single cached Spectrum app instance per Node process. Reset it on error.

## 7. Hedra (optional, off by default) (`convex/media/hedra.ts`)
- Only when `HEDRA_API_KEY` is set. API v3 is a prepaid wallet. Use `POST /v3/files` (photo) + `elevenlabs-v3` (voice from the kept sentences) + `omnihuman-15` (talking portrait), and estimate first with `POST /v3/models/{model}/estimate`. Store the mp4 in Convex storage once per dog; never regenerate on view. Rate-limit 5 per day.
- Never claim Hedra in `hackathon.md` unless this code path really runs.

## 8. Sentry
- Browser: `@sentry/react` in `src/main.tsx` with `VITE_SENTRY_DSN`, an error boundary around routes, `sendDefaultPii: false`, and `tracesSampleRate` 0.1.
- Node actions: `@sentry/node` initialized lazily in `convex/lib/sentry.ts` with `SENTRY_DSN`. Wrap the workflow's network steps (fetch, write, storePhoto), `photon.inbound.handle` and `adopted.checkAll`. Tag `step` and `fetchedVia`. Never attach notes text, phone numbers or space ids.

## 9. Data sources and ethics
- Primary: any public adoption page the user pastes (shelter sites, Petfinder, Adopt-a-Pet, Shelterluv-hosted pages). Respect robots and terms. Fetch only when a person asks, plus at most one re-check a day.
- Optional browse list: the RescueGroups.org v5 public API (free key) to find long-stay dogs by available date. Only add this if the core is done.
- Fixtures: 20 real listings snapshotted into `tests/fixtures/listings/` (at least 5 shelters or sites), with the shelter name and URL, credited on the card. The 6 marked `featured` form the home wall; all 20 feed the eval. If a dog gets adopted, keep the card as a happy ending.
- No staff names, no adopter data, no phone numbers or addresses in stored notes. Strip phone-number-shaped and email-shaped text from `notesText` before saving, and log that you did.
