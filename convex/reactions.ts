// Anonymous reactions (docs/02 §2 `reactions.react`): a heart or "I could foster" per visitor.
// The visitor is a convex-helpers session id (README "Session tracking": `SessionProvider` on the
// client, `vSessionId` on the server). We never store it: actorHash = sha256(sessionId | secret).
// Dog counters are plain fields updated in the same mutation (what-to-use-when.md: "one simple total").
import { ConvexError, v } from "convex/values";
import { vSessionId } from "convex-helpers/server/sessions";
import type { Doc } from "./_generated/dataModel";
import { env, mutation, query, type MutationCtx } from "./_generated/server";
import { hashActor } from "./lib/actor";
import { rateLimiter } from "./lib/rateLimits";

const kind = v.union(v.literal("heart"), v.literal("foster"));

export type ReactionKind = "heart" | "foster";

/**
 * Toggle one reaction for an already-hashed actor and update the dog's counter in the same
 * transaction. Shared by the web card and iMessage replies.
 */
export async function toggleReaction(
  ctx: MutationCtx,
  dog: Doc<"dogs">,
  kind: ReactionKind,
  actorHash: string,
  via: "web" | "imessage",
  mode: "toggle" | "add" = "toggle",
): Promise<{ on: boolean; changed: boolean; hearts: number; fosters: number }> {
  if (dog.status !== "waiting")
    throw new ConvexError(
      dog.status === "adopted"
        ? `${dog.name} has found a home, so reactions are closed.`
        : `${dog.name} is no longer listed, so reactions are closed.`,
    );
  const limit = await rateLimiter.limit(ctx, "react", { key: actorHash });
  if (!limit.ok) throw new ConvexError("That's a lot of love at once. Give it a few seconds.");

  const existing = await ctx.db
    .query("reactions")
    .withIndex("by_dog_and_actor_and_kind", (q) => q.eq("dogId", dog._id).eq("actorHash", actorHash).eq("kind", kind))
    .unique();
  const field = kind === "heart" ? "hearts" : "fosters";
  // "add" (iMessage): a second ❤️ means more love, not undo; nothing changes.
  if (existing && mode === "add") return { on: true, changed: false, hearts: dog.hearts, fosters: dog.fosters };
  let on: boolean;
  if (existing) {
    await ctx.db.delete("reactions", existing._id);
    on = false;
  } else {
    await ctx.db.insert("reactions", { dogId: dog._id, kind, actorHash, via, createdAt: Date.now() });
    on = true;
  }
  const next = Math.max(0, dog[field] + (on ? 1 : -1));
  await ctx.db.patch("dogs", dog._id, { [field]: next });
  return {
    on,
    changed: true,
    hearts: field === "hearts" ? next : dog.hearts,
    fosters: field === "fosters" ? next : dog.fosters,
  };
}

/** Toggle one reaction. Returns whether it is now on and the fresh counts. */
export const react = mutation({
  args: { sessionId: vSessionId, dogId: v.id("dogs"), kind },
  returns: v.object({ on: v.boolean(), hearts: v.number(), fosters: v.number() }),
  handler: async (ctx, { sessionId, dogId, kind }) => {
    const dog = await ctx.db.get("dogs", dogId);
    if (!dog) throw new ConvexError("That dog's card isn't here any more.");
    const actorHash = await hashActor(sessionId, env.ACTOR_HASH_SECRET);
    const { on, hearts, fosters } = await toggleReaction(ctx, dog, kind, actorHash, "web");
    return { on, hearts, fosters };
  },
});

/** Which reactions this visitor has on a dog (so the buttons show pressed). */
export const mine = query({
  args: { sessionId: vSessionId, dogId: v.id("dogs") },
  returns: v.object({ heart: v.boolean(), foster: v.boolean() }),
  handler: async (ctx, { sessionId, dogId }) => {
    const actorHash = await hashActor(sessionId, env.ACTOR_HASH_SECRET);
    const has = async (k: "heart" | "foster") =>
      (await ctx.db
        .query("reactions")
        .withIndex("by_dog_and_actor_and_kind", (q) => q.eq("dogId", dogId).eq("actorHash", actorHash).eq("kind", k))
        .unique()) !== null;
    return { heart: await has("heart"), foster: await has("foster") };
  },
});
