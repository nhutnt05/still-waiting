// Listing photo → Convex file storage (docs/02 §3), so cards never hot-link shelter servers.
// Images only (checked by magic bytes, not the header), at most 5 MB. A missing or unusable
// photo is skipped, never fatal.
import { v } from "convex/values";
import { internal } from "./_generated/api";
import { internalAction, internalMutation, internalQuery } from "./_generated/server";
import { scrubText } from "./lib/scrub";
import { sniffImageType } from "./lib/imageType";

const MAX_BYTES = 5 * 1024 * 1024;

export const getPhotoTarget = internalQuery({
  args: { listingId: v.id("listings") },
  handler: async (ctx, { listingId }) => {
    const listing = await ctx.db.get("listings", listingId);
    return listing ? { photoUrl: listing.photoUrl ?? null, stored: listing.photoStorageId !== undefined } : null;
  },
});

export const setPhoto = internalMutation({
  args: { listingId: v.id("listings"), storageId: v.id("_storage") },
  handler: async (ctx, { listingId, storageId }) => {
    await ctx.db.patch("listings", listingId, { photoStorageId: storageId });
  },
});

export const storePhoto = internalAction({
  args: { listingId: v.id("listings") },
  returns: v.union(v.id("_storage"), v.null()),
  handler: async (ctx, { listingId }) => {
    const target = await ctx.runQuery(internal.media.getPhotoTarget, { listingId });
    if (!target?.photoUrl || target.stored) return null;
    let url: URL;
    try {
      url = new URL(target.photoUrl);
    } catch {
      return null;
    }
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    let res: Response;
    try {
      res = await fetch(url);
    } catch (e) {
      // Network failure: report (scrubbed, tags only) and let the workflow step retry.
      const err = e instanceof Error ? e : new Error(String(e));
      await ctx.scheduler.runAfter(0, internal.sentryReport.report, {
        step: "storePhoto",
        name: err.name,
        message: scrubText(err.message),
      });
      throw e;
    }
    if (!res.ok) return null;
    const declared = Number(res.headers.get("content-length") ?? "0");
    if (declared > MAX_BYTES) return null;
    const bytes = new Uint8Array(await res.arrayBuffer());
    if (bytes.byteLength === 0 || bytes.byteLength > MAX_BYTES) return null;
    const type = sniffImageType(bytes);
    if (!type) {
      console.warn(`photo skipped: not an image (${url.hostname})`);
      return null;
    }
    const storageId = await ctx.storage.store(new Blob([bytes], { type }));
    await ctx.runMutation(internal.media.setPhoto, { listingId, storageId });
    // Shrink it for the card (Lighthouse, docs/04 §3) without holding up the pipeline.
    await ctx.scheduler.runAfter(0, internal.photos.optimize, { listingId });
    return storageId;
  },
});

/** The stored photo photos.optimize should re-encode, or null when there is nothing to do. */
export const optimizeTarget = internalQuery({
  args: { listingId: v.id("listings"), force: v.optional(v.boolean()) },
  returns: v.union(v.id("_storage"), v.null()),
  handler: async (ctx, { listingId, force }) => {
    const listing = await ctx.db.get("listings", listingId);
    if (!listing?.photoStorageId || (listing.photoOptimized && !force)) return null;
    return listing.photoStorageId;
  },
});

/** Listings whose stored photo hasn't been optimized yet (for the one-off backfill). */
export const unoptimized = internalQuery({
  args: { force: v.optional(v.boolean()) },
  returns: v.array(v.id("listings")),
  handler: async (ctx, { force }) => {
    const listings = await ctx.db.query("listings").take(500);
    return listings.filter((l) => l.photoStorageId && (force || !l.photoOptimized)).map((l) => l._id);
  },
});

/** Swaps in the smaller photo (when there is one) and deletes the original. */
export const finishOptimize = internalMutation({
  args: { listingId: v.id("listings"), original: v.id("_storage"), optimized: v.union(v.id("_storage"), v.null()) },
  returns: v.null(),
  handler: async (ctx, { listingId, original, optimized }) => {
    const listing = await ctx.db.get("listings", listingId);
    if (!listing || listing.photoStorageId !== original) {
      if (optimized) await ctx.storage.delete(optimized); // photo changed meanwhile
      return null;
    }
    if (optimized) {
      await ctx.db.patch("listings", listingId, { photoStorageId: optimized, photoOptimized: true });
      await ctx.storage.delete(original);
    } else {
      await ctx.db.patch("listings", listingId, { photoOptimized: true });
    }
    return null;
  },
});
