// Home (docs/04 §2.1): hero with the paste box, the longest-waiting dog pinned beside it,
// the "Still waiting" cork wall (realtime), how it works, footer.
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { DogPhoto, KennelCard, Thumbtack } from "@/components/KennelCard";
import { daysWaiting } from "../../convex/lib/days";
import { useNow } from "@/lib/useNow";
import { SITE } from "@/lib/site";
import { PasteBox } from "@/components/PasteBox";
import { SampleChips } from "@/components/SampleChips";
import { PawMark } from "@/components/PawMark";
import { ShelterScanBox } from "@/components/ShelterScanBox";

export function Home() {
  const wall = useQuery(api.dogs.listFeatured);
  const featured = wall?.waiting[0];

  return (
    <main>
      <section className="wrap grid items-center gap-12 pb-16 pt-6 md:grid-cols-[1.15fr_1fr] md:gap-16 md:pb-24 md:pt-12">
        <div className="max-w-[34rem]">
          <h1 className="font-display text-[44px] leading-[1.05] md:text-3xl">Some dogs wait a very long time.</h1>
          <p className="mt-5 max-w-[46ch] text-base text-ink-soft md:text-lg">
            Paste a shelter's adoption link. The dog introduces itself, and every word is checked against the
            shelter's own notes.
          </p>
          <div className="mt-8">
            <PasteBox />
            <SampleChips />
          </div>
        </div>
        <div className="mx-auto w-full max-w-[22rem] md:max-w-[24rem]">
          {featured ? (
            <KennelCard dog={featured} featured />
          ) : (
            <div className="card-paper p-3 md:p-4" aria-hidden>
              {/* The hero photo index.html preloaded, shown before the wall's data arrives. */}
              <DogPhoto src={SITE ? `${SITE}/photo/_hero` : null} alt="" eager />
              <div className="h-24 animate-pulse" />
            </div>
          )}
        </div>
      </section>

      <section id="shelter" className="border-y border-edge bg-card/60 py-12 md:py-16" aria-labelledby="shelter-title">
        <div className="wrap grid gap-8 md:grid-cols-[1fr_1.15fr] md:items-start md:gap-16">
          <div>
            <h2 id="shelter-title" className="font-display text-[28px] leading-[1.15] md:text-[36px]">
              Who has waited longest at your shelter?
            </h2>
            <p className="mt-3 max-w-[46ch] text-sm text-ink-soft md:text-base">
              Paste a shelter's adoptable-dogs page. We rank every dog by days waiting, and the three who've waited
              longest introduce themselves, every sentence checked.
            </p>
          </div>
          <ShelterScanBox />
        </div>
      </section>

      <section className="cork py-14 md:py-20" aria-labelledby="wall-title">
        <div className="wrap">
          <WallHeading dogs={wall?.waiting ?? []} />
          {wall && wall.waiting.length <= 1 ? (
            <p className="mt-10 text-sm">
              {wall.waiting.length === 0 ? "No dogs yet. Paste a link above." : "Paste a link above to pin the next dog here."}
            </p>
          ) : (
            <ul className="mt-10 grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
              {/* The hero dog is pinned above; the wall shows everyone else. */}
              {(wall?.waiting.slice(1) ?? Array.from({ length: 6 }, () => null)).map((dog, i) => (
                <li key={dog?.slug ?? i}>
                  {dog ? (
                    <KennelCard dog={dog} />
                  ) : (
                    <div className="card-paper animate-pulse" style={{ aspectRatio: "4 / 6.2" }} aria-hidden />
                  )}
                </li>
              ))}
              {wall && (
                <li>
                  <PinNextCard />
                </li>
              )}
            </ul>
          )}
          {wall && wall.adopted.length > 0 && (
            <>
              <h3 className="mt-16 font-display text-xl">Happy endings</h3>
              <ul className="mt-8 grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
                {wall.adopted.map((dog) => (
                  <li key={dog.slug}>
                    <KennelCard dog={dog} />
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </section>

      <HowItWorks />
    </main>
  );
}

/** The wall's heading is its one big number: every dog's wait added up, with the same day math as
 * the cards. Falls back to "Still waiting" until there are two dated dogs to add up. */
function WallHeading({ dogs }: { dogs: Array<{ availableSince: string | null; timezone?: string | null }> }) {
  const now = useNow();
  const counts = dogs
    .map((d) => daysWaiting(d.availableSince, now, d.timezone ?? undefined))
    .filter((n): n is number => n !== null);
  const total = counts.reduce((a, b) => a + b, 0);
  const yearsExact = total / 365.25;
  const whole = Math.floor(yearsExact);
  const years =
    yearsExact < 2 ? "" : yearsExact - whole >= 0.75 ? `, almost ${whole + 1} years` : `, more than ${whole} years`;
  return (
    <div className="max-w-[46rem]">
      <h2 id="wall-title" className="font-display text-[28px] leading-[1.15] text-ink md:text-[40px]">
        {counts.length >= 2 ? (
          <>
            Together, these {counts.length} dogs have waited{" "}
            <span className="whitespace-nowrap tabular-nums">{total.toLocaleString("en-US")} days</span>
            {years}.
          </>
        ) : (
          "Still waiting"
        )}
      </h2>
      <p className="mt-3 max-w-[52ch] text-sm text-ink">
        Longest wait first. Each count comes from the shelter's own intake date and goes up by one every
        night until someone takes them home.
      </p>
    </div>
  );
}

/** Fills the wall's open slot with the one thing a visitor can do: bring the next dog. */
function PinNextCard() {
  const toPaste = () => {
    const input = document.getElementById("listing-url") as HTMLInputElement | null;
    window.scrollTo({ top: 0, behavior: "smooth" });
    window.setTimeout(() => input?.focus({ preventScroll: true }), 400);
  };
  return (
    <div className="relative flex h-full min-h-[22rem] flex-col items-center justify-center rounded-[var(--radius-card)] border-2 border-dashed border-ink-soft/40 bg-card/50 px-8 py-12 text-center">
      <Thumbtack />
      <PawMark className="h-10 w-10 text-tag-deep" />
      <p className="mt-5 font-display text-xl leading-tight">Know a dog who's still waiting?</p>
      <p className="mt-3 max-w-[30ch] text-sm text-ink-soft">
        Paste their adoption page. In about half a minute they introduce themselves, every sentence
        checked against the shelter's notes, on a card you can share.
      </p>
      <button
        type="button"
        onClick={toPaste}
        className="btn-tag mt-6 min-h-[44px] text-sm"
      >
        Paste an adoption page
      </button>
    </div>
  );
}

function HowItWorks() {
  return (
    <section id="how" className="wrap scroll-mt-8 pt-20" aria-labelledby="how-title">
      <h2 id="how-title" className="font-display text-xl md:text-2xl">
        How it works
      </h2>
      <ol className="mt-8 grid gap-10 md:grid-cols-3 md:gap-12">
        <li>
          <p className="font-display text-xl text-tag-deep">1</p>
          <h3 className="mt-1 text-base font-bold">Paste a link</h3>
          <p className="mt-2 text-sm text-ink-soft">
            Any public adoption page works. We read it once and keep the shelter's notes exactly as written.
          </p>
        </li>
        <li>
          <p className="font-display text-xl text-tag-deep">2</p>
          <h3 className="mt-1 text-base font-bold">The dog speaks</h3>
          <p className="mt-2 text-sm text-ink-soft">
            An AI writes a short intro in the dog's voice. Each sentence must quote the notes it came from.
          </p>
        </li>
        <li>
          <p className="font-display text-xl text-tag-deep">3</p>
          <h3 className="mt-1 text-base font-bold">We check every word</h3>
          <p className="mt-2 text-sm text-ink-soft">
            Plain code, not another AI, compares each sentence with the notes and the shelter's tags. Anything
            unsupported is crossed out, with the reason.
          </p>
        </li>
      </ol>

      <figure className="card-paper mt-12 max-w-[40rem] p-6 md:p-8" style={{ transform: "rotate(-0.6deg)" }}>
        <figcaption className="text-xs text-ink-soft">From Brody's card, Dizzy Dog Animal Rescue</figcaption>
        <p className="mt-4 font-hand text-lg">
          When it comes to leash manners, I'm a total gentleman.
          <PawMark className="ml-1.5 inline text-sage-deep" title="Checked against the shelter's notes" />
        </p>
        <p className="mt-3 font-hand text-lg">
          <span className="sr-only">Removed: I'd love a kitty friend to nap with. Reason: shelter notes say "No cats for Brody, please."</span>
          <span aria-hidden className="relative opacity-40">
            I'd love a kitty friend to nap with.
            <span className="absolute left-0 top-[55%] h-[2.5px] w-full rounded-full bg-strike" />
          </span>
        </p>
        <p aria-hidden className="mt-1 text-xs text-strike-deep">
          Removed — shelter notes say "No cats for Brody, please, as he's not quite sure how to share space with
          feline friends."
        </p>
      </figure>
    </section>
  );
}
