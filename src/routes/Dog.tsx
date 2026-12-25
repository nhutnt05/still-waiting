// Dog card /d/:slug. Minimal version so the pipeline has somewhere to land; the full card
// (source popovers, facts, reactions, share) is built in P6 (docs/04 §2.3).
import { useQuery } from "convex/react";
import { Link, useParams } from "react-router-dom";
import { api } from "../../convex/_generated/api";
import { DogPhoto, Thumbtack } from "@/components/KennelCard";
import { IntroLine } from "@/components/IntroLine";
import { KennelTag } from "@/components/KennelTag";
import { NotFound } from "./NotFound";

export function Dog() {
  const { slug } = useParams();
  const dog = useQuery(api.dogs.getBySlug, slug ? { slug } : "skip");
  if (dog === null) return <NotFound />;
  if (!dog) return <main className="wrap py-16 text-ink-soft">Loading…</main>;
  return (
    <main className="wrap grid gap-10 pb-10 pt-6 md:grid-cols-[minmax(0,26rem)_1fr] md:gap-16 md:pt-12">
      <DogPhoto src={dog.photoUrl} alt={`${dog.name}${dog.shelterName ? ` at ${dog.shelterName}` : ""}`} />
      <article className="card-paper relative p-6 md:p-8">
        <Thumbtack />
        <h1 className="font-display text-2xl md:text-3xl">{dog.name}</h1>
        <div className="mt-4">
          <KennelTag availableSince={dog.availableSince} timezone={dog.timezone} size="lg" />
        </div>
        <ul className="mt-8 space-y-4">
          {(dog.intro?.published ?? []).map((line, i) => (
            <IntroLine key={i} text={line} verdict="kept" size="lg" />
          ))}
        </ul>
        {dog.listingUrl && (
          <p className="mt-8 text-sm">
            <a className="link" href={dog.listingUrl} target="_blank" rel="noreferrer">
              See the original listing at {dog.shelterName ?? "the shelter"}
            </a>
          </p>
        )}
        <p className="mt-6 text-xs text-ink-soft">
          <Link to="/" className="link">Back to the wall</Link>
        </p>
      </article>
    </main>
  );
}
