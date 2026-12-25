"use node";
// Card photos at display size (docs/04 §3: "Images served at their display width"). The card is
// at most 26rem (416 px) wide and ~370 px on phones (≈650 device px), so 640 px WebP is the
// size Lighthouse mobile asks for; desktop 2x screens get a slightly soft photo, by choice.
// Convex bundling docs (functions/bundling.mdx): sharp relies on "libvips binaries", so it is an
// external package: "externalPackages": ["aws-sdk", "sharp"].
// sharp API (lib/index.d.ts): "autoOrient(): Sharp", resize "withoutEnlargement: Do not enlarge if
// the width or height are already less than the specified dimensions", "webp(options?)".
import { v } from "convex/values";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { internalAction } from "./_generated/server";
import { reportError } from "./lib/sentry";

const MAX_WIDTH = 640;
const QUALITY = 72;

export const optimize = internalAction({
  args: { listingId: v.id("listings"), force: v.optional(v.boolean()) },
  returns: v.null(),
  handler: async (ctx, { listingId, force }) => {
    const original = await ctx.runQuery(internal.media.optimizeTarget, { listingId, force });
    if (!original) return null;
    const blob = await ctx.storage.get(original);
    if (!blob) return null;
    const input = Buffer.from(await blob.arrayBuffer());
    let output: Buffer;
    try {
      const sharp = (await import("sharp")).default;
      output = await sharp(input)
        .autoOrient()
        .resize({ width: MAX_WIDTH, withoutEnlargement: true })
        .webp({ quality: QUALITY })
        .toBuffer();
    } catch (e) {
      // Keep the original photo; the card still works.
      await reportError(e, { step: "photos.optimize" });
      return null;
    }
    const optimized =
      output.byteLength < input.byteLength
        ? await ctx.storage.store(new Blob([new Uint8Array(output)], { type: "image/webp" }))
        : null;
    await ctx.runMutation(internal.media.finishOptimize, { listingId, original, optimized });
    console.log(`photo: ${Math.round(input.byteLength / 1024)} KB → ${Math.round((optimized ? output.byteLength : input.byteLength) / 1024)} KB`);
    return null;
  },
});

/** Backfill: npx convex run photos:optimizeAll (add {"force":true} after changing the size). */
export const optimizeAll = internalAction({
  args: { force: v.optional(v.boolean()) },
  returns: v.number(),
  handler: async (ctx, { force }): Promise<number> => {
    const ids: Id<"listings">[] = await ctx.runQuery(internal.media.unoptimized, { force });
    for (const listingId of ids) await ctx.runAction(internal.photos.optimize, { listingId, force });
    return ids.length;
  },
});
