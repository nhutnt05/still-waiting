// Reads and writes for the daily adoption check (docs/02 §3 `adopted.checkAll`).
// Default runtime: the "use node" action in adopted.ts calls these.
import { v } from "convex/values";
import { internalMutation, internalQuery } from "./_generated/server";

/** At most this many dogs per run; the rest wait for tomorrow's run. */
export const CHECK_BATCH = 40;

/** Waiting dogs not re-checked since `before` (ms), with what's needed to re-read the listing. */
export const dueForCheck = internalQuery({
  args: { before: v.number() },
  returns: v.array(
    v.object({
      dogId: v.id("dogs"),
      url: v.string(),
      shelterluv: v.union(v.object({ shelterId: v.number(), uniqueId: v.string() }), v.null()),
    }),
  ),
  handler: async (ctx, { before }) => {
    const waiting = await ctx.db
      .query("dogs")
      .withIndex("by_status_and_availableSince", (q) => q.eq("status", "waiting"))
      .take(500);
    const due = waiting.filter((d) => (d.lastCheckedAt ?? 0) < before).slice(0, CHECK_BATCH);
    const out = [];
    for (const dog of due) {
      const listing = await ctx.db.get("listings", dog.listingId);
      if (!listing) continue;
      out.push({
        dogId: dog._id,
        url: listing.url,
        shelterluv: listing.source
          ? { shelterId: listing.source.shelterId, uniqueId: listing.source.uniqueId }
          : null,
      });
    }
    return out;
  },
});

/** Records one re-check. Only a waiting dog changes; "adopted"/"gone" also stamp adoptedDetectedAt. */
export const markChecked = internalMutation({
  args: {
    dogId: v.id("dogs"),
    decision: v.union(v.literal("waiting"), v.literal("adopted"), v.literal("gone")),
    now: v.number(),
  },
  returns: v.null(),
  handler: async (ctx, { dogId, decision, now }) => {
    const dog = await ctx.db.get("dogs", dogId);
    if (!dog || dog.status !== "waiting") return null;
    if (decision === "waiting") {
      await ctx.db.patch("dogs", dogId, { lastCheckedAt: now });
    } else {
      await ctx.db.patch("dogs", dogId, { status: decision, adoptedDetectedAt: now, lastCheckedAt: now });
    }
    return null;
  },
});
