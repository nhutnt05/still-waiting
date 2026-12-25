# Hackathon log

- **Project:** Still Waiting
- **Event:** Build Break
- **What it does:** Long-stay shelter dogs introduce themselves in first person from the shelter's own notes, with every sentence checked against those notes and a live days-waiting counter.
- **Live app:** not deployed
- **Repo:** none
- **Frontend:** not deployed
- **Convex deployment:** not deployed
- **Components:** none
- **Partner stack:** convex, firecrawl, anchorbrowser
- **Convex features:** schema, queries, mutations, realtime queries
- **Auth:** none
- **AI models:** none
- **Started:** 2026-12-25T08:02:40Z
- **Last updated:** 2026-12-25T09:26:52Z

## Partner evidence

- **Convex:** starter schema, query and mutation with a realtime chat view (`convex/schema.ts`, `convex/messages.ts`, `src/Chat/Chat.tsx`)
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
