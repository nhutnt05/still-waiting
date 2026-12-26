// Proof (docs/04 §2.4, S3): the live numbers from proof.summary, the committed eval
// (eval/results.json, docs/05 §2) and how the check works.
import { useQuery } from "convex/react";
import { Fragment, useEffect } from "react";
import { api } from "../../convex/_generated/api";
import { ruleLabel, type EvalSummary } from "../../convex/lib/evalSummary";
import results from "../../eval/results.json";
import { sentryOn } from "@/sentry";
import { daysWaiting } from "../../convex/lib/days";
import { useNow } from "@/lib/useNow";

const evalRun = results as unknown as { ranAt: string; model: string; summary: EvalSummary };
const REPO = (import.meta.env.VITE_REPO_URL as string | undefined)?.replace(/\/$/, "");
const VERIFY_URL = REPO ? `${REPO}/blob/main/convex/lib/verify.ts` : null;

const RULES: Array<[string, string]> = [
  ["evidence_missing", "the sentence comes with no quote, or one under 12 characters"],
  ["evidence_not_found", "the quote isn't in the shelter's notes, word for word"],
  ["evidence_unrelated", "the quote shares no real word with the sentence"],
  ["contradicts_<fact>", "kids, cats, dogs, house training, energy, health, age or weight disagree with the record, or the record says nothing"],
  ["overclaim", "\"always\", \"perfect\", \"everyone\"… when the quote doesn't say so"],
  ["third_party_claim", "promises about your life: \"you'll never be lonely\""],
  ["length", "more than 32 words"],
];

function n(x: number | undefined) {
  return x === undefined ? "–" : x.toLocaleString("en-US");
}

function Stat({ value, label, zero }: { value: string; label: string; zero?: boolean }) {
  return (
    <div className={zero ? "col-span-2 rounded-[10px] bg-tag px-5 py-4 text-ink md:col-span-1" : "px-1 py-4"}>
      <div className={`font-display tabular-nums leading-none ${zero ? "text-[64px] md:text-[96px]" : "text-[44px] md:text-[64px]"}`}>
        {value}
      </div>
      <div className={`mt-2 text-sm ${zero ? "font-bold" : "text-ink-soft"}`}>{label}</div>
    </div>
  );
}

type ImpactData = {
  hearts: number;
  fosters: number;
  shelters: number;
  chatShares: number;
  waitingSince: Array<{ availableSince: string; timezone: string | null }>;
};

/** What the cards have done so far: real counts, and the days added up with the cards' own math. */
function Impact({ impact }: { impact: ImpactData }) {
  const now = useNow();
  const days = impact.waitingSince
    .map((d) => daysWaiting(d.availableSince, now, d.timezone ?? undefined))
    .filter((x): x is number => x !== null);
  const total = days.reduce((a, b) => a + b, 0);
  return (
    <section aria-labelledby="impact-title" className="mt-12">
      <h2 id="impact-title" className="max-w-[40ch] font-display text-[26px] leading-[1.2] md:text-[34px]">
        {days.length > 0 ? (
          <>
            The {days.length} dogs still waiting on this site have spent{" "}
            <span className="whitespace-nowrap tabular-nums">{total.toLocaleString("en-US")} days</span> between
            them waiting for a home.
          </>
        ) : (
          "What the cards have done so far"
        )}
      </h2>
      <dl className="mt-6 grid grid-cols-2 gap-4 text-sm md:grid-cols-4">
        {[
          ["hearts from visitors and group chats", impact.hearts],
          ["people who said \u201cI could foster\u201d", impact.fosters],
          ["shelters whose dogs are here", impact.shelters],
          ["cards sent into iMessage groups", impact.chatShares],
        ].map(([label, value]) => (
          <div key={label as string} className="border-t-2 border-ink pt-2">
            <dd className="font-display text-3xl tabular-nums">{n(value as number)}</dd>
            <dt className="text-ink-soft">{label as string}</dt>
          </div>
        ))}
      </dl>
      <p className="mt-3 max-w-[60ch] text-xs text-ink-soft">
        Counts come straight from the database. Each person counts once per dog; adoption itself happens with
        the shelter, so we don't claim any.
      </p>
    </section>
  );
}

export function Proof() {
  const live = useQuery(api.proof.summary);
  const e = evalRun.summary;
  useEffect(() => {
    document.title = "Proof · Still Waiting";
    return () => {
      document.title = "Still Waiting";
    };
  }, []);

  const liveByRule = new Map((live?.byRule ?? []).map((r) => [r.rule, r]));
  const rules = [...new Set([...e.byRule.map((r) => r.rule), ...liveByRule.keys()])];

  return (
    <main className="wrap pb-16 pt-6 md:pt-12">
      <h1 className="max-w-[18ch] font-display text-[40px] leading-[1.05] md:text-[64px]">
        Every sentence checks out, or it doesn't ship.
      </h1>
      <p className="mt-4 max-w-[60ch] text-base text-ink-soft md:text-lg">
        An AI writes each dog's intro and has to quote the shelter's notes for every sentence. Plain code then checks
        each quote. These are the real counts.
      </p>

      <section aria-labelledby="eval-title" className="mt-10">
        <h2 id="eval-title" className="font-display text-xl md:text-2xl">
          Test run: {e.listings} shelter listings
        </h2>
        <p className="mt-1 text-xs text-ink-soft">
          20 real listings and 10 written to trip the check up · {new Date(evalRun.ranAt).toLocaleDateString("en-US", { dateStyle: "medium" })} ·{" "}
          <code>eval/results.json</code>
        </p>
        <div className="card-paper mt-5 grid grid-cols-2 items-end gap-x-6 gap-y-2 p-5 md:grid-cols-4 md:p-8">
          <Stat value={n(e.listings)} label="listings checked" />
          <Stat value={n(e.sentences)} label="sentences written" />
          <Stat value={n(e.removed)} label="removed" />
          <Stat value={n(e.unsupportedShipped)} label="unsupported claims shipped" zero />
        </div>
        <p className="mt-4 max-w-[64ch] text-sm">
          Without the check, {n(e.withoutCheck)} of {n(e.sentences)} sentences would have gone out saying something the shelter
          never said. We also planted {e.planted.attacks} false sentences: {e.planted.attacksCaught} were caught, and{" "}
          {e.planted.safeKept} of {e.planted.safe} true ones were kept.
        </p>
      </section>

      <section aria-labelledby="live-title" className="mt-12">
        <h2 id="live-title" className="font-display text-xl md:text-2xl">
          On this site right now
        </h2>
        <dl className="mt-4 grid grid-cols-2 gap-4 text-sm md:grid-cols-5">
          {[
            ["dogs introduced", live?.intros],
            ["sentences written", live?.sentences],
            ["removed", live?.removed],
            ["unsupported shipped", live?.unsupportedShipped],
            ["adopted since listed", live?.dogs.adopted],
          ].map(([label, value]) => (
            <div key={label as string} className="border-t-2 border-ink pt-2">
              <dd className="font-display text-3xl tabular-nums">{n(value as number | undefined)}</dd>
              <dt className="text-ink-soft">{label as string}</dt>
            </div>
          ))}
        </dl>
      </section>

      {live && <Impact impact={live.impact} />}

      <section aria-labelledby="rules-title" className="mt-12">
        <h2 id="rules-title" className="font-display text-xl md:text-2xl">
          What got removed, and why
        </h2>
        <div className="card-paper mt-5 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-edge text-ink-soft">
              <tr>
                <th scope="col" className="px-4 py-3 font-normal">Reason</th>
                <th scope="col" className="px-4 py-3 text-right font-normal">Test run</th>
                <th scope="col" className="px-4 py-3 text-right font-normal">Live</th>
                <th scope="col" className="hidden px-4 py-3 font-normal md:table-cell">A real removed sentence</th>
              </tr>
            </thead>
            <tbody>
              {rules.map((rule) => {
                const ev = e.byRule.find((r) => r.rule === rule);
                const lv = liveByRule.get(rule);
                const ex = ev?.example ?? lv?.example;
                return (
                  <Fragment key={rule}>
                  <tr className={`align-top md:border-b md:border-edge ${ex ? "" : "border-b border-edge"}`}>
                    <th scope="row" className="px-4 py-3 font-bold">
                      {ruleLabel(rule)}
                      <div className="font-mono text-[11px] font-normal text-ink-soft">{rule}</div>
                    </th>
                    <td className="px-4 py-3 text-right tabular-nums">{ev?.count ?? 0}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{live ? (lv?.count ?? 0) : "–"}</td>
                    <td className="hidden px-4 py-3 md:table-cell">
                      {ex && (
                        <>
                          <span className="font-hand text-lg leading-snug text-strike line-through decoration-1">“{ex.text}”</span>
                          <span className="ml-1 text-xs text-ink-soft">— {ex.name}</span>
                        </>
                      )}
                    </td>
                  </tr>
                  {ex && (
                    <tr className="border-b border-edge md:hidden">
                      <td colSpan={3} className="px-4 pb-4">
                        <span className="font-hand text-lg leading-snug text-strike line-through decoration-1">“{ex.text}”</span>
                        <span className="ml-1 text-xs text-ink-soft">— {ex.name}</span>
                      </td>
                    </tr>
                  )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-3 max-w-[64ch] text-xs text-ink-soft">
          The check is strict on purpose: a few of these were true, but their quote didn't cover the topic. Losing a true line
          is cheap. Shipping a false one isn't.
        </p>
      </section>

      <section aria-labelledby="how-title" className="mt-12 grid gap-6 md:grid-cols-[1fr_1.3fr] md:gap-12">
        <div>
          <h2 id="how-title" className="font-display text-xl md:text-2xl">
            How the check works
          </h2>
          <p className="mt-3 max-w-[48ch] text-sm">
            No AI judges the AI. A pure function runs these rules in order on every sentence, and the first one that fails
            removes it. If fewer than two sentences survive, the card shows a plain facts-only intro instead.
          </p>
          <p className="mt-3 text-sm">
            {VERIFY_URL ? (
              <a className="link" href={VERIFY_URL} target="_blank" rel="noreferrer">
                Read convex/lib/verify.ts
              </a>
            ) : (
              <>
                Source: <code>convex/lib/verify.ts</code>
              </>
            )}
          </p>
        </div>
        <pre className="whitespace-pre-wrap rounded-[10px] bg-ink p-5 text-[13px] leading-relaxed text-paper">
          <code>
            {"// remove the sentence if…\n"}
            {RULES.map(([rule, text], i) => `${i + 1}. ${rule}\n   ${text}`).join("\n")}
          </code>
        </pre>
      </section>

      {sentryOn && new URLSearchParams(window.location.search).has("sentry-test") && (
        <button
          type="button"
          className="mt-10 rounded-full border-2 border-strike px-4 py-2 text-sm font-bold text-strike"
          onClick={() => {
            throw new Error("Sentry Test Error (browser)");
          }}
        >
          Send a test error to Sentry
        </button>
      )}
    </main>
  );
}
