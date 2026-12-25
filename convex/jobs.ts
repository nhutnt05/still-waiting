// Pipeline jobs (docs/02 §2–3): the live view subscribes to `jobs.get`; workflow steps patch
// the row through the internal mutations below. User-safe error text only.
import { vResultValidator, vWorkflowId } from "@convex-dev/workflow";
import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import { env, internalMutation, mutation, query } from "./_generated/server";
import { fetchedVia, jobStep } from "./schema";
import { hashActor } from "./lib/actor";
import { rateLimiter } from "./lib/rateLimits";
import { workflow } from "./ingest/workflow";
import { factsForListing } from "./intros";
import { sendText } from "./photon/send";

export const FAILED_MESSAGE =
  "We couldn't read that page. It may be private or not an adoption listing. Try again or paste another link.";

/** Public: step, draft sentences with verdicts as they are decided, and the slug once ready. */
export const get = query({
  args: { jobId: v.id("jobs") },
  handler: async (ctx, { jobId }) => {
    const job = await ctx.db.get("jobs", jobId);
    if (!job) return null;
    const intro = await ctx.db
      .query("intros")
      .withIndex("by_jobId", (q) => q.eq("jobId", jobId))
      .first();
    const dog = job.dogId ? await ctx.db.get("dogs", job.dogId) : null;
    const listing = job.listingId ? await ctx.db.get("listings", job.listingId) : null;
    const shelter = listing ? await ctx.db.get("shelters", listing.shelterId) : null;
    const photoUrl = listing?.photoStorageId
      ? await ctx.storage.getUrl(listing.photoStorageId)
      : (listing?.photoUrl ?? null);
    return {
      _id: job._id,
      step: job.step,
      via: job.via,
      error: job.error,
      source: job.source,
      name: listing?.rawFacts.name ?? null,
      photoUrl,
      shelterName: shelter?.name ?? null,
      timezone: shelter?.timezone ?? null,
      availableSince: listing ? (factsForListing(listing).availableSince ?? null) : null,
      slug: dog?.slug ?? null,
      sentences: intro?.sentences ?? [],
      stats: intro?.status === "verified" ? intro.stats : null,
      fallback: intro?.fallback ?? false,
    };
  },
});

/** Public: start a new workflow run for a failed job (rate-limited like a new submission). */
export const retry = mutation({
  args: { jobId: v.id("jobs"), sessionId: v.optional(v.string()) },
  handler: async (ctx, { jobId, sessionId }) => {
    const job = await ctx.db.get("jobs", jobId);
    if (!job) throw new ConvexError("That job no longer exists.");
    if (job.step !== "failed") return { jobId };
    const actor = await hashActor(sessionId ?? "anonymous", env.ACTOR_HASH_SECRET);
    await rateLimiter.limit(ctx, "submitUrlPerActor", { key: actor, throws: true });
    await rateLimiter.limit(ctx, "submitUrlGlobal", { throws: true });
    const workflowId = await workflow.start(
      ctx,
      internal.ingest.workflow.ingestDog,
      { jobId, url: job.url, listingId: job.via === "fixture" ? job.listingId : undefined },
      { onComplete: internal.jobs.onIngestComplete, context: { jobId } },
    );
    await ctx.db.patch("jobs", jobId, {
      step: "queued",
      error: undefined,
      draftCount: 0,
      workflowId,
      updatedAt: Date.now(),
    });
    return { jobId };
  },
});

export const setStep = internalMutation({
  args: { jobId: v.id("jobs"), step: jobStep, listingId: v.optional(v.id("listings")) },
  handler: async (ctx, { jobId, step, listingId }) => {
    await ctx.db.patch("jobs", jobId, {
      step,
      ...(listingId ? { listingId } : {}),
      updatedAt: Date.now(),
    });
  },
});

export const setVia = internalMutation({
  args: { jobId: v.id("jobs"), via: fetchedVia },
  handler: async (ctx, { jobId, via }) => {
    await ctx.db.patch("jobs", jobId, { via, updatedAt: Date.now() });
  },
});

/** Workflow onComplete: a final failure marks the job failed with user-safe text. */
export const onIngestComplete = internalMutation({
  args: { workflowId: vWorkflowId, result: vResultValidator, context: v.object({ jobId: v.id("jobs") }) },
  handler: async (ctx, { result, context }) => {
    const job = await ctx.db.get("jobs", context.jobId);
    if (!job) return;
    if (result.kind === "success") return;
    console.error(`ingest ${result.kind} for job ${context.jobId}${result.kind === "failed" ? `: ${result.error.slice(0, 200)}` : ""}`);
    await ctx.db.patch("jobs", context.jobId, {
      step: "failed",
      error: FAILED_MESSAGE,
      updatedAt: Date.now(),
    });
    // Asked for over iMessage: say so there too, in the same user-safe words.
    if (job.photonSpaceId) await sendText(ctx, job.photonSpaceId, FAILED_MESSAGE);
  },
});
