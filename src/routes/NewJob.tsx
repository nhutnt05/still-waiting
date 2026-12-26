// Live pipeline (docs/04 §2.2): steps from jobs.get (realtime), the photo and counter as soon as
// they're known, sentences streaming in, then each one gets its paw or the red pen, a summary
// chip, and a move to the card. Failure: what happened and two ways forward.
import { useMutation, useQuery } from "convex/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { DogPhoto, Thumbtack } from "@/components/KennelCard";
import { IntroLine, type Verdict } from "@/components/IntroLine";
import { KennelTag } from "@/components/KennelTag";
import { PipelineSteps } from "@/components/PipelineSteps";
import { errorText } from "@/lib/errors";
import { usePrefersReducedMotion } from "@/lib/useNow";

const REVEAL_MS = 650;
const AUTO_NAV_MS = 1500;

export function NewJob() {
  const { jobId } = useParams();
  const job = useQuery(
    api.jobs.get,
    jobId ? { jobId: jobId as Id<"jobs"> } : "skip",
  );
  const retry = useMutation(api.jobs.retry);
  const navigate = useNavigate();
  const reduced = usePrefersReducedMotion();
  const [revealed, setRevealed] = useState(0);
  const [retryError, setRetryError] = useState<string | null>(null);
  const lastStep = useRef<string | null>(null);

  const verified = job?.stats != null;
  const total = job?.sentences.length ?? 0;

  // Verdicts appear one by one once the verifier has run.
  useEffect(() => {
    if (!verified) {
      setRevealed(0);
      return;
    }
    if (revealed >= total) return;
    const id = window.setTimeout(
      () => setRevealed((n) => n + 1),
      reduced ? 0 : REVEAL_MS,
    );
    return () => window.clearTimeout(id);
  }, [verified, revealed, total, reduced]);

  const revealDone = verified && revealed >= total;

  useEffect(() => {
    if (job?.step === "ready" && revealDone && job.slug) {
      const id = window.setTimeout(
        () => navigate(`/d/${job.slug}`),
        AUTO_NAV_MS,
      );
      return () => window.clearTimeout(id);
    }
  }, [job?.step, job?.slug, revealDone, navigate]);

  // Remember how far a run got, so a failure marks the right step.
  if (job && job.step !== "failed") lastStep.current = job.step;
  const failedAt = useMemo(() => {
    const order = [
      "queued",
      "fetching",
      "reading",
      "writing",
      "checking",
      "ready",
    ];
    return Math.max(0, order.indexOf(lastStep.current ?? "fetching") - 1);
  }, [job?.step]);

  if (job === null) {
    return (
      <main className="wrap py-16">
        <h1 className="font-display text-2xl">We can't find that run.</h1>
        <p className="mt-3 text-ink-soft">
          It may have been cleaned up.{" "}
          <Link to="/" className="link">
            Paste the link again
          </Link>
          .
        </p>
      </main>
    );
  }

  const name = job?.name ?? null;

  return (
    <main className="wrap grid gap-10 pb-10 pt-6 md:grid-cols-[minmax(0,20rem)_1fr] md:gap-16 md:pt-12">
      <section aria-labelledby="pipeline-title">
        <h1 id="pipeline-title" className="font-display text-xl md:text-2xl">
          {job?.step === "failed"
            ? "That page didn't work"
            : name
              ? `Meeting ${name}`
              : "Meeting a new dog"}
        </h1>
        <div className="mt-6" aria-live="polite">
          {job ? (
            <PipelineSteps
              step={job.step}
              name={name}
              via={job.via}
              failedAt={failedAt}
              revealDone={revealDone}
            />
          ) : (
            <p className="text-ink-soft">Loading…</p>
          )}
        </div>

        {job?.step === "failed" && (
          <div
            className="mt-8 rounded-[10px] border border-strike/30 bg-card p-4"
            role="alert"
          >
            <p className="text-sm">
              {job.error ??
                "We couldn't read that page. Is it a public adoption profile?"}
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-4">
              <button
                type="button"
                className="btn-tag text-sm"
                onClick={async () => {
                  setRetryError(null);
                  try {
                    await retry({ jobId: job._id });
                  } catch (err) {
                    setRetryError(errorText(err));
                  }
                }}
              >
                Try again
              </button>
              <Link to="/#samples" className="link text-sm">
                Try a sample instead
              </Link>
            </div>
            {retryError && (
              <p className="mt-2 text-xs text-strike-deep">{retryError}</p>
            )}
          </div>
        )}

        {revealDone && job?.stats && (
          <div className="mt-8 space-y-4">
            <p className="inline-flex rounded-full border border-edge bg-card px-4 py-2 text-xs">
              {job.stats.total} written · {job.stats.kept} kept ·{" "}
              {job.stats.removed} removed
              {job.fallback ? " · showing the shelter's facts instead" : ""}
            </p>
            {job.slug && (
              <div>
                <Link to={`/d/${job.slug}`} className="btn-tag text-sm">
                  Open {name ?? "the"}'s card →
                </Link>
              </div>
            )}
          </div>
        )}
      </section>

      {!(job?.step === "failed" && !name) && (
        <section
          aria-label="The card being written"
          className="mx-auto w-full max-w-[40rem] md:mx-0"
        >
          <article className="card-paper relative grid gap-6 p-4 sm:grid-cols-[minmax(0,14rem)_1fr] md:p-6">
            <Thumbtack />
            <div
              className="transition-opacity duration-500"
              style={{ opacity: job?.photoUrl ? 1 : 0.5 }}
            >
              <DogPhoto
                // The shelter's own image URL can refuse to load in the browser; the copy in Convex
                // storage arrives at the last step, and a new key gives it a fresh try.
                key={job?.photoUrl ?? "none"}
                brokenLabel={job?.step === "ready" ? "Photo unavailable" : "Photo on its way"}
                src={job?.photoUrl ?? null}
                alt={
                  name
                    ? `${name}${job?.shelterName ? ` at ${job.shelterName}` : ""}`
                    : "Photo loading"
                }
              />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-xl md:text-2xl">
                {name ?? "…"}
              </h2>
              {job?.shelterName && (
                <p className="mt-1 text-xs text-ink-soft">{job.shelterName}</p>
              )}
              <div className="mt-4 min-h-[40px]">
                {name && (
                  <KennelTag
                    availableSince={job?.availableSince ?? null}
                    timezone={job?.timezone}
                  />
                )}
              </div>
              <ul className="mt-6 space-y-4" aria-live="polite">
                {(job?.sentences ?? []).map((s, i) => {
                  const verdict: Verdict =
                    !verified || i >= revealed
                      ? "pending"
                      : s.kept
                        ? "kept"
                        : "removed";
                  return (
                    <IntroLine
                      key={i}
                      text={s.text}
                      verdict={verdict}
                      reason={s.reason}
                    />
                  );
                })}
                {job && (job.step === "writing" || job.step === "reading") && (
                  <li className="list-none text-xs text-ink-soft">
                    <span className="inline-block animate-pulse">
                      {name ?? "The dog"} is thinking…
                    </span>
                  </li>
                )}
              </ul>
            </div>
          </article>
        </section>
      )}
    </main>
  );
}
