# Hackathon log

- **Project:** Still Waiting
- **Event:** Build Break
- **What it does:** Long-stay shelter dogs introduce themselves in first person from the shelter's own notes, with every sentence checked against those notes and a live days-waiting counter.
- **Live app:** not deployed
- **Repo:** none
- **Frontend:** not deployed
- **Convex deployment:** https://third-koala-339.convex.cloud (dev)
- **Components:** @convex-dev/workflow, @convex-dev/action-cache, @convex-dev/rate-limiter
- **Partner stack:** convex, firecrawl, anchorbrowser
- **Convex features:** schema, indexes, components, typed env, convex-test
- **Auth:** none
- **AI models:** none
- **Started:** 2026-12-25T08:02:40Z
- **Last updated:** 2026-12-25T09:55:00Z

## Partner evidence

- **Convex:** eight-table schema with typed validators and indexes, workflow / action-cache / rate-limiter components and typed env declared in the app config, rate limits defined on the rate-limiter component (`convex/schema.ts`, `convex/convex.config.ts`, `convex/lib/rateLimits.ts`)
- **Firecrawl:** scrapes adoption pages with markdown + JSON-schema extraction and searches for candidate listings, in data-collection scripts, not app code yet (`scripts/spike-fetch.ts`, `scripts/find-listings.ts`)
- **Anchor Browser:** Web Unlocker fallback fetch when Firecrawl can't read a page, in the data-collection script; the path exists but was not needed in the first run (`scripts/spike-fetch.ts`)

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
