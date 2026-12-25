"use node";
// Writer step (docs/03 §1, §5): one LLM call through the relay, then the draft sentences are
// appended one by one (250 ms apart) so the live view shows them arriving.
// No key, the daily LLM budget spent, or an unparseable reply → zero drafts, and the
// verification step publishes the facts-only intro. Network errors throw so the workflow retries.
import { v } from "convex/values";
import { internal } from "../_generated/api";
import { env, internalAction } from "../_generated/server";
import { daysWaiting } from "../lib/days";
import { rateLimiter } from "../lib/rateLimits";
import { withSentry } from "../lib/sentry";
import { DEFAULT_MODEL, writeDraft } from "./llm";
import { WRITER_SYSTEM, writerUserMessage } from "./prompt";

const STAGGER_MS = 250;

export const write = internalAction({
  args: { jobId: v.id("jobs"), listingId: v.id("listings") },
  returns: v.object({ model: v.string(), drafted: v.number() }),
  handler: async (ctx, { jobId, listingId }): Promise<{ model: string; drafted: number }> => {
    const input = await ctx.runQuery(internal.intros.getWriteInput, { listingId });
    const model = env.LLM_MODEL || DEFAULT_MODEL;

    const apiKey = env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      console.warn("writer off: ANTHROPIC_API_KEY is not set; publishing the facts-only intro");
      await ctx.runMutation(internal.intros.startDraft, { jobId, model: "facts-only" });
      return { model: "facts-only", drafted: 0 };
    }
    const budget = await rateLimiter.limit(ctx, "llmWrite");
    if (!budget.ok) {
      console.warn("writer off: daily LLM budget reached; publishing the facts-only intro");
      await ctx.runMutation(internal.intros.startDraft, { jobId, model: "facts-only" });
      return { model: "facts-only", drafted: 0 };
    }

    const days = daysWaiting(input.availableSince, Date.now(), input.timezone ?? undefined);
    const drafts: Awaited<ReturnType<typeof writeDraft>> = await withSentry({ step: "write" }, (): ReturnType<typeof writeDraft> =>
      writeDraft(
        { apiKey, baseURL: env.ANTHROPIC_BASE_URL, model },
        WRITER_SYSTEM,
        writerUserMessage({ name: input.name, facts: input.facts, notesText: input.notesText, days }),
      ),
    );

    await ctx.runMutation(internal.intros.startDraft, { jobId, model: drafts ? model : "facts-only" });
    for (const [i, s] of (drafts ?? []).entries()) {
      if (i > 0) await new Promise((r) => setTimeout(r, STAGGER_MS));
      await ctx.runMutation(internal.intros.appendDraft, { jobId, text: s.text, evidence: s.evidence });
    }
    return { model: drafts ? model : "facts-only", drafted: drafts?.length ?? 0 };
  },
});
