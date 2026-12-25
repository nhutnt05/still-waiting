// Home (docs/04 §2.1): hero with the paste box, the longest-waiting dog pinned beside it,
// the "Still waiting" cork wall (realtime), how it works, footer.
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { DogPhoto, KennelCard } from "@/components/KennelCard";
import { SITE } from "@/lib/site";
import { PasteBox } from "@/components/PasteBox";
import { SampleChips } from "@/components/SampleChips";
import { PawMark } from "@/components/PawMark";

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

      <section className="cork py-14 md:py-20" aria-labelledby="wall-title">
        <div className="wrap">
          <h2 id="wall-title" className="font-display text-xl md:text-2xl">
            Still waiting
          </h2>
          <p className="mt-2 max-w-[52ch] text-sm text-ink">
            Longest wait first. Each count comes from the shelter's own intake date.
          </p>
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
