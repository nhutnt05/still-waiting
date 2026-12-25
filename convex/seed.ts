// Seed the home wall (docs/02 §3): the 6 featured P1 fixtures become listings WITHOUT a network
// fetch (fetchedVia "fixture"), then each one runs the real workflow from the writer step on, so
// the stored intros come from the real LLM + verifier. Idempotent: a listing that already has a
// dog, or a seed job still running, is skipped.
// Run: npx convex run seed:run
import { v } from "convex/values";
import { internal } from "./_generated/api";
import { internalMutation } from "./_generated/server";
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

type Fixture = {
  url: string;
  shelterName: string;
  notesText: string;
  rawFacts: Record<string, string | null | undefined>;
  photoUrl?: string | null;
  attributes: string[];
  source?: { shelterId: number; uniqueId: string };
};

export const FEATURED: Fixture[] = [brody, florence, jordan, marlene, kane, wookie];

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

export const run = internalMutation({
  args: {},
  returns: v.object({ started: v.number(), skipped: v.number() }),
  handler: async (ctx) => {
    let started = 0;
    let skipped = 0;
    for (const f of FEATURED) {
      const normalizedUrl = normalizeUrl(f.url);
      if (!normalizedUrl) continue;
      const prefix = f.source?.uniqueId.split("-A-")[0];
      const shelterId = await upsertShelter(ctx, {
        name: f.shelterName,
        domain: prefix ? `new.shelterluv.com/${prefix}` : new URL(f.url).hostname,
        shelterluvId: f.source?.shelterId,
      });

      let listing = await ctx.db
        .query("listings")
        .withIndex("by_normalizedUrl", (q) => q.eq("normalizedUrl", normalizedUrl))
        .first();
      if (listing) {
        const dog = await ctx.db
          .query("dogs")
          .withIndex("by_listingId", (q) => q.eq("listingId", listing!._id))
          .first();
        const running = await ctx.db
          .query("jobs")
          .withIndex("by_normalizedUrl", (q) => q.eq("normalizedUrl", normalizedUrl))
          .order("desc")
          .first();
        if (dog || (running && running.step !== "failed" && running.step !== "ready")) {
          skipped++;
          continue;
        }
      }

      const notes = stripContacts(f.notesText).text;
      const listingDoc = {
        url: f.url,
        normalizedUrl,
        shelterId,
        fetchedAt: Date.now(),
        fetchedVia: "fixture" as const,
        notesText: notes,
        rawFacts: cleanRawFacts(f.rawFacts),
        photoUrl: f.photoUrl ?? undefined,
        attributes: f.attributes,
        source: f.source
          ? { kind: "shelterluv" as const, shelterId: f.source.shelterId, uniqueId: f.source.uniqueId }
          : undefined,
      };
      const listingId = listing
        ? (await ctx.db.patch("listings", listing._id, listingDoc), listing._id)
        : await ctx.db.insert("listings", listingDoc);

      const now = Date.now();
      const jobId = await ctx.db.insert("jobs", {
        url: f.url,
        normalizedUrl,
        source: "seed",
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
      started++;
    }
    return { started, skipped };
  },
});
