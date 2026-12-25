# PROMPTS.md — paste these into your AI coding agent, one at a time

**How to use:** open this folder (`still-waiting/`) in Claude Code / Codex / Cursor. Paste **P0** once. Then paste P1, P2… in order. Before pasting the next prompt, wait until the agent prints **files changed / how to verify / open questions**, and check it yourself (run the commands, click the UI).

**Timeline (ICT):** Week 2 closes **Mon Dec 28 14:59 ICT** (Sun 11:59 PM PT). Target submit: **Sun Dec 27 20:00 ICT**.

| When | Prompts |
|---|---|
| Fri Dec 25 (evening) | P0, P1 (data gate), P2 |
| Sat Dec 26 | P3, P4, P5, P6 |
| Sun Dec 27 | P7, P8, P9, P10 → submit by 20:00 |
| Mon Dec 28 morning | buffer only (P-FIX) |

If you fall behind, paste **P-CUT**.

---

## P0 — Kickoff (paste once)
```
You are my senior full-stack engineer for "Still Waiting", a Build Break hackathon app (https://buildbreak.sh).
Long-stay shelter dogs introduce themselves in first person; every sentence is checked against the shelter's own notes;
the card has a live "days waiting" counter and can be shared to an iMessage group chat (Photon).

Before doing anything:
1. Read AGENTS.md (hard rules) and every file in docs/ (00 → 06) fully.
2. Read node_modules/convex/docs/what-to-use-when.md and node_modules/convex/docs/index.md.
3. Read .claude/skills/buildbreak/SKILL.md and its references (the hackathon.md format).
4. Reply in ≤ 20 lines: the product in one sentence, the signature moment, MUST vs SHOULD scope, the verifier rules,
   the partner stack and where each one is called, and any contradictions/gaps you see in the docs. Do not write code yet.

For the whole project:
- Fetch the official doc page before any partner SDK call and quote the line you relied on in a code comment.
- Deterministic core in convex/lib (facts, days, verify, slug). The LLM only writes sentences + evidence.
- Never commit/push/deploy/submit unless I say so. Suggest a Conventional Commit message at the end of each task.
- End every task with: files changed · exact commands to verify · open questions. Then update hackathon.md with the Build Break skill.
```

## P1 — Data gate (≈1 h; decides whether the idea is buildable)
```
Goal: prove we can fetch real adoption pages, before building anything else.
1. Install @mendable/firecrawl-js and anchorbrowser. Read their docs (docs/06_RESOURCES.md) first.
2. Write scripts/spike-fetch.ts (run with `npx tsx`), reading FIRECRAWL_API_KEY and ANCHORBROWSER_API_KEY from process.env
   (I will set them in my shell; never print them). For each URL passed as an argument:
   a. Firecrawl scrape with formats markdown + json using the schema in docs/03_PARTNERS_SPEC.md §2.
   b. If that fails or the staff notes are < 80 chars, try Anchor Browser's webpage fetch/scrape tool.
   c. Print: which path worked, name, availableSinceText/intakeDateText, notes length, the first 200 chars of the notes, photoUrl.
3. Help me find 8 real long-stay dog listings from US shelters or Petfinder / Adopt-a-Pet with long staff notes, and test them.
   Prefer listings that show an intake/available date.
4. Save the 6 best as snapshots in tests/fixtures/listings/<slug>.json
   ({ url, shelterName, fetchedAt, fetchedVia, notesText, rawFacts, photoUrl }), with phone/email-shaped text stripped.
Report a table: url host | path used | has date | notes chars | verdict. If fewer than 4 of 8 work, stop and tell me.
```

## P2 — Schema, config, deterministic libs
```
Implement docs/02_CONVEX_BACKEND_SPEC.md §1 and §6 and the libs from docs/01_ARCHITECTURE.md §3:
- Remove the starter demo (convex/messages.ts, src/Chat, src/GetStarted) cleanly.
- convex/schema.ts with every table, validator and index from the spec (top-of-file comment explaining each table).
- convex/convex.config.ts: register @convex-dev/rate-limiter (install it, read its README); declare env vars as optional
  if the installed Convex supports defineApp env (check the docs), else document them in .env.example only.
- .env.example with every variable NAME from docs/01_ARCHITECTURE.md §4 (no values).
- convex/lib/normalize.ts, facts.ts, days.ts, slug.ts, rateLimits.ts.
- Vitest + convex-test setup (read node_modules/convex/docs/testing/), tests for normalize, facts and days (≥ 20 cases),
  using the fixtures from P1. Add "test" and "typecheck" scripts that also typecheck convex/.
Verify: npm run typecheck && npm test. Then `npx convex dev --once` (I'm logged in) must deploy the schema.
```

## P3 — The verifier (the heart of the project)
```
Implement convex/lib/verify.ts exactly as in docs/03_PARTNERS_SPEC.md §4 (rules 1–6, the fallback intro, human-readable
reasons that quote the contradicting snippet). It is pure and synchronous, with no I/O.
Write tests/verify.test.ts: for every rule, at least 2 failing and 2 passing cases, plus the fallback path.
Add 10 adversarial notes fixtures (tests/fixtures/adversarial/*.json), e.g. "NOT good with cats", "adult-only home",
"still learning house-training", "has a heart murmur", "very high energy", and assert that no sentence contradicting them survives.
Verify: npm test (show the counts). Explain in 5 lines any rule you had to interpret.
```

## P4 — Writer + pipeline + seed
```
Implement the ingest pipeline from docs/01_ARCHITECTURE.md §2 and docs/02 §2–3:
- convex/ingest/firecrawl.ts and convex/ingest/anchor.ts ("use node"), using the code proven in P1 (rewritten as clean modules).
- convex/writer/llm.ts (provider SDK with ANTHROPIC_API_KEY + optional ANTHROPIC_BASE_URL; LLM_MODEL default
  "claude-sonnet-5-5"; parse the first {…} block and validate with zod; one retry). Optional USE_CONVEX_GATEWAY path per
  node_modules/convex/docs/ai-gateway/ (paid plan only).
- convex/writer/prompt.ts per docs/03 §5.
- dogs.submitUrl (validation, SSRF guard: http(s) only, no IPs/localhost, dedupe, rate limit, schedule pipeline),
  ingest/pipeline.run (updates jobs.step after every step; inserts draft sentences one by one so the UI can stream them),
  intros.applyVerification (calls lib/verify), dogs.publish, media.storePhoto (≤ 5 MB, image/* only), jobs.get, jobs.retry,
  dogs.getBySlug, dogs.listFeatured.
- seed.run: load the 6 fixtures as featured dogs WITHOUT network calls (fetchedVia "fixture"), but still run the real writer and
  verifier once per dog, then store the result (idempotent).
- tests/pipeline.test.ts with convex-test (mock the network and the LLM).
Verify: npm test; `npx convex run seed:run`; then `npx convex run dogs:submitUrl '{"url":"<a real listing>"}'` and watch
the job reach "ready" in the dashboard. Show me one stored intro with kept/removed sentences.
```

## P5 — Design system, Home page, live pipeline UI
```
Implement docs/04_FRONTEND_DESIGN_SPEC.md §1, §2.1, §2.2 and §3 (the components needed so far):
- Install react-router-dom, motion and lucide-react. Fonts: Fraunces, Atkinson Hyperlegible, Kalam (preload 2, display=swap).
- Tokens in src/styles/tokens.css + tailwind.config.js; noise background; cork pattern on the wall.
- Home: header, hero with PasteBox + 3 SampleChips (they run real fixture-backed jobs), the featured KennelCard with a live
  DayCounter, the "Still waiting" wall (realtime useQuery), how-it-works with a static struck-through example, footer.
- Live pipeline: PipelineSteps driven by jobs.get, the photo/counter appearing early, sentences streaming in, the red-pen strike
  animation for removed ones, the summary chip, auto-navigation to the card, and failure/retry states.
- prefers-reduced-motion respected; keyboard and focus styles; no layout shift.
Use the frontend-design skill if available. Make it feel like a handwritten kennel card on a cork board, not a SaaS template.
Verify: npm run dev; screenshots at 360×740 and 1280×800 of Home, of a running pipeline, and of a failure.
```

## P6 — Dog card page + reactions
```
Implement docs/04 §2.3 (Dog card /d/:slug) and §2.5 (404), plus reactions:
- KennelTag counter (count-up once), IntroLine + PawMark + SourcePopover (evidence highlighted, link to the original listing),
  RemovedList (collapsible), FactsChips (unknown shown honestly), HearMeButton (speechSynthesis, hidden if unsupported),
  ReactionBar (sticky on mobile; optimistic; live counts; paw confetti on the first heart), ShareButton (Web Share → copy link),
  "Ask the shelter" + "Copy a message", the AdoptedRibbon state, the attribution footer.
- reactions.react: toggle per actorHash (sha256(deviceId + server secret), deviceId random in localStorage), counters
  updated in the same mutation, rate-limited. Tests for toggling and limits.
- Per-dog <title>. A GET /og/:slug HTTP action with OpenGraph tags that redirects to the card (docs/02 §4).
Verify: open a seeded card on a phone-sized viewport; heart it in two browsers and watch the counts sync live.
```

## P7 — Photon iMessage (SHOULD, but it's the demo's wow)
```
Implement docs/03_PARTNERS_SPEC.md §6 with spectrum-ts. First read https://photon.codes/docs/skill.md and the spectrum-ts
iMessage pages, and quote the lines you rely on. Write the code fresh (no copying from older repos).
- convex/http.ts POST /photon/webhook: signature check with SPECTRUM_WEBHOOK_SECRET (constant-time), 401/503 rules,
  fast 200, then schedule photon.inbound.handle.
- Routing: a URL → submitUrl(source "imessage", photonSpaceId) + a "On it 🐾" reply; on publish, photon.send.card sends the
  card text + /og/:slug link; "❤️"/"heart"/"foster" → a reaction for the last dog shared in that space; "dog of the day on|off";
  otherwise a help line. Rate-limited per space. Hash space/sender ids; never log raw ids or text.
- tests/photon.test.ts (signature + routing with a mocked sender).
- Show "Send to group chat" on the card only when PUBLIC_APP_URL and the Photon env are set.
Tell me exactly which env vars to set and how to register the webhook URL in Photon. Then we test it live in my group.
```

## P8 — Adopted cron, Sentry, eval, Proof page
```
1. adopted.checkAll + convex/crons.ts (daily): re-fetch each waiting dog's listing at most once a day (Firecrawl, Anchor
   fallback). If it's 404 or says "adopted"/"no longer available", set status "adopted" with adoptedDetectedAt. The card shows
   the ribbon live. Tests with mocked fetches.
2. Sentry: @sentry/react in src/main.tsx (VITE_SENTRY_DSN, error boundary, sendDefaultPii false) and @sentry/node in
   convex/lib/sentry.ts wrapping pipeline.run, photon.inbound.handle, adopted.checkAll (tags: step, fetchedVia; no notes/ids).
   Read the Sentry docs first.
3. scripts/eval.ts per docs/05 §2: run the writer + verifier over the 20 listing fixtures + 10 adversarial ones and write
   eval/results.json and eval/RESULTS.md (the totals, removals by rule, "0 unsupported claims shipped", and the
   "without the check" number).
4. proof.summary query + a /proof page (docs/04 §2.4) rendering the live numbers and the committed eval table.
Verify: npm test; npx tsx scripts/eval.ts; open /proof. Throw a test error and show me it arrived in Sentry.
```

## P9 — Polish, performance, deploy
```
1. A polish pass against docs/04: spacing, type scale, rotation on wall cards, hover/focus states, empty/404 states, copy voice,
   alt text, aria labels. Fix anything that looks templated.
2. Lighthouse mobile on Home and a Dog card: target Perf ≥ 90, A11y ≥ 95, Best Practices ≥ 95. Fix the images (sizes, lazy),
   fonts (subset, preload), and bundle (route-level code splitting).
3. Deploy: Convex prod (`npx convex deploy`) and the frontend on Vercel per node_modules/convex/docs/production/hosting/vercel.mdx.
   List every prod env var I must set (names only). Do NOT run deploy commands without asking me first.
4. Run seed:run on prod. Smoke test: Home loads, 3 real pastes reach a verified card, reactions sync, /proof shows numbers.
Report the Lighthouse scores and the live URL.
```

## P10 — README, hackathon.md, video, submission check
```
1. Write README.md per docs/05 §4 (≥ 10k characters): a GIF of the signature moment (tell me how to record it),
   the live URL, the video link placeholder, the check rules table, the eval table from eval/RESULTS.md, the partner table
   with file links, Convex features with file links, local setup (env var names only), ethics, "What it can't do yet",
   and credits to the shelters.
2. Run the Build Break skill: update hackathon.md from repo evidence (Partner stack must list only partners proven in code).
   Show it to me.
3. Run the Build Break skill's "check" action and report each line ready/missing.
4. Write a 75-second demo video script (shot list + voice-over) per docs/05 §3.
Do not commit or push; give me the exact commit message(s) to use.
```

---

## P-FIX — when something is broken
```
Something is broken: <paste the error / screenshot / what I clicked>.
Use systematic debugging: reproduce it, find the root cause, then fix it at the root (not a workaround). Add a test that would have
caught it. Show the failing test before the fix and passing after. Keep the change minimal.
```

## P-CUT — behind schedule
```
We are behind. Today is <day/time ICT>, and the submit target is Sun Dec 27 20:00 ICT. Given what's done, propose the smallest cut
that keeps the signature moment (paste → sentences → red-pen removals → card with counter → live reactions) and the
judge-facing evidence (schema, verifier tests, eval numbers, hackathon.md). Cut in this order: S4 dog-of-the-day → /proof
page (keep the README table) → adopted cron → Photon (keep the web share). Give me a revised order of the remaining prompts.
```
