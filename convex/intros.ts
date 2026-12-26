// Intro drafts and the verification step (docs/02 §3). The writer appends draft sentences one
// at a time so the UI streams them; applyVerification runs convex/lib/verify.ts, a pure function,
// and stores kept/removed + human reasons, or the facts-only fallback.
import { v } from "convex/values";
import { internalMutation, internalQuery } from "./_generated/server";
import type { Doc } from "./_generated/dataModel";
import { buildFacts } from "./lib/facts";
import { daysWaiting } from "./lib/days";
import { verifyIntro } from "./lib/verify";

export function factsForListing(listing: Doc<"listings">) {
  return buildFacts({ rawFacts: listing.rawFacts, attributes: listing.attributes });
}

/** Writer input. Days are computed by the caller (queries never read the clock). */
export const getWriteInput = internalQuery({
  args: { listingId: v.id("listings") },
  handler: async (ctx, { listingId }) => {
    const listing = await ctx.db.get("listings", listingId);
    if (!listing) throw new Error("listing not found");
    const shelter = await ctx.db.get("shelters", listing.shelterId);
    const { facts, availableSince } = factsForListing(listing);
    return {
      name: listing.rawFacts.name ?? "this dog",
      facts,
      notesText: listing.notesText,
      availableSince: availableSince ?? null,
      timezone: shelter?.timezone ?? null,
    };
  },
});

/** Creates (or resets) the job's intro before the writer streams sentences into it. */
export const startDraft = internalMutation({
  args: { jobId: v.id("jobs"), model: v.string() },
  handler: async (ctx, { jobId, model }) => {
    const empty = {
      model,
      sentences: [],
      stats: { total: 0, kept: 0, removed: 0 },
      status: "drafting" as const,
      fallback: false,
      published: [],
    };
    const existing = await ctx.db
      .query("intros")
      .withIndex("by_jobId", (q) => q.eq("jobId", jobId))
      .first();
    if (existing) await ctx.db.patch("intros", existing._id, empty);
    else await ctx.db.insert("intros", { jobId, ...empty });
    await ctx.db.patch("jobs", jobId, { draftCount: 0, updatedAt: Date.now() });
  },
});

export const appendDraft = internalMutation({
  args: { jobId: v.id("jobs"), text: v.string(), evidence: v.string() },
  handler: async (ctx, { jobId, text, evidence }) => {
    const intro = await ctx.db
      .query("intros")
      .withIndex("by_jobId", (q) => q.eq("jobId", jobId))
      .first();
    if (!intro) throw new Error("startDraft first");
    const sentences = [...intro.sentences, { text, evidence }];
    await ctx.db.patch("intros", intro._id, { sentences });
    await ctx.db.patch("jobs", jobId, { draftCount: sentences.length, updatedAt: Date.now() });
  },
});

export const applyVerification = internalMutation({
  args: { jobId: v.id("jobs"), listingId: v.id("listings") },
  handler: async (ctx, { jobId, listingId }) => {
    await ctx.db.patch("jobs", jobId, { step: "checking", updatedAt: Date.now() });
    const listing = await ctx.db.get("listings", listingId);
    if (!listing) throw new Error("listing not found");
    const intro = await ctx.db
      .query("intros")
      .withIndex("by_jobId", (q) => q.eq("jobId", jobId))
      .first();
    if (!intro) throw new Error("no intro to verify");
    const shelter = await ctx.db.get("shelters", listing.shelterId);
    const { facts, availableSince } = factsForListing(listing);
    const result = verifyIntro({
      sentences: intro.sentences.map(({ text, evidence }) => ({ text, evidence })),
      notesText: listing.notesText,
      facts,
      name: listing.rawFacts.name ?? "this dog",
      days: daysWaiting(availableSince, Date.now(), shelter?.timezone),
    });
    await ctx.db.patch("intros", intro._id, {
      sentences: result.sentences,
      stats: result.stats,
      status: "verified",
      fallback: result.fallback,
      published: result.published,
    });
  },
});

/**
 * Re-run the current verifier on a dog's stored draft, after a fix to convex/lib/verify.ts. Same
 * pure check as applyVerification on the same sentences and evidence; no LLM call, nothing new is
 * written by the model. Internal only: `npx convex run intros:reverify '{"slug":"..."}'`.
 */
export const reverify = internalMutation({
  args: { slug: v.string() },
  returns: v.object({ before: v.number(), after: v.number() }),
  handler: async (ctx, { slug }) => {
    const dog = await ctx.db
      .query("dogs")
      .withIndex("by_slug", (q) => q.eq("slug", slug))
      .unique();
    if (!dog) throw new Error("no dog with that slug");
    const intro = await ctx.db
      .query("intros")
      .withIndex("by_dogId", (q) => q.eq("dogId", dog._id))
      .first();
    const listing = await ctx.db.get("listings", dog.listingId);
    if (!intro || !listing) throw new Error("dog has no intro or listing");
    const shelter = await ctx.db.get("shelters", listing.shelterId);
    const { facts, availableSince } = factsForListing(listing);
    const result = verifyIntro({
      sentences: intro.sentences.map(({ text, evidence }) => ({ text, evidence })),
      notesText: listing.notesText,
      facts,
      name: listing.rawFacts.name ?? "this dog",
      days: daysWaiting(availableSince, Date.now(), shelter?.timezone),
    });
    await ctx.db.patch("intros", intro._id, {
      sentences: result.sentences,
      stats: result.stats,
      fallback: result.fallback,
      published: result.published,
    });
    return { before: intro.stats.removed, after: result.stats.removed };
  },
});
