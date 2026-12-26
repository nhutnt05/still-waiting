// Fixture listings (real P1 snapshots in tests/fixtures/listings/) turned into listing rows
// without any network fetch (fetchedVia "fixture"). Used by seed.run (the home wall) and
// samples.trySample (the "or try one" chips). Both still run the real writer + verifier.
import type { Id } from "./_generated/dataModel";
import type { MutationCtx } from "./_generated/server";
import { internal } from "./_generated/api";
import { stripContacts } from "./lib/contacts";
import { normalizeUrl } from "./lib/normalize";
import { upsertShelter } from "./ingest/store";
import { workflow } from "./ingest/workflow";
import brody from "../tests/fixtures/listings/brody-new-shelterluv-com.json";
import florence from "../tests/fixtures/listings/florence-flora-new-shelterluv-com.json";
import jordan from "../tests/fixtures/listings/jordan-new-shelterluv-com.json";
import marlene from "../tests/fixtures/listings/marlene-new-shelterluv-com.json";
import kane from "../tests/fixtures/listings/kane-new-shelterluv-com.json";
import wookie from "../tests/fixtures/listings/wookie-new-shelterluv-com.json";
import candle from "../tests/fixtures/listings/scented-candle-new-shelterluv-com.json";
import comet from "../tests/fixtures/listings/comet-new-shelterluv-com.json";
import wallet from "../tests/fixtures/listings/wallet-new-shelterluv-com.json";

export type Fixture = {
  url: string;
  shelterName: string;
  notesText: string;
  rawFacts: Record<string, string | null | undefined>;
  photoUrl?: string | null;
  attributes: string[];
  source?: { shelterId: number; uniqueId: string };
};

/** The seeded home wall. */
export const FEATURED: Fixture[] = [brody, florence, jordan, marlene, kane, wookie];

/** The three "or try one" chips on the home page. Chosen from listings where the eval run
 * (eval/results.json) struck a sentence against the shelter's record (cats, other dogs, a promise
 * about the adopter), so a visitor is likely to watch the check remove something. */
export const SAMPLES = { candle, comet, wallet } satisfies Record<string, Fixture>;
export type SampleKey = keyof typeof SAMPLES;

const RAW_FACT_KEYS = [
  "name", "shelterName", "photoUrl", "ageText", "sex", "weightText", "breed", "goodWithKids",
  "goodWithCats", "goodWithDogs", "houseTrained", "energy", "specialNeeds", "availableSinceText",
  "intakeDateText", "adoptionStatusText",
] as const;

function cleanRawFacts(raw: Fixture["rawFacts"]) {
  const out: Partial<Record<(typeof RAW_FACT_KEYS)[number], string>> = {};
  for (const key of RAW_FACT_KEYS) {
    const value = raw[key];
    if (typeof value === "string" && value.trim().length > 0) out[key] = value.trim();
  }
  return out;
}

/** Inserts or refreshes the listing for a fixture. */
export async function upsertFixtureListing(ctx: MutationCtx, f: Fixture): Promise<Id<"listings">> {
  const normalizedUrl = normalizeUrl(f.url) ?? f.url;
  const prefix = f.source?.uniqueId.split("-A-")[0];
  const shelterId = await upsertShelter(ctx, {
    name: f.shelterName,
    domain: prefix ? `new.shelterluv.com/${prefix}` : new URL(f.url).hostname,
    shelterluvId: f.source?.shelterId,
  });
  const existing = await ctx.db
    .query("listings")
    .withIndex("by_normalizedUrl", (q) => q.eq("normalizedUrl", normalizedUrl))
    .first();
  const doc = {
    url: f.url,
    normalizedUrl,
    shelterId,
    fetchedAt: Date.now(),
    fetchedVia: "fixture" as const,
    notesText: stripContacts(f.notesText).text,
    rawFacts: cleanRawFacts(f.rawFacts),
    photoUrl: f.photoUrl ?? undefined,
    attributes: f.attributes,
    source: f.source
      ? { kind: "shelterluv" as const, shelterId: f.source.shelterId, uniqueId: f.source.uniqueId }
      : undefined,
  };
  if (existing) {
    await ctx.db.patch("listings", existing._id, doc);
    return existing._id;
  }
  return await ctx.db.insert("listings", doc);
}

/** A job for a fixture listing; the workflow starts at the writer step. */
export async function startFixtureJob(
  ctx: MutationCtx,
  f: Fixture,
  listingId: Id<"listings">,
  source: "seed" | "web",
): Promise<Id<"jobs">> {
  const now = Date.now();
  const jobId = await ctx.db.insert("jobs", {
    url: f.url,
    normalizedUrl: normalizeUrl(f.url) ?? f.url,
    source,
    step: "queued",
    listingId,
    via: "fixture",
    draftCount: 0,
    createdAt: now,
    updatedAt: now,
  });
  const workflowId = await workflow.start(
    ctx,
    internal.ingest.workflow.ingestDog,
    { jobId, url: f.url, listingId },
    { onComplete: internal.jobs.onIngestComplete, context: { jobId } },
  );
  await ctx.db.patch("jobs", jobId, { workflowId });
  return jobId;
}
