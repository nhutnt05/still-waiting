# 02 — Convex backend spec

Read `node_modules/convex/docs/what-to-use-when.md` and the relevant guides before writing any Convex code. The installed version wins over memory.

## 1. Schema (`convex/schema.ts`)

The AI judge reads this file first. Keep it rich, typed and commented.

```ts
// Sketch — adapt names/validators to the installed Convex version.
shelters: defineTable({
  name: v.string(),
  domain: v.string(),                  // "examplehumane.org"
  city: v.optional(v.string()),
  timezone: v.optional(v.string()),    // for the day counter
}).index("by_domain", ["domain"]),

listings: defineTable({
  url: v.string(),                     // original adoption page
  normalizedUrl: v.string(),           // lowercase host, no query/hash, no trailing slash
  shelterId: v.id("shelters"),
  fetchedAt: v.number(),
  fetchedVia: v.union(v.literal("firecrawl"), v.literal("anchorbrowser"), v.literal("fixture")),
  notesText: v.string(),               // staff notes exactly as fetched (source of truth for the verifier)
  rawFacts: v.object({                 // extractor output kept for audit — typed, never v.any() (Convex rule)
    name: v.optional(v.string()), shelterName: v.optional(v.string()), photoUrl: v.optional(v.string()),
    ageText: v.optional(v.string()), sex: v.optional(v.string()), weightText: v.optional(v.string()),
    breed: v.optional(v.string()), goodWithKids: v.optional(v.string()), goodWithCats: v.optional(v.string()),
    goodWithDogs: v.optional(v.string()), houseTrained: v.optional(v.string()), energy: v.optional(v.string()),
    specialNeeds: v.optional(v.string()), availableSinceText: v.optional(v.string()),
    intakeDateText: v.optional(v.string()), adoptionStatusText: v.optional(v.string()),
  }),
  photoUrl: v.optional(v.string()),
  photoStorageId: v.optional(v.id("_storage")),
  httpStatus: v.optional(v.number()),
  attributes: v.array(v.string()),     // shelter's own tags, e.g. "No cats", "Single Dog Home" (from Shelterluv)
  source: v.optional(v.object({        // where the date/status came from (docs/03 §2b)
    kind: v.literal("shelterluv"),
    shelterId: v.number(),
    uniqueId: v.string(),
  })),
}).index("by_normalizedUrl", ["normalizedUrl"]),

dogs: defineTable({
  slug: v.string(),
  listingId: v.id("listings"),
  name: v.string(),
  facts: v.object({                    // see lib/facts.ts; every tri-state is "yes"|"no"|"unknown"
    ageYears: v.optional(v.number()),
    sex: v.optional(v.union(v.literal("male"), v.literal("female"))),
    weightLbs: v.optional(v.number()),
    breed: v.optional(v.string()),
    goodWithKids: tri, goodWithCats: tri, goodWithDogs: tri,
    houseTrained: tri, energy: v.union(v.literal("low"), v.literal("medium"), v.literal("high"), v.literal("unknown")),
    specialNeeds: v.optional(v.string()),
  }),
  availableSince: v.optional(v.string()),  // ISO date from the listing; absent = no counter
  status: v.union(v.literal("waiting"), v.literal("adopted"), v.literal("gone")),
  adoptedDetectedAt: v.optional(v.number()),
  hearts: v.number(), fosters: v.number(), // denormalized counters for fast cards
  featured: v.boolean(),                   // seeded wall
  createdAt: v.number(),
}).index("by_slug", ["slug"])
  .index("by_featured_and_status", ["featured", "status"])
  .index("by_status_and_availableSince", ["status", "availableSince"]),

intros: defineTable({
  dogId: v.optional(v.id("dogs")),
  jobId: v.id("jobs"),
  model: v.string(),
  sentences: v.array(v.object({
    text: v.string(),
    evidence: v.string(),
    kept: v.boolean(),
    reason: v.optional(v.string()),        // why it was removed (shown to the user)
    rule: v.optional(v.string()),          // machine id: "evidence_not_found" | "contradicts_goodWithCats" | …
  })),
  stats: v.object({ total: v.number(), kept: v.number(), removed: v.number() }),
}).index("by_jobId", ["jobId"]).index("by_dogId", ["dogId"]),

jobs: defineTable({
  url: v.string(),
  normalizedUrl: v.string(),
  source: v.union(v.literal("web"), v.literal("imessage"), v.literal("seed")),
  step: v.union(v.literal("queued"), v.literal("fetching"), v.literal("reading"),
                v.literal("writing"), v.literal("checking"), v.literal("ready"), v.literal("failed")),
  error: v.optional(v.string()),           // user-safe text only
  dogId: v.optional(v.id("dogs")),
  draftCount: v.number(),                  // sentences written so far (UI streams them)
  photonSpaceId: v.optional(v.string()),   // reply target when source = imessage
  workflowId: v.optional(v.string()),      // @convex-dev/workflow run driving this job
  createdAt: v.number(), updatedAt: v.number(),
}).index("by_normalizedUrl", ["normalizedUrl"]),

reactions: defineTable({
  dogId: v.id("dogs"),
  kind: v.union(v.literal("heart"), v.literal("foster")),
  actorHash: v.string(),                   // sha256(deviceId|spaceId+senderId + secret) — never raw ids
  via: v.union(v.literal("web"), v.literal("imessage")),
  createdAt: v.number(),
}).index("by_dog_and_actor_and_kind", ["dogId", "actorHash", "kind"]),

groupChats: defineTable({                  // Photon spaces that opted in (S1/S4)
  spaceHash: v.string(),
  spaceId: v.string(),                     // needed to send; never shown in UI
  dogOfTheDay: v.boolean(),
  lastSentDogId: v.optional(v.id("dogs")),
}).index("by_spaceHash", ["spaceHash"]),

shares: defineTable({ dogId: v.id("dogs"), spaceHash: v.string(), sentAt: v.number() })
  .index("by_dog", ["dogId"]),
```

## 2. Public functions (all with argument validators)

| Name | Type | Purpose |
|---|---|---|
| `dogs.listFeatured` | query | home wall: featured + waiting first, then adopted ("happy endings") |
| `dogs.getBySlug` | query | card page: dog + kept sentences + shelter + listing url + counts |
| `jobs.get` | query | live pipeline view: step, draft sentences (kept/removed as they're decided) |
| `dogs.submitUrl` | mutation | validate URL (http/https, not localhost/IP), rate-limit, dedupe (an existing ready dog → return its slug), insert a job, start the `ingestDog` workflow (`@convex-dev/workflow`) and store its id |
| `jobs.retry` | mutation | start a new workflow run for a failed job (rate-limited) |
| `reactions.react` | mutation | args `{ sessionId, dogId, kind }`; toggle heart/foster for `actorHash = sha256(sessionId + ACTOR_HASH_SECRET)`; update dog counters in the same transaction; rate-limited. `sessionId` comes from convex-helpers **sessions** (`useSessionId` on the client; see `node_modules/convex-helpers/README.md`, "Session tracking"), not a hand-rolled localStorage id |
| `proof.summary` | query | numbers for `/proof`: total intros, sentences, removed by rule, adopted count |

## 3. Internal functions

| Name | Type | Notes |
|---|---|---|
| `ingest.workflow.ingestDog` | workflow (`@convex-dev/workflow`) | durable steps: fetch (action, cached by `@convex-dev/action-cache`) → facts → write (action) → verify (mutation) → storePhoto (action) → publish (mutation); patches `jobs.step` after every step; network steps retry at most 2× |
| `ingest.firecrawl.fetch` | helper in Node action | see partners spec §2 |
| `ingest.anchor.fetch` | helper in Node action | fallback, see §3 |
| `writer.intro.write` | helper | LLM call; inserts draft sentences one at a time so the UI streams |
| `intros.applyVerification` | internalMutation | runs `lib/verify.ts`, writes kept/removed + reasons |
| `dogs.publish` | internalMutation | creates the dog, slug, stores the photo id |
| `media.storePhoto` | internalAction | downloads the listing photo (size cap 5 MB, image/* only) → `ctx.storage.store` |
| `adopted.checkAll` | internalAction | cron: re-fetch each waiting dog's listing at most once a day; the page says "adopted" → `adopted`; 404 / "no longer available" / missing from the Shelterluv list → `gone` (we don't claim an adoption we can't see) |
| `photon.inbound.handle` | internalAction | parse the webhook, route URL → job, "❤️"/"foster" → reaction |
| `photon.send.card` | internalAction | send the intro + card link to a space |
| `seed.run` | internalMutation | loads `tests/fixtures/listings/*.json` snapshots as featured dogs (idempotent) |

## 4. HTTP (`convex/http.ts`)
- `POST /photon/webhook`: mounted by `@photon-ai/convex` (`photon.registerRoutes(http)`). Standard Webhooks signature with `PHOTON_WEBHOOK_SECRET`; 401 on a bad signature or a timestamp more than 5 minutes off, 500 when the secret is unset; the message is stored before the 200, then `photon/inbound.handle` runs.
- `GET /og/:slug` (SHOULD): a small HTML page with OpenGraph tags (photo, "Biscuit — 412 days waiting") so links unfurl nicely in iMessage. Redirects humans to `PUBLIC_APP_URL/d/:slug`.

## 5. Crons (`convex/crons.ts`)
- `adopted-check`: daily at 14:00 UTC → `adopted.checkAll`.
- `dog-of-the-day` (S4): daily at 16:00 UTC, only for opted-in group chats.

## 6. Components (`convex/convex.config.ts`)
Install each one, read its `node_modules/@convex-dev/<name>/README.md`, then mount it with `app.use(...)`.
- `@convex-dev/workflow`: the ingest pipeline (durable steps, retries, status).
- `@convex-dev/action-cache`: Firecrawl/Anchor fetch results per normalized URL, TTL 24 h.
- `@convex-dev/rate-limiter`. Limits in `convex/lib/rateLimits.ts`:
  - `submitUrl`: 5 per hour per actor, 60 per hour global
  - `llmWrite`: 120 per day global (cost cap)
  - `react`: 30 per minute per actor
  - `photonInbound`: 20 per minute per space
- Not a component, but used: `convex-helpers` (sessions for anonymous reactions).
- Hearts and fosters are plain counter fields updated in the same mutation as the reaction (`what-to-use-when.md`: "one simple total"). Traffic is low; switch to `@convex-dev/sharded-counter` only if writes start conflicting.

## 7. Rules for every Convex file
- Validators on every public function's args. Never trust client ids. Derive `actorHash` on the server from a client-generated random device id plus a server secret.
- Indexes for every query filter. No `.filter()` on large tables.
- Node-only code in files that start with `"use node"`. Keep mutations and queries in the default runtime.
- Env only through typed `env` from `./_generated/server` (declared in `convex.config.ts`), never `process.env`.
- Use explicit table names on `ctx.db` (`ctx.db.get("dogs", id)`, `ctx.db.patch("jobs", id, …)`), bounded reads (`.take(n)` / `.paginate`), and no `.collect().length`.
- Queries never call `Date.now()`. `listFeatured` orders waiting dogs by `availableSince` ascending (oldest = longest wait) through the `by_featured_and_status` index plus an in-memory sort of at most 24 rows. The client computes the day number.
- Short top-of-file comment: what it does and which doc page it follows. The AI judge reads these.
- Errors: user-safe text in `jobs.error`. Full detail to Sentry, with URL host only, never full notes or ids.
