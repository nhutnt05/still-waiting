// "Or try one" chips on the home page (docs/04 §2.1): a real job on a real listing snapshot,
// skipping only the network fetch, so visitors see the writer stream and the verifier strike
// in a few seconds. Rate-limited like a paste; a run already in progress is reused.
import { v } from "convex/values";
import { env, mutation, query } from "./_generated/server";
import { hashActor } from "./lib/actor";
import { normalizeUrl } from "./lib/normalize";
import { rateLimiter } from "./lib/rateLimits";
import { SAMPLES, startFixtureJob, upsertFixtureListing } from "./fixtures";

const sampleKey = v.union(v.literal("candle"), v.literal("comet"), v.literal("wallet"));

/** Chip labels: name and shelter, straight from the snapshot. */
export const list = query({
  args: {},
  handler: async () =>
    (Object.keys(SAMPLES) as Array<keyof typeof SAMPLES>).map((key) => ({
      key,
      name: SAMPLES[key].rawFacts.name ?? key,
      shelterName: SAMPLES[key].shelterName,
    })),
});

export const trySample = mutation({
  args: { key: sampleKey, sessionId: v.optional(v.string()) },
  handler: async (ctx, { key, sessionId }) => {
    const f = SAMPLES[key];
    const normalizedUrl = normalizeUrl(f.url) ?? f.url;
    const latest = await ctx.db
      .query("jobs")
      .withIndex("by_normalizedUrl", (q) => q.eq("normalizedUrl", normalizedUrl))
      .order("desc")
      .first();
    if (latest && latest.step !== "ready" && latest.step !== "failed") return { jobId: latest._id };

    const actor = await hashActor(sessionId ?? "anonymous", env.ACTOR_HASH_SECRET);
    await rateLimiter.limit(ctx, "submitUrlPerActor", { key: actor, throws: true });
    await rateLimiter.limit(ctx, "submitUrlGlobal", { throws: true });

    const listingId = await upsertFixtureListing(ctx, f);
    return { jobId: await startFixtureJob(ctx, f, listingId, "web") };
  },
});
