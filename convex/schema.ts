// Still Waiting — data model (docs/02_CONVEX_BACKEND_SPEC.md §1).
//
// Flow: a shelter adoption URL becomes a `jobs` row, the ingest workflow fetches it into
// `listings` (the source of truth for the verifier), turns it into a `dogs` row with typed
// facts, and writes an `intros` row where every first-person sentence carries its evidence
// and a kept/removed verdict from convex/lib/verify.ts.
//
// Tables:
// - shelters   — one per shelter (name, domain, timezone for the days-waiting counter).
// - listings   — one fetched adoption page: the staff notes exactly as fetched, the raw
//                extractor output (typed, never v.any()), the shelter's own attribute tags.
// - dogs       — the public card: deterministic facts (lib/facts.ts), availableSince
//                (ISO date, absent = no counter), status, denormalized heart/foster counts.
// - intros     — the dog's first-person intro; each sentence keeps its evidence quote and
//                the verifier's verdict, so removed sentences can be shown struck through.
// - jobs       — live pipeline state for one submitted URL (the UI subscribes to it).
// - reactions  — anonymous hearts / "I'd foster" taps, keyed by a salted hash, never raw ids.
// - groupChats — Photon iMessage spaces that opted in to "dog of the day".
// - shares     — which dog was sent to which space (no repeats).
import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

/** Tri-state fact: the shelter said yes, said no, or did not say. Never guessed. */
export const tri = v.union(v.literal("yes"), v.literal("no"), v.literal("unknown"));

export const energy = v.union(
  v.literal("low"),
  v.literal("medium"),
  v.literal("high"),
  v.literal("unknown"),
);

/** Extractor output kept for audit. Every field optional text, as the page said it. */
export const rawFacts = v.object({
  name: v.optional(v.string()),
  shelterName: v.optional(v.string()),
  photoUrl: v.optional(v.string()),
  ageText: v.optional(v.string()),
  sex: v.optional(v.string()),
  weightText: v.optional(v.string()),
  breed: v.optional(v.string()),
  goodWithKids: v.optional(v.string()),
  goodWithCats: v.optional(v.string()),
  goodWithDogs: v.optional(v.string()),
  houseTrained: v.optional(v.string()),
  energy: v.optional(v.string()),
  specialNeeds: v.optional(v.string()),
  availableSinceText: v.optional(v.string()),
  intakeDateText: v.optional(v.string()),
  adoptionStatusText: v.optional(v.string()),
});

/** Structured facts the verifier checks sentences against (built by lib/facts.ts). */
export const facts = v.object({
  ageYears: v.optional(v.number()),
  sex: v.optional(v.union(v.literal("male"), v.literal("female"))),
  weightLbs: v.optional(v.number()),
  breed: v.optional(v.string()),
  goodWithKids: tri,
  goodWithCats: tri,
  goodWithDogs: tri,
  houseTrained: tri,
  energy,
  specialNeeds: v.optional(v.string()),
});

export const fetchedVia = v.union(
  v.literal("firecrawl"),
  v.literal("anchorbrowser"),
  v.literal("fixture"),
);

export const jobStep = v.union(
  v.literal("queued"),
  v.literal("fetching"),
  v.literal("reading"),
  v.literal("writing"),
  v.literal("checking"),
  v.literal("ready"),
  v.literal("failed"),
);

export default defineSchema({
  shelters: defineTable({
    name: v.string(),
    domain: v.string(), // e.g. "examplehumane.org" or "new.shelterluv.com/DDAR"
    city: v.optional(v.string()),
    timezone: v.optional(v.string()), // IANA zone for the day counter
    shelterluvId: v.optional(v.number()), // window.shelterId on Shelterluv pages
  })
    .index("by_domain", ["domain"])
    .index("by_shelterluvId", ["shelterluvId"]),

  listings: defineTable({
    url: v.string(), // original adoption page
    normalizedUrl: v.string(), // lib/normalize.ts normalizeUrl()
    shelterId: v.id("shelters"),
    fetchedAt: v.number(),
    fetchedVia,
    notesText: v.string(), // staff notes exactly as fetched: the verifier's source of truth
    rawFacts,
    photoUrl: v.optional(v.string()),
    photoStorageId: v.optional(v.id("_storage")),
    photoOptimized: v.optional(v.boolean()), // photos.optimize re-encoded it (WebP, ≤ 900 px wide)
    httpStatus: v.optional(v.number()),
    attributes: v.array(v.string()), // shelter's own tags, e.g. "No cats", "Single Dog Home"
    source: v.optional(
      v.object({
        kind: v.literal("shelterluv"), // date + status from the public listing endpoint (docs/03 §2b)
        shelterId: v.number(),
        uniqueId: v.string(),
      }),
    ),
  }).index("by_normalizedUrl", ["normalizedUrl"]),

  dogs: defineTable({
    slug: v.string(), // lib/slug.ts, e.g. "brody-1397d-x7k2"
    listingId: v.id("listings"),
    shelterId: v.id("shelters"),
    name: v.string(),
    facts,
    availableSince: v.optional(v.string()), // ISO date (YYYY-MM-DD); absent = no counter, never guessed
    status: v.union(v.literal("waiting"), v.literal("adopted"), v.literal("gone")),
    adoptedDetectedAt: v.optional(v.number()), // when the daily check saw it leave (adopted or gone)
    lastCheckedAt: v.optional(v.number()), // last daily re-check of the listing (adopted.checkAll)
    hearts: v.number(), // denormalized: updated in the same mutation as the reaction
    fosters: v.number(),
    featured: v.boolean(), // seeded wall on the home page
    createdAt: v.number(),
  })
    .index("by_slug", ["slug"])
    .index("by_listingId", ["listingId"])
    .index("by_featured_and_status", ["featured", "status"])
    .index("by_status_and_availableSince", ["status", "availableSince"]),

  intros: defineTable({
    dogId: v.optional(v.id("dogs")), // set when the dog is published
    jobId: v.id("jobs"),
    model: v.string(), // LLM model id, or "facts-only" for the deterministic fallback
    sentences: v.array(
      v.object({
        text: v.string(),
        evidence: v.string(), // quote the LLM claims supports the sentence
        kept: v.optional(v.boolean()), // undefined while drafting, then the verifier's verdict
        reason: v.optional(v.string()), // user-facing reason it was removed
        rule: v.optional(v.string()), // machine id, e.g. "evidence_not_found", "contradicts_goodWithCats"
      }),
    ),
    stats: v.object({ total: v.number(), kept: v.number(), removed: v.number() }),
    status: v.union(v.literal("drafting"), v.literal("verified")),
    fallback: v.boolean(), // true when < 2 sentences survived and the facts-only template is shown
    published: v.array(v.string()), // what the card shows: kept sentences or the fallback template
  })
    .index("by_jobId", ["jobId"])
    .index("by_dogId", ["dogId"]),

  jobs: defineTable({
    url: v.string(),
    normalizedUrl: v.string(),
    source: v.union(v.literal("web"), v.literal("imessage"), v.literal("seed")),
    step: jobStep,
    error: v.optional(v.string()), // user-safe text only; detail goes to Sentry
    dogId: v.optional(v.id("dogs")),
    listingId: v.optional(v.id("listings")),
    via: v.optional(fetchedVia), // which fetcher is running / ran ("Trying a real browser…")
    draftCount: v.number(), // sentences written so far (the UI streams them)
    photonSpaceId: v.optional(v.string()), // reply target when source = imessage; never shown
    workflowId: v.optional(v.string()), // @convex-dev/workflow run driving this job
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_normalizedUrl", ["normalizedUrl"]),

  reactions: defineTable({
    dogId: v.id("dogs"),
    kind: v.union(v.literal("heart"), v.literal("foster")),
    actorHash: v.string(), // sha256(sessionId | spaceId+senderId, ACTOR_HASH_SECRET), never raw ids
    via: v.union(v.literal("web"), v.literal("imessage")),
    createdAt: v.number(),
  }).index("by_dog_and_actor_and_kind", ["dogId", "actorHash", "kind"]),

  groupChats: defineTable({
    spaceHash: v.string(),
    spaceId: v.string(), // needed to send; never shown in the UI or logs
    dogOfTheDay: v.boolean(),
    lastSentDogId: v.optional(v.id("dogs")),
  }).index("by_spaceHash", ["spaceHash"]),

  shares: defineTable({
    dogId: v.id("dogs"),
    spaceHash: v.string(),
    sentAt: v.number(),
  })
    .index("by_dog", ["dogId"])
    .index("by_spaceHash_and_dog", ["spaceHash", "dogId"])
    .index("by_spaceHash_and_sentAt", ["spaceHash", "sentAt"]),

  // "Who has waited longest here?": one scan of a whole shelter's Shelterluv list. Only the top
  // dogs are kept; the top three get intros through the normal pipeline (jobId links them).
  shelterScans: defineTable({
    url: v.string(),
    normalizedUrl: v.string(),
    status: v.union(v.literal("scanning"), v.literal("ready"), v.literal("failed")),
    error: v.optional(v.string()), // user-safe text only
    via: v.optional(v.union(v.literal("url"), v.literal("page"), v.literal("firecrawl"))),
    shelterluvId: v.optional(v.number()),
    shelterName: v.optional(v.string()),
    totalDogs: v.optional(v.number()),
    dogs: v.array(
      v.object({
        uniqueId: v.string(),
        name: v.string(),
        intakeDate: v.string(), // YYYY-MM-DD; the browser counts the days
        url: v.string(),
        photoUrl: v.optional(v.string()),
        breed: v.optional(v.string()),
        sex: v.optional(v.string()),
        jobId: v.optional(v.id("jobs")),
      }),
    ),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_normalizedUrl", ["normalizedUrl"]),
});
