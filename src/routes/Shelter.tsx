// /shelter/:scanId: a whole shelter's dogs ranked by how long they have waited (scans.get, live).
// The top three get intros automatically; anyone further down can be introduced with one tap.
import { useMutation, useQuery } from "convex/react";
import { useSessionId } from "convex-helpers/react/sessions";
import { Check } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { daysWaiting } from "../../convex/lib/days";
import { DogPhoto } from "@/components/KennelCard";
import { KennelTag } from "@/components/KennelTag";
import { ShareButton, shelterShareUrl } from "@/components/ShareButton";
import { errorText } from "@/lib/errors";
import { formatSince } from "@/lib/tilt";
import { useNow } from "@/lib/useNow";

type ScanView = NonNullable<ReturnType<typeof useScan>>;
type ScanDog = ScanView["dogs"][number];

function useScan(scanId: Id<"shelterScans">) {
  return useQuery(api.scans.get, { scanId });
}

export function Shelter() {
  const { scanId } = useParams();
  const scan = useScan(scanId as Id<"shelterScans">);

  if (scan === undefined) return <main className="wrap min-h-[60vh]" aria-busy />;
  if (scan === null) {
    return (
      <main className="wrap min-h-[60vh] py-16">
        <h1 className="font-display text-2xl">This list isn't here.</h1>
        <Link to="/#shelter" className="link mt-4 inline-block">
          Check a shelter
        </Link>
      </main>
    );
  }
  if (scan.status === "scanning") return <Scanning />;
  if (scan.status === "failed") {
    return (
      <main className="wrap min-h-[60vh] py-16">
        <h1 className="font-display text-2xl">We couldn't read that shelter's list.</h1>
        <p className="mt-3 max-w-[52ch] text-sm text-ink-soft">{scan.error}</p>
        <Link to="/#shelter" className="btn-tag mt-6 inline-flex min-h-[48px] text-sm">
          Try another page
        </Link>
      </main>
    );
  }
  return <Ranked scan={scan} />;
}

function Scanning() {
  const steps = ["Finding the shelter's list", "Ranking every dog by days waiting", "Introducing the three who've waited longest"];
  return (
    <main className="wrap min-h-[60vh] py-16" aria-live="polite">
      <h1 className="font-display text-2xl md:text-3xl">Looking for the dogs who've waited longest…</h1>
      <ol className="mt-8 space-y-4">
        {steps.map((s, i) => (
          <li key={s} className="flex items-center gap-3 text-sm">
            <span
              aria-hidden
              className={`h-3 w-3 rounded-full ${i === 0 ? "animate-pulse bg-tag" : "border border-edge bg-card"}`}
            />
            <span className={i === 0 ? "text-ink" : "text-ink-soft"}>{s}</span>
          </li>
        ))}
      </ol>
    </main>
  );
}

function Ranked({ scan }: { scan: ScanView }) {
  const now = useNow();
  const counts = scan.dogs.map((d) => daysWaiting(d.intakeDate, now)).filter((n): n is number => n !== null);
  const total = counts.reduce((a, b) => a + b, 0);
  const shelter = scan.shelterName ?? "this shelter";
  const top = scan.dogs.slice(0, 3);
  const rest = scan.dogs.slice(3);
  const longest = scan.dogs[0];

  return (
    <main className="pb-8">
      <section className="wrap pb-10 pt-6 md:pb-14 md:pt-12">
        <h1 className="max-w-[22ch] font-display text-[36px] leading-[1.08] md:text-[56px]">
          At {shelter}, these dogs have waited longest.
        </h1>
        <p className="mt-5 max-w-[60ch] text-base text-ink-soft md:text-lg">
          {scan.totalDogs ?? scan.dogs.length} dogs are listed right now.{" "}
          {longest && (
            <>
              {longest.name} has been there since {formatSince(longest.intakeDate)}. Together, the {counts.length} below
              have waited <span className="whitespace-nowrap tabular-nums text-ink">{total.toLocaleString("en-US")} days</span>.
            </>
          )}
        </p>
        <p className="mt-3 max-w-[60ch] text-xs text-ink-soft">
          Ranked by the intake date on the shelter's own Shelterluv list. The three at the top introduce themselves,
          and every sentence is checked against the shelter's notes before it's shown.
        </p>
        <div className="mt-6">
          <ShareButton
            url={shelterShareUrl(scan._id)}
            title={longest ? `At ${shelter}, ${longest.name} has waited longest` : `The dogs who've waited longest at ${shelter}`}
            label="Share this list"
          />
        </div>
      </section>

      <section className="cork py-12 md:py-16" aria-label="The three longest waits">
        <ol className="wrap grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
          {top.map((dog, i) => (
            <li key={dog.uniqueId} className="card-paper relative p-3 md:p-4">
              <span className="absolute -left-3 -top-3 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-ink font-display text-lg text-paper">
                {i + 1}
              </span>
              <DogPhoto src={dog.photoUrl} alt={`${dog.name}, a dog at ${shelter}`} eager={i === 0} />
              <div className="px-1 pb-1 pt-4">
                <h2 className="font-display text-xl">{dog.name}</h2>
                <Meta dog={dog} />
                <div className="mt-3">
                  <KennelTag availableSince={dog.intakeDate} />
                </div>
                <div className="mt-4">
                  <IntroAction scanId={scan._id} dog={dog} />
                </div>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {rest.length > 0 && (
        <section className="wrap py-12" aria-labelledby="rest-title">
          <h2 id="rest-title" className="font-display text-xl">
            Still waiting behind them
          </h2>
          <ol start={4} className="mt-6 divide-y divide-edge border-y border-edge">
            {rest.map((dog, i) => (
              <li key={dog.uniqueId} className="grid grid-cols-[2rem_3.5rem_1fr] items-center gap-x-4 gap-y-2 py-4 md:grid-cols-[2rem_3.5rem_1fr_auto_auto]">
                <span className="font-display text-lg tabular-nums text-ink-soft">{i + 4}</span>
                <div className="w-14">
                  <DogPhoto src={dog.photoUrl} alt="" />
                </div>
                <div className="min-w-0">
                  <p className="font-bold">{dog.name}</p>
                  <Meta dog={dog} />
                </div>
                <div className="col-span-3 md:col-span-1">
                  <KennelTag availableSince={dog.intakeDate} />
                </div>
                <div className="col-span-3 md:col-span-1 md:justify-self-end">
                  <IntroAction scanId={scan._id} dog={dog} compact />
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}
    </main>
  );
}

function Meta({ dog }: { dog: ScanDog }) {
  const bits = [dog.breed, dog.sex?.toLowerCase()].filter(Boolean);
  return bits.length ? <p className="text-xs text-ink-soft first-letter:uppercase">{bits.join(" · ")}</p> : null;
}

/** One dog's intro: open the card, watch it being written, or start it. */
function IntroAction({ scanId, dog, compact = false }: { scanId: Id<"shelterScans">; dog: ScanDog; compact?: boolean }) {
  const introduce = useMutation(api.scans.introduceDog);
  const [sessionId] = useSessionId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (dog.slug) {
    return (
      <Link to={`/d/${dog.slug}`} className="inline-flex items-center gap-2 text-sm font-bold text-collar underline underline-offset-4">
        <Check size={16} strokeWidth={2.5} aria-hidden className="text-sage-deep" />
        Read {dog.name}'s checked intro
      </Link>
    );
  }
  if (dog.jobId && dog.step === "failed") {
    return (
      <a className="link text-xs" href={dog.url} target="_blank" rel="noreferrer">
        We couldn't read this page. See {dog.name} on the shelter's site
      </a>
    );
  }
  if (dog.jobId) {
    return (
      <Link to={`/new/${dog.jobId}`} className="inline-flex items-center gap-2 text-sm text-ink" aria-live="polite">
        <span aria-hidden className="h-2.5 w-2.5 animate-pulse rounded-full bg-tag" />
        Writing {dog.name}'s intro… <span className="link">watch</span>
      </Link>
    );
  }
  return (
    <div>
      <button
        type="button"
        disabled={busy}
        className={compact ? "rounded-full border border-edge bg-card px-4 py-2 text-xs font-bold text-ink hover:border-tag disabled:opacity-60" : "btn-tag min-h-[44px] text-sm"}
        onClick={async () => {
          setBusy(true);
          setError(null);
          try {
            await introduce({ scanId, uniqueId: dog.uniqueId, sessionId });
          } catch (err) {
            setError(errorText(err));
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? "Starting…" : `Introduce ${dog.name}`}
      </button>
      {error && (
        <p role="alert" className="mt-2 text-xs text-strike-deep">
          {error}
        </p>
      )}
    </div>
  );
}
