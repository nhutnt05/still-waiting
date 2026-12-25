// The five pipeline steps (docs/04 §2.2): the current one pulses, done ones get a sage check.
import { Check } from "lucide-react";

export type Step = "queued" | "fetching" | "reading" | "writing" | "checking" | "ready" | "failed";

const ORDER: Step[] = ["fetching", "reading", "writing", "checking", "ready"];

function indexOf(step: Step): number {
  if (step === "queued") return 0;
  if (step === "failed") return -1;
  return ORDER.indexOf(step);
}

type Props = {
  step: Step;
  name: string | null;
  via?: "firecrawl" | "anchorbrowser" | "fixture";
  failedAt?: number;
  revealDone: boolean;
};

export function PipelineSteps({ step, name, via, failedAt = 0, revealDone }: Props) {
  const current = step === "failed" ? failedAt : indexOf(step);
  const labels = [
    via === "fixture" ? "Opening a saved copy of the shelter page" : "Visiting the shelter page",
    "Reading the staff notes",
    `Writing in ${name ?? "the dog"}'s voice`,
    "Checking every word",
    "Ready",
  ];

  return (
    <ol className="space-y-3" aria-label="Progress">
      {labels.map((label, i) => {
        // "Checking" stays current until the verdicts finish appearing on screen.
        const effective = step === "ready" && !revealDone ? 3 : current;
        const done = step !== "failed" && (i < effective || (step === "ready" && revealDone && i === 4));
        const active = !done && i === effective && step !== "failed";
        const failed = step === "failed" && i === failedAt;
        return (
          <li key={label} className="flex items-start gap-3" aria-current={active ? "step" : undefined}>
            <span
              className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${
                done
                  ? "border-sage bg-sage text-white"
                  : failed
                    ? "border-strike bg-strike text-white"
                    : active
                      ? "border-tag bg-card"
                      : "border-edge bg-card"
              }`}
            >
              {done ? (
                <Check size={14} strokeWidth={2.5} aria-hidden />
              ) : active ? (
                <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-tag" aria-hidden />
              ) : failed ? (
                <span className="text-xs font-bold" aria-hidden>
                  !
                </span>
              ) : null}
            </span>
            <div>
              <p className={`text-sm ${done || active || failed ? "text-ink" : "text-ink-soft"} ${active ? "font-bold" : ""}`}>
                {label}
                <span className="sr-only">{done ? " (done)" : active ? " (in progress)" : failed ? " (failed)" : ""}</span>
              </p>
              {i === 0 && via === "anchorbrowser" && step !== "failed" && (
                <p className="text-xs text-ink-soft">That page was shy, so we're trying a real browser…</p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
