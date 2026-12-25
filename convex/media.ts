// Listing photo → Convex file storage (docs/02 §3), so cards never hot-link shelter servers.
// Images only (checked by magic bytes, not the header), at most 5 MB. A missing or unusable
// photo is skipped, never fatal.
import { v } from "convex/values";
import { internal } from "./_generated/api";
import { internalAction, internalMutation, internalQuery } from "./_generated/server";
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
    const res = await fetch(url);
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
    return storageId;
  },
});
