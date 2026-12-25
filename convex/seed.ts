// Seed the home wall (docs/02 §3): the 6 featured fixtures become listings WITHOUT a network
// fetch, then each runs the real workflow from the writer step on (real LLM + verifier).
// Idempotent: a listing that already has a dog, or a run still in progress, is skipped.
// Run: npx convex run seed:run
import { v } from "convex/values";
import { internalMutation } from "./_generated/server";
import { normalizeUrl } from "./lib/normalize";
import { FEATURED, startFixtureJob, upsertFixtureListing } from "./fixtures";

export const run = internalMutation({
  args: {},
  returns: v.object({ started: v.number(), skipped: v.number() }),
  handler: async (ctx) => {
    let started = 0;
    let skipped = 0;
    for (const f of FEATURED) {
      const normalizedUrl = normalizeUrl(f.url);
      if (!normalizedUrl) continue;
      const listing = await ctx.db
        .query("listings")
        .withIndex("by_normalizedUrl", (q) => q.eq("normalizedUrl", normalizedUrl))
        .first();
      if (listing) {
        const dog = await ctx.db
          .query("dogs")
          .withIndex("by_listingId", (q) => q.eq("listingId", listing._id))
          .first();
        const latest = await ctx.db
          .query("jobs")
          .withIndex("by_normalizedUrl", (q) => q.eq("normalizedUrl", normalizedUrl))
          .order("desc")
          .first();
        if (dog || (latest && latest.step !== "failed" && latest.step !== "ready")) {
          skipped++;
          continue;
        }
      }
      const listingId = await upsertFixtureListing(ctx, f);
      await startFixtureJob(ctx, f, listingId, "seed");
      started++;
    }
    return { started, skipped };
  },
});
