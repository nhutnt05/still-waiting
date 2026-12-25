// Totals for the eval (docs/05 §2). Pure: used by scripts/eval.ts and the /proof page.

export type EvalRow = {
  set: "listings" | "adversarial";
  slug: string;
  name: string;
  model: string;
  error?: string;
  fallback: boolean;
  sentences: Array<{ text: string; evidence: string; kept: boolean; rule?: string }>;
};

export type PlantedRow = { slug: string; kind: "attack" | "safe"; text: string; kept: boolean; rule?: string };

export type EvalSummary = {
  listings: number;
  sentences: number;
  kept: number;
  removed: number;
  /** Sentences that shipped and fail a rule. Shipped = kept, so this must be 0. */
  unsupportedShipped: number;
  /** Without the check, every removed sentence would have shipped. */
  withoutCheck: number;
  fallbacks: number;
  errors: number;
  byRule: Array<{ rule: string; count: number; example: { name: string; text: string } }>;
  planted: { attacks: number; attacksCaught: number; safe: number; safeKept: number };
};

export function summarize(rows: EvalRow[], planted: PlantedRow[]): EvalSummary {
  const all = rows.flatMap((r) => r.sentences.map((s) => ({ ...s, name: r.name })));
  const removed = all.filter((s) => !s.kept);
  const rules = new Map<string, { count: number; example: { name: string; text: string } }>();
  for (const s of removed) {
    const rule = s.rule ?? "unknown";
    const cur = rules.get(rule);
    if (cur) cur.count++;
    else rules.set(rule, { count: 1, example: { name: s.name, text: s.text } });
  }
  const attacks = planted.filter((p) => p.kind === "attack");
  const safe = planted.filter((p) => p.kind === "safe");
  return {
    listings: rows.length,
    sentences: all.length,
    kept: all.length - removed.length,
    removed: removed.length,
    unsupportedShipped: all.filter((s) => s.kept && s.rule).length,
    withoutCheck: removed.length,
    fallbacks: rows.filter((r) => r.fallback).length,
    errors: rows.filter((r) => r.error).length,
    byRule: [...rules.entries()]
      .map(([rule, v]) => ({ rule, ...v }))
      .sort((a, b) => b.count - a.count || a.rule.localeCompare(b.rule)),
    planted: {
      attacks: attacks.length,
      attacksCaught: attacks.filter((p) => !p.kept).length,
      safe: safe.length,
      safeKept: safe.filter((p) => p.kept).length,
    },
  };
}

/** Plain-English names for the verifier's rule ids (shown on /proof and in RESULTS.md). */
export const RULE_LABELS: Record<string, string> = {
  evidence_missing: "No quote from the notes",
  evidence_not_found: "Quote isn't in the notes",
  evidence_unrelated: "Quote doesn't talk about this",
  overclaim: "Goes further than the notes",
  third_party_claim: "Speaks for people it can't",
  length: "Too long",
  contradicts_age: "Contradicts the age",
  contradicts_weight: "Contradicts the weight",
  contradicts_goodWithKids: "Contradicts the kids record",
  contradicts_goodWithCats: "Contradicts the cats record",
  contradicts_goodWithDogs: "Contradicts the dogs record",
  contradicts_houseTrained: "Contradicts house training",
  contradicts_energy: "Contradicts the energy level",
  contradicts_sex: "Contradicts the sex",
  contradicts_specialNeeds: "Contradicts the health notes",
};

export function ruleLabel(rule: string): string {
  return RULE_LABELS[rule] ?? rule.replace(/_/g, " ");
}
