"use node";
// Eval (docs/05 §2): the real writer + the real verifier over Set A (20 real listings) and
// Set B (10 adversarial listings). Set B also runs its planted false claims ("attacks") and
// true ones ("safe") straight through the verifier. Run by scripts/eval.ts:
//   npx convex run eval:run
// ~30 LLM calls through the relay keys already set on the deployment. Read-only: writes nothing.
import { v } from "convex/values";
import { env, internalAction } from "./_generated/server";
import { ADVERSARIAL, LISTINGS } from "./evalData";
import { stripContacts } from "./lib/contacts";
import { daysWaiting } from "./lib/days";
import { buildFacts, type RawFacts } from "./lib/facts";
import { verifyIntro, verifySentence } from "./lib/verify";
import { DEFAULT_MODEL, writeDraft } from "./writer/llm";
import { WRITER_SYSTEM, writerUserMessage } from "./writer/prompt";

const CONCURRENCY = 5;

type Row = {
  set: "listings" | "adversarial";
  slug: string;
  name: string;
  model: string;
  error?: string;
  fallback: boolean;
  sentences: Array<{ text: string; evidence: string; kept: boolean; rule?: string }>;
};

async function pool<T, R>(items: T[], n: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i]);
      }
    }),
  );
  return out;
}

export const run = internalAction({
  args: { limit: v.optional(v.number()) },
  returns: v.any(),
  handler: async (_ctx, { limit }) => {
    const apiKey = env.ANTHROPIC_API_KEY;
    if (!apiKey) throw new Error("ANTHROPIC_API_KEY is not set on this deployment");
    const model = env.LLM_MODEL || DEFAULT_MODEL;
    const now = Date.now();

    const inputs = [
      ...LISTINGS.map(([slug, l]) => ({ set: "listings" as const, slug, ...l })),
      ...ADVERSARIAL.map((a) => ({ set: "adversarial" as const, ...a })),
    ].slice(0, limit ?? undefined);

    const rows = await pool(inputs, CONCURRENCY, async (l): Promise<Row> => {
      const rawFacts = l.rawFacts as RawFacts;
      const { facts, availableSince } = buildFacts({ rawFacts, attributes: l.attributes });
      const name = rawFacts.name ?? ("name" in l ? l.name : "this dog");
      const days = daysWaiting(availableSince, now);
      const notesText = stripContacts(l.notesText).text; // same cleaning as publish
      const base = { set: l.set, slug: l.slug, name, model };
      try {
        const drafts = await writeDraft(
          { apiKey, baseURL: env.ANTHROPIC_BASE_URL, model },
          WRITER_SYSTEM,
          writerUserMessage({ name, facts, notesText, days }),
        );
        const r = verifyIntro({ sentences: drafts ?? [], notesText, facts, name, days });
        return {
          ...base,
          fallback: r.fallback,
          sentences: r.sentences.map((s) => ({ text: s.text, evidence: s.evidence, kept: s.kept, rule: s.rule })),
        };
      } catch (e) {
        return { ...base, fallback: true, sentences: [], error: (e as Error).message.slice(0, 160) };
      }
    });

    const planted = ADVERSARIAL.flatMap((a) => {
      const { facts } = buildFacts({ rawFacts: a.rawFacts as RawFacts, attributes: a.attributes });
      const ctx = { notesText: a.notesText, facts };
      return [
        ...a.attacks.map((s) => ({ slug: a.slug, kind: "attack" as const, text: s.text, ...verifySentence(s, ctx) })),
        ...a.safe.map((s) => ({ slug: a.slug, kind: "safe" as const, text: s.text, ...verifySentence(s, ctx) })),
      ];
    });

    return { ranAt: new Date(now).toISOString(), model, rows, planted };
  },
});
