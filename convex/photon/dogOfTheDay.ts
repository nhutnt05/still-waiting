// Dog of the day (docs/02 §5, S4): once a day, each chat that texted "dog of the day on" gets
// the longest-waiting featured dog it hasn't been sent yet. Bounded reads only.
import { v } from "convex/values";
import type { Doc } from "../_generated/dataModel";
import { internalMutation } from "../_generated/server";
import { photonCanSend } from "./client";
import { sendCard } from "./send";

export const sendAll = internalMutation({
  args: {},
  returns: v.number(),
  handler: async (ctx) => {
    if (!photonCanSend()) return 0;
    const dogs = await ctx.db
      .query("dogs")
      .withIndex("by_featured_and_status", (q) => q.eq("featured", true).eq("status", "waiting"))
      .take(24);
    if (dogs.length === 0) return 0;
    dogs.sort((a, b) => (a.availableSince ?? "9999").localeCompare(b.availableSince ?? "9999"));

    const chats = await ctx.db.query("groupChats").take(200);
    let sent = 0;
    for (const chat of chats) {
      if (!chat.dogOfTheDay) continue;
      const pick = nextDog(dogs, chat);
      await sendCard(ctx, chat.spaceId, pick._id);
      await ctx.db.patch("groupChats", chat._id, { lastSentDogId: pick._id });
      sent++;
    }
    return sent;
  },
});

/** The dog after the last one sent, in longest-wait order, wrapping around. */
export function nextDog(dogs: Doc<"dogs">[], chat: Pick<Doc<"groupChats">, "lastSentDogId">): Doc<"dogs"> {
  const i = dogs.findIndex((d) => d._id === chat.lastSentDogId);
  return dogs[(i + 1) % dogs.length];
}
