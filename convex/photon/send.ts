// Outbound iMessages (docs/03 §6): the dog's card, and short status lines. Everything goes
// through the component's outbox (README "Sending": "add a row to the component's outbox and
// return immediately"; retries with an idempotency key). Called from mutations.
import type { Id } from "../_generated/dataModel";
import { env, type MutationCtx } from "../_generated/server";
import { hashActor } from "../lib/actor";
import { daysWaiting } from "../lib/days";
import { cardText } from "../lib/photonRoute";
import { photon, photonCanSend } from "./client";

export async function spaceHashOf(spaceId: string): Promise<string> {
  return await hashActor(`space:${spaceId}`, env.ACTOR_HASH_SECRET);
}

/** The link we text: the OpenGraph page (http.ts /og/:slug), so it unfurls with the photo. */
export function cardLink(slug: string): string {
  const site = env.CONVEX_SITE_URL ?? "";
  return site ? `${site.replace(/\/+$/, "")}/og/${encodeURIComponent(slug)}` : `/d/${slug}`;
}

export async function sendText(ctx: MutationCtx, spaceId: string, text: string, turnId?: string) {
  if (!photonCanSend()) return;
  await photon.sendMessage(ctx, { spaceId, turnId, content: { type: "text", format: "plain", text } });
}

/** Send a dog's card to a space and remember it, so a "❤️" reply knows which dog it's for. */
export async function sendCard(ctx: MutationCtx, spaceId: string, dogId: Id<"dogs">, turnId?: string) {
  const dog = await ctx.db.get("dogs", dogId);
  if (!dog) return;
  const shelter = await ctx.db.get("shelters", dog.shelterId);
  const intro = await ctx.db
    .query("intros")
    .withIndex("by_dogId", (q) => q.eq("dogId", dogId))
    .first();
  const days = daysWaiting(dog.availableSince, Date.now(), shelter?.timezone);
  await sendText(
    ctx,
    spaceId,
    cardText({
      name: dog.name,
      days,
      firstLine: intro?.published[0] ?? null,
      sex: dog.facts.sex,
      url: cardLink(dog.slug),
    }),
    turnId,
  );
  await ctx.db.insert("shares", { dogId, spaceHash: await spaceHashOf(spaceId), sentAt: Date.now() });
}
