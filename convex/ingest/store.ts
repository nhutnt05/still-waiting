// Saves a fetched page as shelter + listing rows (docs/02 §1). Runs as a workflow step right
// after the fetch. The Shelterluv intake timestamp is written into rawFacts.availableSinceText
// so lib/facts.ts gives it priority over any date text on the page.
import { v } from "convex/values";
import { internalMutation, type MutationCtx } from "../_generated/server";
import type { Id } from "../_generated/dataModel";
import { isoFromUnixSeconds } from "../lib/facts";
import { normalizeUrl } from "../lib/normalize";
import { fetchedListing } from "./fetchedListing";

export async function upsertShelter(
  ctx: MutationCtx,
  input: { name: string; domain: string; shelterluvId?: number },
): Promise<Id<"shelters">> {
  const existing = await ctx.db
    .query("shelters")
    .withIndex("by_domain", (q) => q.eq("domain", input.domain))
    .first();
  if (existing) {
    if (existing.name !== input.name && input.name !== input.domain) {
      await ctx.db.patch("shelters", existing._id, { name: input.name });
    }
    return existing._id;
  }
  return await ctx.db.insert("shelters", input);
}

export const saveListing = internalMutation({
  args: { jobId: v.id("jobs"), url: v.string(), fetched: fetchedListing },
  returns: v.id("listings"),
  handler: async (ctx, { jobId, url, fetched }) => {
    const normalizedUrl = normalizeUrl(url) ?? url;
    const shelterId = await upsertShelter(ctx, {
      name: fetched.shelterName ?? fetched.shelterDomain,
      domain: fetched.shelterDomain,
      shelterluvId: fetched.shelterluv?.shelterId,
    });

    const intakeIso =
      fetched.shelterluv?.intakeUnixSeconds !== undefined
        ? isoFromUnixSeconds(fetched.shelterluv.intakeUnixSeconds)
        : undefined;
    const rawFacts = {
      ...fetched.rawFacts,
      ...(intakeIso ? { availableSinceText: intakeIso } : {}),
      ...(fetched.shelterluv ? { adoptionStatusText: fetched.shelterluv.listed ? "available" : "not listed" } : {}),
    };

    const doc = {
      url,
      normalizedUrl,
      shelterId,
      fetchedAt: Date.now(),
      fetchedVia: fetched.fetchedVia,
      notesText: fetched.notesText,
      rawFacts,
      photoUrl: fetched.photoUrl,
      httpStatus: fetched.httpStatus,
      attributes: fetched.attributes,
      source: fetched.shelterluv
        ? { kind: "shelterluv" as const, shelterId: fetched.shelterluv.shelterId, uniqueId: fetched.shelterluv.uniqueId }
        : undefined,
    };

    const existing = await ctx.db
      .query("listings")
      .withIndex("by_normalizedUrl", (q) => q.eq("normalizedUrl", normalizedUrl))
      .first();
    const listingId = existing
      ? (await ctx.db.replace("listings", existing._id, { ...doc, photoStorageId: existing.photoStorageId }), existing._id)
      : await ctx.db.insert("listings", doc);

    await ctx.db.patch("jobs", jobId, {
      step: "reading",
      listingId,
      via: fetched.fetchedVia,
      updatedAt: Date.now(),
    });
    return listingId;
  },
});
