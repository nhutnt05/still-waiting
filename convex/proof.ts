// Live numbers for /proof (docs/02 `proof.summary`, docs/04 §2.4): every published intro on
// this deployment, the sentences the verifier removed (by rule), and how many dogs left.
// Bounded reads; a hackathon-sized table fits well under the caps.
import { v } from "convex/values";
import { query } from "./_generated/server";

const MAX_INTROS = 1000;
const MAX_DOGS = 1000;

export const summary = query({
  args: {},
  returns: v.object({
    intros: v.number(),
    sentences: v.number(),
    kept: v.number(),
    removed: v.number(),
    fallbacks: v.number(),
    unsupportedShipped: v.number(),
    byRule: v.array(v.object({ rule: v.string(), count: v.number(), example: v.object({ name: v.string(), text: v.string() }) })),
    dogs: v.object({ waiting: v.number(), adopted: v.number(), gone: v.number() }),
  }),
  handler: async (ctx) => {
    const intros = (await ctx.db.query("intros").order("desc").take(MAX_INTROS)).filter(
      (i) => i.status === "verified" && i.dogId !== undefined,
    );
    const dogs = await ctx.db.query("dogs").take(MAX_DOGS);
    const names = new Map(dogs.map((d) => [d._id, d.name]));

    let sentences = 0;
    let kept = 0;
    let fallbacks = 0;
    let unsupportedShipped = 0;
    const rules = new Map<string, { count: number; example: { name: string; text: string } }>();
    for (const intro of intros) {
      sentences += intro.sentences.length;
      if (intro.fallback) fallbacks++;
      const keptTexts = new Set(intro.sentences.filter((s) => s.kept).map((s) => s.text));
      kept += keptTexts.size;
      // Independent of the counts above: a published AI line must be one the verifier kept.
      if (!intro.fallback) unsupportedShipped += intro.published.filter((t) => !keptTexts.has(t)).length;
      for (const s of intro.sentences) {
        if (s.kept !== false) continue;
        const rule = s.rule ?? "unknown";
        const cur = rules.get(rule);
        if (cur) cur.count++;
        else rules.set(rule, { count: 1, example: { name: names.get(intro.dogId!) ?? "A dog", text: s.text } });
      }
    }
    const count = (status: "waiting" | "adopted" | "gone") => dogs.filter((d) => d.status === status).length;
    return {
      intros: intros.length,
      sentences,
      kept,
      removed: sentences - kept,
      fallbacks,
      unsupportedShipped,
      byRule: [...rules.entries()].map(([rule, x]) => ({ rule, ...x })).sort((a, b) => b.count - a.count),
      dogs: { waiting: count("waiting"), adopted: count("adopted"), gone: count("gone") },
    };
  },
});
