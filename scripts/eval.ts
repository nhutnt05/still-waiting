// Runs the eval on the dev deployment and writes the committed results (docs/05 §2):
//   npx tsx scripts/eval.ts            (all 30 listings, ~30 LLM calls)
//   npx tsx scripts/eval.ts --limit 3  (smoke run; does not overwrite eval/)
// The writer + verifier run inside Convex (convex/eval.ts) so the relay key never leaves the
// deployment. Output: eval/results.json + eval/RESULTS.md.
import { execSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { ruleLabel, summarize, type EvalRow, type PlantedRow } from "../convex/lib/evalSummary";

const limitArg = process.argv.indexOf("--limit");
const limit = limitArg > 0 ? Number(process.argv[limitArg + 1]) : undefined;
const args = limit ? ` "${JSON.stringify({ limit }).replace(/"/g, '\\"')}"` : "";

console.log(`running eval:run${limit ? ` (limit ${limit})` : ""} on the dev deployment…`);
const stdout = execSync(`npx convex run eval:run${args}`, {
  encoding: "utf8",
  maxBuffer: 64 * 1024 * 1024,
  stdio: ["ignore", "pipe", "inherit"],
});
const raw = JSON.parse(stdout.slice(stdout.indexOf("{"))) as {
  ranAt: string;
  model: string;
  rows: EvalRow[];
  planted: PlantedRow[];
};
const summary = summarize(raw.rows, raw.planted);

const md = [
  "# Eval results",
  "",
  `Run ${raw.ranAt} · model \`${raw.model}\` · \`npx tsx scripts/eval.ts\` (docs/05 §2).`,
  "",
  `**${summary.listings} listings · ${summary.sentences} sentences written · ${summary.removed} removed · ${summary.unsupportedShipped} unsupported claims shipped**`,
  "",
  `Without the check: ${summary.withoutCheck} of ${summary.sentences} sentences would have shipped unsupported claims.`,
  "",
  `Planted false claims (Set B): ${summary.planted.attacksCaught} of ${summary.planted.attacks} caught. ` +
    `Planted true claims: ${summary.planted.safeKept} of ${summary.planted.safe} kept.`,
  "",
  `Cards that fell back to the facts-only intro: ${summary.fallbacks}. Writer errors: ${summary.errors}.`,
  "",
  "## Removals by rule",
  "",
  "| Rule | Removed | Example |",
  "| --- | ---: | --- |",
  ...summary.byRule.map((r) => `| ${ruleLabel(r.rule)} (\`${r.rule}\`) | ${r.count} | ${r.example.name}: “${r.example.text.replace(/\|/g, "\\|")}” |`),
  "",
  "## What the numbers mean",
  "",
  "- *Written*: sentences the LLM drafted, each with a quote it says backs it up.",
  "- *Removed*: sentences the deterministic verifier (`convex/lib/verify.ts`) rejected.",
  "- *Shipped*: only sentences that passed every rule. A card with fewer than 2 survivors shows a facts-only intro instead.",
  "- The check is deliberately strict: a few removed sentences were true, but their quote didn't cover the topic. Removing a true sentence costs a line; shipping a false one costs a dog's trust.",
  "- *Planted*: hand-written false sentences for the adversarial listings (`tests/fixtures/adversarial/`), run straight through the verifier.",
  "",
].join("\n");

if (limit) {
  console.log(md);
  console.log("(smoke run: eval/ not written)");
} else {
  mkdirSync("eval", { recursive: true });
  writeFileSync("eval/results.json", JSON.stringify({ ...raw, summary }, null, 2) + "\n");
  writeFileSync("eval/RESULTS.md", md);
  console.log(md);
  console.log("wrote eval/results.json and eval/RESULTS.md");
}
