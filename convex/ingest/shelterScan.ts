"use node";
// Whole-shelter scan (runs after scans.start). Finds the shelter's Shelterluv id from the pasted
// page, reads its public list, ranks the dogs by wait and hands the result to scans.finish.
// Order of lookups: the URL itself → a plain fetch of the page → Firecrawl's rendered HTML (for a
// shelter's own website that embeds Shelterluv with JavaScript) → one animal's page if that is all
// the HTML names. Nothing here calls the LLM; the ranking is plain code (convex/lib/shelterScan.ts).
import { v } from "convex/values";
import { internal } from "../_generated/api";
import { env, internalAction } from "../_generated/server";
import { reportError } from "../lib/sentry";
import { findShelterluvRefs, rankDogs, shelterIdFromUrl } from "../lib/shelterScan";
import { scrapeRawHtml } from "./firecrawl";
import { fetchShelterluvName, parseShelterId } from "./shelterluv";

export const SCAN_LIMIT = 12;

export const NOT_FOUND =
  "We couldn't find a Shelterluv adoption list on that page. Paste the shelter's adoptable-dogs page.";

async function fetchHtml(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, { headers: { accept: "text/html" }, redirect: "follow" });
    return res.ok ? await res.text() : null;
  } catch {
    return null;
  }
}

async function resolveShelterId(url: string): Promise<{ id: number; via: "url" | "page" | "firecrawl" } | null> {
  const fromUrl = shelterIdFromUrl(url);
  if (fromUrl !== null) return { id: fromUrl, via: "url" };

  const plain = await fetchHtml(url);
  let refs = plain ? findShelterluvRefs(plain) : { shelterId: null, animalUrl: null };
  let via: "page" | "firecrawl" = "page";
  if (refs.shelterId === null && refs.animalUrl === null && env.FIRECRAWL_API_KEY) {
    const rendered = await scrapeRawHtml(url, env.FIRECRAWL_API_KEY);
    refs = findShelterluvRefs(rendered);
    via = "firecrawl";
  }
  if (refs.shelterId !== null) return { id: refs.shelterId, via };
  if (refs.animalUrl) {
    const animalHtml = await fetchHtml(refs.animalUrl);
    const id = animalHtml ? parseShelterId(animalHtml) : null;
    if (id !== null) return { id, via };
  }
  return null;
}

export const run = internalAction({
  args: { scanId: v.id("shelterScans"), url: v.string() },
  returns: v.null(),
  handler: async (ctx, { scanId, url }) => {
    try {
      const found = await resolveShelterId(url);
      if (!found) {
        await ctx.runMutation(internal.scans.fail, { scanId, error: NOT_FOUND });
        return null;
      }
      const res = await fetch(
        `https://new.shelterluv.com/api/v3/available-animals/${found.id}?embedded=1`,
        { headers: { accept: "application/json" } },
      );
      if (!res.ok) throw new Error(`shelterluv list HTTP ${res.status}`);
      const { total, dogs } = rankDogs(await res.json(), SCAN_LIMIT);
      if (dogs.length === 0) {
        await ctx.runMutation(internal.scans.fail, {
          scanId,
          error: "That shelter has no dogs with an intake date listed right now.",
        });
        return null;
      }
      const prefix = dogs[0].uniqueId.split("-A-")[0];
      const shelterName = (await fetchShelterluvName(prefix).catch(() => null)) ?? undefined;
      await ctx.runMutation(internal.scans.finish, {
        scanId,
        via: found.via,
        shelterluvId: found.id,
        shelterName,
        totalDogs: total,
        dogs,
      });
    } catch (e) {
      await reportError(e, { step: "scan" });
      await ctx.runMutation(internal.scans.fail, {
        scanId,
        error: "We couldn't read that shelter's list just now. Please try again in a minute.",
      });
    }
    return null;
  },
});
