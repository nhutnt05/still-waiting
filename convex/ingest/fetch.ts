"use node";
// Fetch step (docs/01 §2, docs/03 §2–3): read one adoption page into a FetchedListing.
//
// 1. Firecrawl scrape (markdown + JSON extraction). Notes are kept only if they really appear
//    on the page.
// 2. If Firecrawl fails or finds no notes: Anchor Browser Web Unlocker, then one LLM extraction
//    over the page text. The job row shows "anchorbrowser" so the UI can say "Trying a real browser…".
// 3. Shelterluv pages: intake date, shelter tags and availability from the public listing
//    endpoint (ingest/shelterluv.ts).
// 4. Email/phone-shaped text is stripped from the notes before anything is stored.
//
// Raw fetches are cached per URL for 24 h with @convex-dev/action-cache.
// README: "const cache = new ActionCache(components.actionCache, { action: internal.example.myExpensiveAction,
//          name: "myExpensiveActionV1", ttl: ... }); const result = await cache.fetch(ctx, { foo: "bar" });"
import { ActionCache } from "@convex-dev/action-cache";
import { v } from "convex/values";
import { components, internal } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import { type ActionCtx, env, internalAction } from "../_generated/server";
import { stripContacts } from "../lib/contacts";
import { looksLikeDogListing } from "../lib/listingGate";
import { reportError } from "../lib/sentry";
import { rawFacts as rawFactsValidator } from "../schema";
import { DEFAULT_MODEL, extractListing } from "../writer/llm";
import { fetchWithAnchor } from "./anchor";
import { type FetchedListing, fetchedListing } from "./fetchedListing";
import { notesFromPage, scrapeWithFirecrawl, toExtracted, type Extracted } from "./firecrawl";
import {
  fetchShelterluvAnimal,
  fetchShelterluvName,
  parseShelterId,
  parseShelterluvUrl,
} from "./shelterluv";

const DAY_MS = 24 * 60 * 60 * 1000;

const extractedValidator = v.object({ ...rawFactsValidator.fields, staffNotes: v.optional(v.string()) });

const firecrawlResult = v.object({
  extracted: extractedValidator,
  notes: v.union(v.string(), v.null()),
  shelterId: v.union(v.number(), v.null()),
  httpStatus: v.union(v.number(), v.null()),
});

const anchorResult = v.object({
  text: v.string(),
  shelterId: v.union(v.number(), v.null()),
});

/** Raw Firecrawl read (cached). Throws when the key is missing or the scrape fails. */
export const firecrawlScrape = internalAction({
  args: { url: v.string() },
  returns: firecrawlResult,
  handler: async (_ctx, { url }) => {
    const key = env.FIRECRAWL_API_KEY;
    if (!key) throw new Error("FIRECRAWL_API_KEY is not set");
    const r = await scrapeWithFirecrawl(url, key);
    return {
      extracted: r.extracted,
      notes: notesFromPage(r.extracted.staffNotes, r.markdown),
      shelterId: parseShelterId(r.rawHtml),
      httpStatus: r.httpStatus ?? null,
    };
  },
});

/** Raw Anchor Web Unlocker read (cached). */
export const anchorFetch = internalAction({
  args: { url: v.string() },
  returns: anchorResult,
  handler: async (_ctx, { url }) => {
    const key = env.ANCHORBROWSER_API_KEY;
    if (!key) throw new Error("ANCHORBROWSER_API_KEY is not set");
    const r = await fetchWithAnchor(url, key);
    return { text: r.text.slice(0, 60_000), shelterId: parseShelterId(r.html) };
  },
});

const firecrawlCache = new ActionCache(components.actionCache, {
  action: internal.ingest.fetch.firecrawlScrape,
  name: "firecrawl-v1",
  ttl: DAY_MS,
});

const anchorCache = new ActionCache(components.actionCache, {
  action: internal.ingest.fetch.anchorFetch,
  name: "anchor-v1",
  ttl: DAY_MS,
});

function hostOf(url: string): string {
  return new URL(url).hostname.toLowerCase().replace(/^www\./, "");
}

/** Longest paragraph of at least 80 chars: the last-resort notes on the Anchor path. */
function longestParagraph(text: string): string | null {
  const best = text.split("\n").reduce((a, b) => (b.trim().length > a.length ? b.trim() : a), "");
  return best.length >= 80 ? best : null;
}

export const fetchListing = internalAction({
  args: { jobId: v.id("jobs"), url: v.string() },
  returns: fetchedListing,
  handler: async (ctx, { jobId, url }): Promise<FetchedListing> => {
    const via = { current: "firecrawl" };
    try {
      return await fetchListingInner(ctx, jobId, url, via);
    } catch (e) {
      await reportError(e, { step: "fetch", fetchedVia: via.current });
      throw e;
    }
  },
});

async function fetchListingInner(
  ctx: ActionCtx,
  jobId: Id<"jobs">,
  url: string,
  via: { current: string },
): Promise<FetchedListing> {
  {
    let fetchedVia: "firecrawl" | "anchorbrowser" = "firecrawl";
    let extracted: Extracted = {};
    let notes: string | null = null;
    let shelterId: number | null = null;
    let httpStatus: number | undefined;

    // 1. Firecrawl
    try {
      const fc = await firecrawlCache.fetch(ctx, { url });
      extracted = fc.extracted;
      notes = fc.notes;
      shelterId = fc.shelterId;
      httpStatus = fc.httpStatus ?? undefined;
    } catch (e) {
      console.warn(`firecrawl failed for ${hostOf(url)}: ${(e as Error).message.slice(0, 120)}`);
      await reportError(e, { step: "fetch.firecrawl", fetchedVia: "firecrawl" });
    }

    // 2. Anchor Browser fallback + LLM extraction
    if (!notes) {
      fetchedVia = "anchorbrowser";
      via.current = "anchorbrowser";
      await ctx.runMutation(internal.jobs.setVia, { jobId, via: "anchorbrowser" });
      const page = await anchorCache.fetch(ctx, { url });
      shelterId = shelterId ?? page.shelterId;
      if (env.ANTHROPIC_API_KEY) {
        const json = await extractListing(
          { apiKey: env.ANTHROPIC_API_KEY, baseURL: env.ANTHROPIC_BASE_URL, model: env.LLM_MODEL || DEFAULT_MODEL },
          page.text,
        );
        if (json) extracted = { ...toExtracted(json), ...stripEmpty(extracted) };
      }
      notes = notesFromPage(extracted.staffNotes, page.text) ?? longestParagraph(page.text);
    }
    if (!notes) throw new Error("no staff notes found on the page");

    // 3. Shelterluv enrichment (deterministic)
    const sl = parseShelterluvUrl(url);
    let shelterluv: FetchedListing["shelterluv"];
    let shelterName = extracted.shelterName;
    let shelterDomain = hostOf(url);
    const facts = { ...extracted };
    let attributes: string[] = [];
    if (sl) {
      shelterDomain = `new.shelterluv.com/${sl.prefix}`;
      shelterName = (await fetchShelterluvName(sl.prefix).catch(() => null)) ?? shelterName;
      if (shelterId !== null) {
        try {
          const animal = await fetchShelterluvAnimal(shelterId, sl.uniqueId);
          shelterluv = {
            shelterId,
            uniqueId: sl.uniqueId,
            listed: animal !== null,
            intakeUnixSeconds: animal?.intakeUnixSeconds,
          };
          attributes = animal?.attributes ?? [];
        } catch (e) {
          // No counter rather than a guess (docs/03 §2b).
          console.warn(`shelterluv list failed: ${(e as Error).message.slice(0, 80)}`);
        }
      }
    }

    // Gate: notes, breed and shelter tags must read like a dog's listing.
    if (!looksLikeDogListing([notes, facts.breed ?? "", ...attributes].join(" "))) {
      throw new Error("the page does not read like a dog's adoption listing");
    }

    // 4. Privacy
    const cleaned = stripContacts(notes);
    if (cleaned.removed > 0) console.log(`stripped ${cleaned.removed} contact detail(s) from notes`);

    const { staffNotes: _notes, ...rawFacts } = facts;
    return {
      fetchedVia,
      notesText: cleaned.text,
      rawFacts,
      photoUrl: extracted.photoUrl,
      httpStatus,
      attributes,
      shelterName,
      shelterDomain,
      shelterluv,
      contactsRemoved: cleaned.removed,
    };
  }
}

function stripEmpty(e: Extracted): Extracted {
  return Object.fromEntries(Object.entries(e).filter(([, value]) => Boolean(value))) as Extracted;
}
