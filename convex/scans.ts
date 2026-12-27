// Whole-shelter scans: "Who has waited longest here?" (docs/00 extension, Build Break week 2).
// start → (action) ingest/shelterScan.run → finish, which starts intros for the top three through
// the same pipeline as a paste. The ranking is plain code; days are counted in the browser.
import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { env, internalMutation, internalQuery, mutation, query, type MutationCtx } from "./_generated/server";
import { startSubmission } from "./dogs";
import { hashActor } from "./lib/actor";
import { normalizeUrl } from "./lib/normalize";
import { rateLimiter } from "./lib/rateLimits";

const HOUR_MS = 60 * 60 * 1000;
export const AUTO_INTROS = 3;

const scanDog = v.object({
  uniqueId: v.string(),
  name: v.string(),
  intakeDate: v.string(),
  url: v.string(),
  photoUrl: v.optional(v.string()),
  breed: v.optional(v.string()),
  sex: v.optional(v.string()),
});

/** Public: scan a shelter's page. A scan of the same page in the last 6 hours is reused. */
export const start = mutation({
  args: { url: v.string(), sessionId: v.optional(v.string()) },
  returns: v.object({ scanId: v.id("shelterScans") }),
  handler: async (ctx, { url, sessionId }) => {
    const normalizedUrl = normalizeUrl(url);
    if (!normalizedUrl) {
      throw new ConvexError("Paste a public shelter page link that starts with http or https.");
    }
    const recent = await ctx.db
      .query("shelterScans")
      .withIndex("by_normalizedUrl", (q) => q.eq("normalizedUrl", normalizedUrl))
      .order("desc")
      .first();
    if (recent && recent.status !== "failed" && recent.createdAt > Date.now() - 6 * HOUR_MS) {
      return { scanId: recent._id };
    }
    const actor = await hashActor(`web:${sessionId ?? "anonymous"}`, env.ACTOR_HASH_SECRET);
    const perActor = await rateLimiter.limit(ctx, "scanPerActor", { key: actor });
    const global = await rateLimiter.limit(ctx, "scanGlobal");
    if (!perActor.ok || !global.ok) {
      throw new ConvexError("Lots of shelters are being checked right now. Please try again in a few minutes.");
    }
    const now = Date.now();
    const scanId = await ctx.db.insert("shelterScans", {
      url: url.trim(),
      normalizedUrl,
      status: "scanning",
      dogs: [],
      createdAt: now,
      updatedAt: now,
    });
    await ctx.scheduler.runAfter(0, internal.ingest.shelterScan.run, { scanId, url: url.trim() });
    return { scanId };
  },
});

export const fail = internalMutation({
  args: { scanId: v.id("shelterScans"), error: v.string() },
  returns: v.null(),
  handler: async (ctx, { scanId, error }) => {
    await ctx.db.patch("shelterScans", scanId, { status: "failed", error, updatedAt: Date.now() });
    return null;
  },
});

/** Saves the ranking and starts intros for the longest-waiting dogs (deduped like any paste). */
export const finish = internalMutation({
  args: {
    scanId: v.id("shelterScans"),
    via: v.union(v.literal("url"), v.literal("page"), v.literal("firecrawl")),
    shelterluvId: v.number(),
    shelterName: v.optional(v.string()),
    totalDogs: v.number(),
    dogs: v.array(scanDog),
  },
  returns: v.null(),
  handler: async (ctx, { scanId, dogs, ...rest }) => {
    const withJobs: Array<(typeof dogs)[number] & { jobId?: Id<"jobs"> }> = [];
    for (const [i, dog] of dogs.entries()) {
      const jobId = i < AUTO_INTROS ? await introduce(ctx, dog.url, `scan:${scanId}`) : undefined;
      withJobs.push(jobId ? { ...dog, jobId } : dog);
    }
    await ctx.db.patch("shelterScans", scanId, {
      ...rest,
      status: "ready",
      dogs: withJobs,
      updatedAt: Date.now(),
    });
    return null;
  },
});

/** The normal paste path for one dog; a rate limit or bad page leaves the dog without an intro. */
async function introduce(ctx: MutationCtx, url: string, actorKey: string): Promise<Id<"jobs"> | undefined> {
  try {
    const { jobId } = await startSubmission(ctx, { url, actorKey, source: "web" });
    return jobId ?? undefined;
  } catch (e) {
    if (e instanceof ConvexError) return undefined;
    throw e;
  }
}

/** Public: introduce one more dog from a scan (the visitor's own rate limit applies). */
export const introduceDog = mutation({
  args: { scanId: v.id("shelterScans"), uniqueId: v.string(), sessionId: v.optional(v.string()) },
  returns: v.object({ jobId: v.union(v.id("jobs"), v.null()) }),
  handler: async (ctx, { scanId, uniqueId, sessionId }) => {
    const scan = await ctx.db.get("shelterScans", scanId);
    const dog = scan?.dogs.find((d) => d.uniqueId === uniqueId);
    if (!scan || !dog) throw new ConvexError("That dog is no longer on this list.");
    if (dog.jobId) return { jobId: dog.jobId };
    const { jobId } = await startSubmission(ctx, {
      url: dog.url,
      actorKey: `web:${sessionId ?? "anonymous"}`,
      source: "web",
    });
    if (jobId) {
      await ctx.db.patch("shelterScans", scanId, {
        dogs: scan.dogs.map((d) => (d.uniqueId === uniqueId ? { ...d, jobId } : d)),
        updatedAt: Date.now(),
      });
    }
    return { jobId };
  },
});

/** Public: the scan with each linked intro's step and card slug. At most 12 dogs, so bounded. */
export const get = query({
  args: { scanId: v.id("shelterScans") },
  handler: async (ctx, { scanId }) => {
    const scan = await ctx.db.get("shelterScans", scanId);
    if (!scan) return null;
    const dogs = await Promise.all(
      scan.dogs.map(async (d) => {
        const job = d.jobId ? await ctx.db.get("jobs", d.jobId) : null;
        const card = job?.dogId ? await ctx.db.get("dogs", job.dogId) : null;
        return {
          uniqueId: d.uniqueId,
          name: d.name,
          intakeDate: d.intakeDate,
          url: d.url,
          photoUrl: d.photoUrl ?? null,
          breed: d.breed ?? null,
          sex: d.sex ?? null,
          jobId: d.jobId ?? null,
          step: job?.step ?? null,
          slug: card?.slug ?? null,
        };
      }),
    );
    return {
      _id: scan._id,
      status: scan.status,
      error: scan.error ?? null,
      via: scan.via ?? null,
      shelterName: scan.shelterName ?? null,
      totalDogs: scan.totalDogs ?? null,
      dogs,
    };
  },
});

/** The share page (convex/http.ts GET /shelter-og/:scanId): a ready scan's name, count and ranking. */
export const ogById = internalQuery({
  args: { scanId: v.string() },
  handler: async (ctx, { scanId }) => {
    const id = ctx.db.normalizeId("shelterScans", scanId);
    const scan = id ? await ctx.db.get("shelterScans", id) : null;
    if (!scan || scan.status !== "ready") return null;
    return {
      shelterName: scan.shelterName ?? null,
      totalDogs: scan.totalDogs ?? null,
      dogs: scan.dogs.map((d) => ({ name: d.name, intakeDate: d.intakeDate, photoUrl: d.photoUrl ?? null })),
    };
  },
});
