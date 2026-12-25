// Inbound iMessages (docs/03 §6, Mode B: people DM the bot). The component has already verified
// the webhook signature, deduped the delivery and stored it before answering 200; it then calls
// this `onTurn` handler (README: "called once per turn of received messages"; args
// `{ spaceId, turnId, messages, carried }`). A mutation, so routing, the job insert and the reply
// queue commit together.
//
// Privacy (AGENTS.md rule 7): space and sender ids are hashed before they touch our tables; the
// raw space id lives only on the job (needed to reply) and in groupChats (needed for dog of the
// day). Message text is never logged.
import { ConvexError, v } from "convex/values";
import { internal } from "../_generated/api";
import { internalMutation, type MutationCtx } from "../_generated/server";
import { env } from "../_generated/server";
import { startSubmission } from "../dogs";
import { hashActor } from "../lib/actor";
import { HELP_TEXT, ON_IT_TEXT, routeContent } from "../lib/photonRoute";
import { rateLimiter } from "../lib/rateLimits";
import { scrubText } from "../lib/scrub";
import { toggleReaction } from "../reactions";
import { photon, photonCanSend } from "./client";
import { sendCard, sendText, spaceHashOf } from "./send";

const DAY_MS = 24 * 60 * 60 * 1000;

type InboundMessage = { content?: unknown; sentBy?: { id?: unknown } };

function errorMessage(e: unknown): string {
  return e instanceof ConvexError && typeof e.data === "string"
    ? e.data
    : "Something went wrong on our side. Please try again in a minute.";
}

/** Unexpected (non-ConvexError) failures go to Sentry; the reply still goes out and the turn completes. */
async function reportUnexpected(ctx: MutationCtx, e: unknown): Promise<void> {
  if (e instanceof ConvexError) return;
  const err = e instanceof Error ? e : new Error(String(e));
  await ctx.scheduler.runAfter(0, internal.sentryReport.report, {
    step: "photon.inbound.handle",
    name: err.name,
    message: scrubText(err.message),
  });
}

export const handle = internalMutation({
  args: {
    spaceId: v.string(),
    turnId: v.string(),
    messages: v.array(v.any()),
    carried: v.array(v.any()),
  },
  returns: v.null(),
  handler: async (ctx, { spaceId, turnId, messages }) => {
    const spaceHash = await spaceHashOf(spaceId);
    const reply = (text: string) => sendText(ctx, spaceId, text, turnId);

    for (const raw of messages as InboundMessage[]) {
      // 20 messages a minute per chat; past that we stay quiet rather than reply in a loop.
      const limit = await rateLimiter.limit(ctx, "photonInbound", { key: spaceHash });
      if (!limit.ok) continue;

      const senderId = typeof raw.sentBy?.id === "string" ? raw.sentBy.id : "unknown";
      const actorKey = `imessage:${spaceId}:${senderId}`;
      const command = routeContent(raw.content as Parameters<typeof routeContent>[0]);

      switch (command.kind) {
        case "url": {
          try {
            const { dogId } = await startSubmission(ctx, {
              url: command.url,
              actorKey,
              source: "imessage",
              photonSpaceId: spaceId,
            });
            if (dogId) await sendCard(ctx, spaceId, dogId, turnId);
            else await reply(ON_IT_TEXT);
          } catch (e) {
            await reportUnexpected(ctx, e);
            await reply(errorMessage(e));
          }
          break;
        }
        case "react": {
          const last = await ctx.db
            .query("shares")
            .withIndex("by_spaceHash_and_sentAt", (q) => q.eq("spaceHash", spaceHash).gte("sentAt", Date.now() - DAY_MS))
            .order("desc")
            .first();
          const dog = last ? await ctx.db.get("dogs", last.dogId) : null;
          if (!dog) {
            await reply("Send me a dog's adoption link first, then reply ❤️ to cheer for them.");
            break;
          }
          try {
            const actorHash = await hashActor(actorKey, env.ACTOR_HASH_SECRET);
            const r = await toggleReaction(ctx, dog, command.reaction, actorHash, "imessage", "add");
            const count = command.reaction === "heart" ? r.hearts : r.fosters;
            const noun =
              command.reaction === "heart"
                ? count === 1 ? "heart" : "hearts"
                : count === 1 ? "foster offer" : "foster offers";
            const icon = command.reaction === "heart" ? "❤️" : "🏠";
            await reply(
              r.changed
                ? `${icon} Counted for ${dog.name}: ${count} ${noun} so far.`
                : `${icon} Yours is already counted for ${dog.name}: ${count} ${noun} so far. Share the card to find more!`,
            );
          } catch (e) {
            await reportUnexpected(ctx, e);
            await reply(errorMessage(e));
          }
          break;
        }
        case "dogOfTheDay": {
          const existing = await ctx.db
            .query("groupChats")
            .withIndex("by_spaceHash", (q) => q.eq("spaceHash", spaceHash))
            .unique();
          if (existing) await ctx.db.patch("groupChats", existing._id, { dogOfTheDay: command.on });
          else await ctx.db.insert("groupChats", { spaceHash, spaceId, dogOfTheDay: command.on });
          await reply(
            command.on
              ? "Dog of the day is on 🐾 I'll send one long-stay dog here each day. Text \"dog of the day off\" to stop."
              : "Dog of the day is off. Send me a link any time.",
          );
          break;
        }
        case "help": {
          // Several messages sent together are separate turns; answer the burst once.
          const help = await rateLimiter.limit(ctx, "photonHelp", { key: spaceHash });
          if (help.ok) await reply(HELP_TEXT);
          break;
        }
        case "ignore":
          break;
      }
    }

    if (photonCanSend()) await photon.markMessageRead(ctx, { spaceId, turnId });
    await photon.completeTurn(ctx, { spaceId, turnId });
    return null;
  },
});
