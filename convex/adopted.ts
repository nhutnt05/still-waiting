"use node";
// Daily adoption check (docs/02 §3 `adopted.checkAll`, cron `adopted-check` 14:00 UTC).
// Each waiting dog's listing is re-read at most once a day: Shelterluv dogs from the shelter's
// public available list, other pages with Firecrawl (Anchor fallback). lib/adoption.ts decides:
// the page says "adopted" → adopted; 404 / "no longer available" / delisted → gone.
// Firecrawl docs (https://docs.firecrawl.dev/features/scrape): "metadata ... statusCode".
import { v } from "convex/values";
import { internal } from "./_generated/api";
import { env, internalAction } from "./_generated/server";
import { recheckListing, type RecheckDeps } from "./lib/adoption";
import { reportError, withSentry } from "./lib/sentry";
import { fetchWithAnchor } from "./ingest/anchor";
import { scrapeWithFirecrawl } from "./ingest/firecrawl";
import { fetchShelterluvAnimal } from "./ingest/shelterluv";

const DAY_MS = 24 * 60 * 60 * 1000;
/** A little under a day, so a cron that fires a few minutes early still re-checks. */
const RECHECK_AFTER_MS = DAY_MS - 60 * 60 * 1000;

const liveDeps: RecheckDeps = {
  shelterluvListed: async (shelterId, uniqueId) => (await fetchShelterluvAnimal(shelterId, uniqueId)) !== null,
  firecrawl: async (url) => {
    const key = env.FIRECRAWL_API_KEY;
    if (!key) throw new Error("FIRECRAWL_API_KEY is not set");
    const r = await scrapeWithFirecrawl(url, key);
    return { httpStatus: r.httpStatus ?? null, text: r.markdown };
  },
  anchor: async (url) => {
    const key = env.ANCHORBROWSER_API_KEY;
    if (!key) throw new Error("ANCHORBROWSER_API_KEY is not set");
    return { text: (await fetchWithAnchor(url, key)).text };
  },
};

export const checkAll = internalAction({
  args: {},
  returns: v.object({ checked: v.number(), adopted: v.number(), gone: v.number(), failed: v.number() }),
  handler: async (ctx) =>
    withSentry({ step: "adopted.checkAll" }, async () => {
      const now = Date.now();
      const due = await ctx.runQuery(internal.adoptedDb.dueForCheck, { before: now - RECHECK_AFTER_MS });
      const tally = { checked: 0, adopted: 0, gone: 0, failed: 0 };
      for (const dog of due) {
        try {
          const r = await recheckListing(dog, liveDeps);
          await ctx.runMutation(internal.adoptedDb.markChecked, { dogId: dog.dogId, decision: r.decision, now });
          tally.checked++;
          if (r.decision === "adopted") tally.adopted++;
          if (r.decision === "gone") tally.gone++;
        } catch (e) {
          // Unreadable today: stays waiting, re-tried tomorrow.
          tally.failed++;
          await reportError(e, { step: "adopted.recheck", fetchedVia: dog.shelterluv ? "shelterluv" : "firecrawl" });
        }
      }
      console.log(`adopted-check: ${JSON.stringify(tally)}`);
      return tally;
    }),
});
