# Hackathon log

- **Project:** Still Waiting
- **Event:** Build Break
- **What it does:** Long-stay shelter dogs introduce themselves in first person from the shelter's own notes, with every sentence checked against those notes and a live days-waiting counter.
- **Live app:** https://nhutnt05-still-waiting.vercel.app
- **Repo:** https://github.com/nhutnt05/still-waiting
- **Frontend:** Vercel
- **Convex deployment:** https://marvelous-mink-544.convex.cloud
- **Components:** @convex-dev/workflow, @convex-dev/action-cache, @convex-dev/rate-limiter, @photon-ai/convex
- **Partner stack:** convex, firecrawl, photon, sentry, anchorbrowser
- **Convex features:** schema, indexes, queries, mutations, actions, Node actions, durable workflows, action cache, rate limits, file storage, typed env, realtime queries, optimistic updates, HTTP actions, crons, convex-helpers sessions, convex-test
- **Auth:** none
- **AI models:** claude-opus-5-5
- **Started:** 2026-12-25T08:02:40Z
- **Last updated:** 2026-12-26T04:10:00Z

## Partner evidence

- **Convex:** eight-table schema, a durable ingest workflow (fetch → facts → write → verify → photo → publish) on the workflow component, fetch results cached with the action-cache component, rate limits on submissions and the daily LLM budget, listing photos in file storage, typed env (`convex/schema.ts`, `convex/ingest/workflow.ts`, `convex/ingest/fetch.ts`, `convex/dogs.ts`, `convex/media.ts`)
- **Firecrawl:** the app's main page reader: one scrape with markdown + JSON-schema extraction per submitted adoption page, cached for 24 h; notes are trusted only if they appear on the page (`convex/ingest/firecrawl.ts`, `convex/ingest/fetch.ts`)
- **Anchor Browser:** Web Unlocker fallback when Firecrawl fails or finds no notes, followed by one LLM extraction over the page text; the job shows it is using a real browser (`convex/ingest/anchor.ts`, `convex/ingest/fetch.ts`)
- **Photon:** iMessage bot on the `@photon-ai/convex` component: signed webhooks stored before the 200, link → card replies, ❤️ / "foster" replies and love tapbacks become reactions, a daily dog-of-the-day cron, sends through the component outbox (`convex/photon/`, `convex/http.ts`, `convex/crons.ts`)
- **Sentry:** `@sentry/react` in the browser (error boundary around the routes, 10% traces) and `@sentry/node` in the Convex Node actions: the fetch, write and adoption-check steps and unexpected iMessage handler failures report with `step` / `fetchedVia` tags only; data collection is off and a scrubber masks phone numbers, emails and space ids (`src/sentry.ts`, `src/main.tsx`, `convex/lib/sentry.ts`, `convex/lib/scrub.ts`, `convex/sentryReport.ts`). Test errors from the browser and from a Convex action both arrived in the `still-waiting` Sentry project with only the `step` / environment tags.

## Log

### 2026-12-25 - working tree
Started the project from the Convex React + Vite + shadcn starter (`npm create convex`). The starter
chat (schema, `messages.list` query, `messages.send` mutation, `useQuery` view) is still in place and
will be replaced by the dog pipeline. Wrote the product and build spec in `docs/`. No commits yet, so
the start time comes from file modification times, which is weaker evidence.
Then ran the data gate: Firecrawl read 28 of 28 real Shelterluv adoption pages, so the Anchor Browser
fallback was not needed. Saved 20 long-stay dogs from 9 shelters as test fixtures, with intake
dates and shelter tags from Shelterluv's public listing endpoint and contact details stripped
(`scripts/spike-fetch.ts`, `tests/fixtures/listings/`).
Replaced the starter chat with the real data model: shelters, listings, dogs, intros (each sentence
keeps its evidence and kept/removed verdict), jobs, reactions, group chats and shares, with indexes
for the wall, card and pipeline views. Registered the workflow, action-cache and rate-limiter
components and declared every API key as optional typed env, then pushed the schema to the dev
deployment. Added the deterministic core: text and URL normalization, facts from shelter text and
tags (unclear or conflicting answers stay unknown), days-waiting in the shelter's time zone, and card
slugs. 48 tests pass on the real fixtures, including a convex-test round trip
(`convex/lib/`, `tests/`). The workflow and action-cache components are registered but not called yet.
Added the verifier, the core of the app: plain code decides which first-person sentences may ship.
A sentence is removed when its quote is missing or not in the notes, when it touches kids, cats,
other dogs, house training, energy, health, age or weight in a way the notes or the shelter's tags
contradict or the quote does not cover, when it overclaims, promises things about the adopter's
life, or runs past 32 words. Each removal carries a reason that quotes the shelter's own words, and
fewer than two survivors fall back to a facts-only intro. Ten hand-written adversarial notes check
that no contradicting sentence survives; 83 tests pass (`convex/lib/verify.ts`,
`tests/verify.test.ts`, `tests/fixtures/adversarial/`).
Built the ingest pipeline as a durable Convex workflow. Pasting an adoption link validates it,
rate-limits it, dedupes it and starts the run. Firecrawl reads the page (Anchor Browser's Web
Unlocker steps in when it can't), Shelterluv's public listing gives the intake date and shelter
tags, contact details are stripped, an LLM (claude-opus-5-5) writes the dog's first-person draft
sentence by sentence, the verifier decides what ships, the photo is copied into file storage, and
the card is published. Seeded the home wall from six real long-stay dogs with the real writer and
verifier; tests run the whole workflow with the network and LLM mocked, 102 in total
(`convex/ingest/`, `convex/writer/`, `convex/dogs.ts`, `convex/seed.ts`, `tests/pipeline.test.ts`).
Ran a real Shelterluv listing through the deployed pipeline end to end: Firecrawl read the page,
the intake date and the shelter's no-cats / no-dogs / heartworm tags came from Shelterluv, and the
card was ready in about 30 seconds. Shelter names now drop the page-title suffix
(`convex/ingest/shelterluv.ts`).
Built the home page and the live pipeline view as a handwritten kennel card on a cork board. The
wall of long-stay dogs is a realtime query; each card has a live days-waiting counter computed by
the same code the server uses. Three sample buttons run real saved listings through the same
workflow. While a dog is being written, the page follows the job row: steps tick off, the photo
and counter appear early, sentences arrive one by one, and rejected ones are struck through in red
with the reason (`src/`, `convex/samples.ts`, `convex/fixtures.ts`, `convex/jobs.ts`).
Pasting a non-listing page (example.com) published a made-up dog, because each invented sentence
quoted a real but unrelated line. Added a deterministic gate that refuses pages without dog words,
and a verifier rule that a sentence must share a word with its own quote. The rule removes all four
invented lines and keeps every one of the 36 real sentences on the dev deployment; 130 tests pass
(`convex/lib/listingGate.ts`, `convex/lib/verify.ts`, `tests/listingGate.test.ts`).
Built the dog's card page. Each kept sentence has a paw that opens the shelter's own words with
the quoted part highlighted, removed sentences stay listed with their reasons, and facts show yes,
no or unknown. Hearts and "I could foster" are anonymous: a convex-helpers session id is hashed with
a server secret, never stored, rate-limited, and the counters change in the same mutation. Taps are
optimistic and the counts sync live across browsers. Shared links go through an HTTP action that
serves OpenGraph tags so they unfurl with the photo and day count (`src/routes/Dog.tsx`,
`convex/reactions.ts`, `convex/http.ts`, `tests/reactions.test.ts`).
Link submissions and samples now send the visitor's session id, so the per-person limit no longer
lumps every visitor into one bucket. Three seeded photos were never copied into storage because
Shelterluv sends them as octet-stream; photos are now recognised by their first bytes. 142 tests
pass (`convex/media.ts`, `convex/lib/imageType.ts`).
Added the iMessage bot with Photon's Convex component. Texting the bot a shelter link starts the
same pipeline and texts the card back when the dog is ready; replying ❤️ or "foster" (or a love
tapback) counts a reaction for the last dog sent, and "dog of the day on" signs the chat up for a
daily cron. The component checks each webhook's signature and stores it before answering, and
replies go out through its outbox with retries. Chat and sender ids are hashed before they reach
our tables. A shared Photon line can't join group chats, so people forward the card into their
group themselves; 169 tests pass (`convex/photon/`, `convex/lib/photonRoute.ts`,
`convex/crons.ts`, `tests/photon.test.ts`, `tests/photonWebhook.test.ts`).
Tested the bot live from an iPhone: a shelter link came back as the dog's card within a second, and
every reply went out on the first attempt. Three quick messages got three identical help lines, so
the help line is now sent at most once every two minutes per chat (`convex/photon/inbound.ts`).
Ran a new dog end to end from iMessage: the bot answered "On it" at once, Firecrawl read the page,
the LLM wrote four sentences that all passed the verifier, and the card came back 34 seconds after
the link was sent. A ❤️ reply counted on the web card. On iMessage a repeated ❤️ now says it's
already counted instead of undoing it (`convex/reactions.ts`).

Added the daily adoption check: a cron at 14:00 UTC re-reads each waiting dog's listing at most once a
day (Shelterluv's public available list, otherwise Firecrawl with an Anchor fallback). A page that says
"adopted" turns the card's tag into the sage "Adopted" ribbon; a listing that disappears becomes a grey
"No longer listed" tag, because we don't know where the dog went. Reactions freeze either way. The first
live run checked 9 dogs (all still listed), and a second run checked none (`convex/adopted.ts`,
`convex/adoptedDb.ts`, `convex/lib/adoption.ts`, `tests/adoption.test.ts`).
Wired Sentry into the browser and the Convex Node actions with privacy defaults (see partner evidence).
Ran the eval: the real writer and verifier over 20 real listings and 10 adversarial ones. 127 sentences
written, 23 removed, 0 unsupported claims shipped; 30 of 30 planted false claims caught and 20 of 20
true ones kept (`convex/eval.ts`, `scripts/eval.ts`, `eval/results.json`, `eval/RESULTS.md`).
Added the `/proof` page: the eval headline, live counts from `proof.summary`, removals by rule with a
real example each, and the verifier's rules. 195 tests pass.
Confirmed Sentry end to end: a test error thrown in the browser and one reported from a Convex action
both arrived in the app's own Sentry project, carrying only the exception and the `step` /
environment tags (no user, IP, request or breadcrumbs). The server now refuses a malformed
`SENTRY_DSN` instead of passing it to the SDK, which would log it (`convex/lib/sentry.ts`).
Polish and performance pass before deploy. Fonts are self-hosted latin subsets (Fraunces pinned to the
one weight the design uses, 67 KB → 35 KB) instead of render-blocking Google CSS. The animation
library was replaced with CSS keyframes and the Sentry SDK now loads after the page is idle, taking
the first JavaScript bundle from 206 KB to 95 KB gzipped. Stored photos are re-encoded by a Node action
with sharp (an external package, per Convex's bundling docs) to 640 px WebP, e.g. 253 KB → 88 KB, and
a stable `/photo/:slug` redirect lets the page preload its main photo before React starts. Wall cards
straighten on keyboard focus as well as hover, the featured dog no longer appears twice, and two
low-contrast text colors were darkened. Local Lighthouse mobile went from Performance 76 / 64
(home / card) to about 88 / 86, with Accessibility 100 and Best Practices 100 on both
(`convex/photos.ts`, `convex/http.ts`, `index.html`, `src/styles/fonts.css`, `src/sentry.ts`).

### 2026-12-26 - d45cc8f
Deployed: Convex production (`marvelous-mink-544`) and the frontend on Vercel, built with
`npx convex deploy --cmd 'npm run build'` per Convex's Vercel hosting docs (`vercel.json`). Seeded six
real long-stay dogs on prod; all six intros verified with 0 unsupported sentences. Smoke test on the
live site: three new real shelter links pasted in the browser each reached a verified card in
27–42 s, a heart tapped in one browser appeared in a second browser and cleared on undo, `/proof`
shows the eval and live counts, and a test error from a prod Convex action reached Sentry. The build
now drops any `VITE_SENTRY_DSN` that is not DSN-shaped so a pasted token never ships in the public
bundle (`vite.config.ts`, `convex/lib/scrub.ts`). After the browser DSN was replaced with the real
one (stored as a Config variable on Vercel, since a DSN is meant to be public), a test error from the
live site arrived in Sentry and the console is clean. Lighthouse mobile on the live site: home
Performance 86–89, card 82–86, Accessibility 100 and Best Practices 100 on both; Performance on this
machine swings because headless Chrome rasterizes on the CPU here.

### 2026-12-26 - working tree
Replaced the template README with the project's own: what it does, the five pipeline steps, the
verifier's rules table, the eval table copied from `eval/RESULTS.md`, the partner and Convex feature
tables linked to the files that show them, local setup with env var names only, ethics, known
limits and credits to the nine shelters whose public listings are used. Added a GitHub Actions
workflow that runs the typecheck and the 200 tests on every push (`README.md`,
`.github/workflows/ci.yml`).
A design pass on the live site fixed a wall counter that showed "0 days waiting" until the card
scrolled further up; digits now stay hidden until the count starts. On phones the paw mark no longer
wraps onto a line of its own, and the card's "What we removed" list now starts open so the
struck-through sentences and their reasons show under the intro (`src/components/DayCounter.tsx`,
`src/routes/Dog.tsx`, `src/components/RemovedList.tsx`).
The home page's sample chips now replay Scented Candle, Comet and Wallet, listings where the eval
struck a sentence against the shelter's record, so a visitor is likely to watch the check remove
one. The pipeline view no longer shows "Photo unavailable" while the shelter's own image refuses to
load; it retries with the stored copy. Added the README GIF, recorded from a real sample run on the
dev deployment (`convex/fixtures.ts`, `convex/samples.ts`, `src/routes/NewJob.tsx`, `docs/demo.gif`).
The wall's heading is now its one big number: every featured dog's wait added up with the same day
math as the cards ("Together, these 6 dogs have waited 5,423 days, almost 15 years."). The wall's
open grid slot holds a dashed "Know a dog who's still waiting?" card that jumps to the paste box, and
the footer names all five partners (`src/routes/Home.tsx`, `src/components/Footer.tsx`).

### 2026-12-26 - working tree (proof impact)
`/proof` now shows what the cards have done, read straight from the database: the days the dogs
still listed have waited between them (computed in the browser with the same day math as the
cards), hearts from visitors and iMessage groups, "I could foster" offers, shelters represented and
cards sent into group chats. It claims no adoptions, since those happen with the shelter. Covered by
a new `convex-test` case (`convex/proof.ts`, `src/routes/Proof.tsx`,
`tests/proof.test.ts`). Recorded a 74-second demo video of the live site with voice-over
(https://youtu.be/FV4O32NXII0), linked from the README.
Moved the Photon webhook to the production deployment and checked it end to end: a shelter link sent
in an iMessage group came back as the dog's card and a ❤️ reply counted on it. That test showed
that pasting one of our own card links (`/d/<slug>`) started a scrape of our own site and failed;
those links now go straight to the existing dog, on the web form and in iMessage. 204 tests pass
(`convex/lib/normalize.ts`, `convex/dogs.ts`, `tests/normalize.test.ts`, `tests/pipeline.test.ts`).
A second live test found the same gap in the link the bot itself sends: the `/og/<slug>` unfurl
page on the Convex site, which people forward. It now resolves to the dog too, so a forwarded card
counts its hearts on the right dog. 205 tests pass (`convex/lib/normalize.ts`, `convex/dogs.ts`).
The footer is now two columns: the honesty note under the wordmark, and the five partners each with
the job it does in this app (Firecrawl reads the shelter page, Photon runs the iMessage bot, and so
on), plus links to How it works, Proof and the source on GitHub (`src/components/Footer.tsx`).
A full check of the live site before submitting found one false removal: "I'm a 9.5-pound guy" was
struck as "says 9.5 lbs, not 5", because text normalisation split the decimal and the weight rule
read the 5. Decimal points between digits now survive normalisation, with tests for the case. An
internal `intros:reverify` re-runs the fixed check on a dog's stored draft, without calling the
model, so the card can be corrected. Comet, Bella and Maxx Rebo joined the home wall so visitors
can open cards where the check removed a sentence. 208 tests pass (`convex/lib/normalize.ts`,
`convex/intros.ts`, `tests/verify.test.ts`, `tests/normalize.test.ts`, `tests/pipeline.test.ts`).

### 2026-12-27 - working tree (shelter scan)
New: "Who has waited longest at your shelter?" Paste a whole shelter's adoptable-dogs page and the
app finds its Shelterluv list (from the URL, the standard embed snippet in the page, or Firecrawl's
rendered HTML for JavaScript embeds), ranks every dog by intake date in plain code, and starts
checked intros for the three longest waits through the existing workflow; the rest get an
Introduce button. Tried on Asheville Humane Society's own site: 48 dogs ranked, three cards ready in
about a minute. New `shelterScans` table, scan rate limits, `/shelter/:scanId` page and a home
section; 214 tests pass (`convex/lib/shelterScan.ts`, `convex/ingest/shelterScan.ts`,
`convex/scans.ts`, `src/routes/Shelter.tsx`, `src/components/ShelterScanBox.tsx`,
`tests/shelterScan.test.ts`).

### 2026-12-27 - shelter scan live on prod
First prod scan of Asheville Humane Society: ranked in 3 s, three checked intros in 43 s (one of
Bella's five sentences removed, its quote isn't in the notes). New 90-second demo script that opens
with the scan, and a gallery cover taken from the ranked page (`docs/DEMO_SCRIPT.md`,
`docs/cover_shelter.jpg`).

### 2026-12-27 - share a shelter's list
A shelter's ranked list now has **Share this list**. The link is a Convex HTTP route
(`GET /shelter-og/:scanId`) that unfurls in iMessage and social apps as "At Asheville Humane
Society, Zackie has waited 401 days" with his photo and the ranked total, then opens the list. The
share text is pure and tested, and day counts use the same math as the page; 216 tests pass
(`convex/lib/og.ts`, `convex/http.ts`, `convex/scans.ts`, `src/routes/Shelter.tsx`,
`src/components/ShareButton.tsx`, `tests/shelterScan.test.ts`).

### 2026-12-27 - demo video v2 published
The 95-second demo that opens with the shelter scan is up: https://youtu.be/WIZpl250GhQ (linked from
the README, `docs/DEMO_SCRIPT.md`). The gallery entry now uses it and the ranked-list cover.
