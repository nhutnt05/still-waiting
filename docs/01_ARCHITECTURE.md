# 01 — Architecture

## 1. Shape

```
Browser (React + Vite + Tailwind)            iMessage group (Photon)
   │  useQuery / useMutation (realtime)         │  inbound webhook        ▲ outbound send
   ▼                                            ▼                         │
Convex ───────────────────────────────────────────────────────────────────┘
  mutations: dogs.submitUrl, reactions.react, …     http.ts: POST /photon/webhook
  scheduler ─► ingest pipeline (Node actions)
                 1. fetchListing  ── Firecrawl (JSON extract) ─fallback─► Anchor Browser
                 2. parseFacts    ── pure code (convex/lib/facts.ts)
                 3. writeIntro    ── LLM (structured sentences + evidence)
                 4. verifyIntro   ── pure code (convex/lib/verify.ts)
                 5. storePhoto    ── ctx.storage
  crons: adoptedCheck (daily), dogOfTheDay (daily, optional)
  components: @convex-dev/rate-limiter
  Sentry: src/main.tsx + convex/lib/sentry.ts (Node actions)
```

## 2. The pipeline (one row in `jobs`, status updated after every step)

| Step | Runs in | Writes | Status shown in UI |
|---|---|---|---|
| submitUrl | mutation | `jobs` row (queued); rate-limit check; dedupe by normalized URL | "Got it" |
| fetchListing | Node action | raw markdown + extracted JSON → `listings` | "Visiting the shelter page…" |
| parseFacts | inside action, pure fn | `facts` (typed, with `unknown` allowed) | "Reading the staff notes…" |
| writeIntro | Node action | draft sentences + evidence → `intros` (draft) | "Writing in {name}'s voice…" (sentences stream in one by one) |
| verifyIntro | mutation (pure fn) | each sentence kept/removed + reason; final intro | "Checking every word…" (red strike-throughs appear) |
| publish | mutation | `dogs` row, slug, `status: ready` | card appears |

Every step is idempotent and keyed by `jobId`. On failure, the job is set to `failed` with a user-safe reason, and the error goes to Sentry. Retry is a button that re-schedules from the failed step.

**Why verifyIntro is a mutation:** it's pure, deterministic and testable with convex-test, and judges can read it in `convex/` without network calls.

## 3. Deterministic core (no LLM)
- `convex/lib/normalize.ts`: lowercase, Unicode NFKC, curly→straight quotes, collapse whitespace, strip bullets and emoji.
- `convex/lib/facts.ts`: extracted JSON → `Facts`, every field `"yes" | "no" | "unknown"` or a typed value. Parses dates in several formats into `availableSince` (ISO). Never guesses.
- `convex/lib/days.ts`: `daysWaiting(availableSince, now, tz)`. Returns `null` when no date.
- `convex/lib/verify.ts`: the verifier (rules in `03_PARTNERS_SPEC.md` §4).
- `convex/lib/slug.ts`: `biscuit-412d-x7k2`.

## 4. Environment variables (names only; set values with `npx convex env set`)

| Name | Used by | Required |
|---|---|---|
| `FIRECRAWL_API_KEY` | ingest | yes |
| `ANCHORBROWSER_API_KEY` | ingest fallback | yes (fallback path) |
| `ANTHROPIC_API_KEY` | writer | yes, unless using the Convex AI Gateway |
| `ANTHROPIC_BASE_URL` | writer (optional relay) | no |
| `LLM_MODEL` | writer, e.g. `claude-sonnet-5-5` | no (default in code) |
| `SPECTRUM_PROJECT_ID`, `SPECTRUM_PROJECT_SECRET` | Photon send | for S1 |
| `SPECTRUM_WEBHOOK_SECRET` | Photon inbound signature | for S1 |
| `SENTRY_DSN` | Node actions | no (off when unset) |
| `VITE_SENTRY_DSN` | browser | no |
| `PUBLIC_APP_URL` | links in iMessage | yes for S1 |
| `ACTOR_HASH_SECRET` | hashing device/space/sender ids | yes |
| `HEDRA_API_KEY` | optional video | no |

Declare them all as optional in `convex/convex.config.ts` (`defineApp({ env: {...} })`), if the installed Convex version supports it (check `node_modules/convex/docs/`). A missing key turns that feature off with a clear message. It must never crash a deploy.

## 5. Hosting
- Frontend: Convex static hosting if the installed Convex docs describe it (gives a `*.convex.site` live URL). Otherwise Vercel.
- Backend: one Convex prod deployment. Dev and prod have separate env values.

## 6. Folder layout (target)
```
convex/
  schema.ts            convex.config.ts      crons.ts        http.ts
  dogs.ts              jobs.ts               reactions.ts    seed.ts
  ingest/pipeline.ts   ingest/firecrawl.ts   ingest/anchor.ts
  writer/intro.ts      writer/prompt.ts
  photon/inbound.ts    photon/send.ts
  media/hedra.ts       (optional)
  lib/normalize.ts lib/facts.ts lib/days.ts lib/verify.ts lib/slug.ts lib/sentry.ts lib/rateLimits.ts
src/
  main.tsx  App.tsx  routes/Home.tsx  routes/Dog.tsx  routes/Proof.tsx
  components/  (KennelCard, DayCounter, IntroLine, SourcePopover, PipelineSteps, ReactionBar, PasteBox, …)
  styles/tokens.css
tests/
  verify.test.ts  facts.test.ts  days.test.ts  pipeline.test.ts (convex-test)
  fixtures/listings/*.json   (snapshots of real listings, attribution kept)
scripts/eval.ts            (prints the table used in README and /proof)
```
