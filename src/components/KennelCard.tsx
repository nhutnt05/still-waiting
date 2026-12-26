// A dog's kennel card: photo, name, the counter tag and one line in the dog's own hand.
// Pinned with a thumbtack and tilted by a stable per-slug angle; straightens on hover.
import { useState } from "react";
import { Link } from "react-router-dom";
import { photoSrc } from "@/lib/site";
import { Heart, House } from "lucide-react";
import { tiltFor } from "@/lib/tilt";
import { KennelTag } from "./KennelTag";

export type CardDog = {
  slug: string;
  name: string;
  status: "waiting" | "adopted" | "gone";
  availableSince: string | null;
  timezone: string | null;
  shelterName: string | null;
  photoUrl: string | null;
  firstLine: string | null;
  hearts: number;
  fosters: number;
};

export function Thumbtack({ className = "" }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={`absolute left-1/2 top-0 z-10 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full ${className}`}
      style={{
        background: "radial-gradient(circle at 35% 30%, #f6a77d 0 18%, var(--tag) 40%, var(--tag-deep) 100%)",
        boxShadow: "0 3px 4px -1px rgba(42,36,32,.45)",
      }}
    />
  );
}

export function DogPhoto({
  src,
  alt,
  className = "",
  eager = false,
  brokenLabel = "Photo unavailable",
}: {
  src: string | null;
  alt: string;
  className?: string;
  eager?: boolean;
  /** Shown when the image fails to load. */
  brokenLabel?: string;
}) {
  const [broken, setBroken] = useState(false);
  const [loaded, setLoaded] = useState(false);
  return (
    <div className={`relative overflow-hidden rounded-[10px] bg-edge ${className}`} style={{ aspectRatio: "4 / 5" }}>
      {src && !broken ? (
        <img
          src={src}
          alt={alt}
          loading={eager ? "eager" : "lazy"}
          decoding={eager ? "auto" : "async"}
          // The main photo is the page's largest paint: fetch it first and show it as soon as it
          // arrives (no fade). Lazy wall photos fade in.
          {...{ fetchpriority: eager ? "high" : "low" }}
          onLoad={() => setLoaded(true)}
          onError={() => setBroken(true)}
          className={`h-full w-full object-cover ${eager ? "" : `transition-opacity duration-500 ${loaded ? "opacity-100" : "opacity-0"}`}`}
        />
      ) : (
        <div className="flex h-full items-center justify-center text-xs text-ink-soft">{broken ? brokenLabel : "No photo yet"}</div>
      )}
    </div>
  );
}

export function KennelCard({ dog, featured = false }: { dog: CardDog; featured?: boolean }) {
  const Heading = featured ? "h2" : "h3";
  const tilt = tiltFor(dog.slug);
  const alt = `${dog.name}${dog.shelterName ? ` at ${dog.shelterName}` : ""}`;
  return (
    <Link
      to={`/d/${dog.slug}`}
      // docs/04 §1: wall cards tilt −1.5°…1.5° (seeded by slug) and straighten + lift 4px on
      // hover and on keyboard focus.
      className="kennel-tilt group relative block rounded-card"
      style={{ "--tilt": `${tilt}deg` } as React.CSSProperties}
    >
      <article className={`card-paper relative p-3 transition-shadow group-hover:shadow-lift ${featured ? "md:p-4" : ""}`}>
        <Thumbtack />
        {/* The featured card is the home hero: its photo comes from /photo/_hero, preloaded by index.html. */}
        <DogPhoto src={featured ? photoSrc("_hero", dog.photoUrl) : dog.photoUrl} alt={alt} eager={featured} />
        <div className="px-1 pb-1 pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* The hero's featured card sits right under the h1; wall cards sit under the wall's h2. */}
            <Heading className={`font-display ${featured ? "text-xl md:text-2xl" : "text-xl"}`}>{dog.name}</Heading>
            {dog.status === "adopted" ? (
              <span className="rounded-full bg-sage px-3 py-1 text-xs font-bold text-white">Adopted</span>
            ) : dog.status === "gone" ? (
              <span className="rounded-full bg-edge px-3 py-1 text-xs font-bold text-ink">No longer listed</span>
            ) : (
              <KennelTag availableSince={dog.availableSince} timezone={dog.timezone} />
            )}
          </div>
          {dog.firstLine && (
            <p className={`mt-3 font-hand text-ink ${featured ? "text-lg" : "text-base"} leading-snug`}>
              “{dog.firstLine}”
            </p>
          )}
          <div className="mt-3 flex items-center justify-between text-xs text-ink-soft">
            <span className="truncate">{dog.shelterName}</span>
            <span className="flex shrink-0 items-center gap-3">
              <span className="flex items-center gap-1" aria-label={`${dog.hearts} hearts`}>
                <Heart size={14} strokeWidth={1.75} aria-hidden /> {dog.hearts}
              </span>
              <span className="flex items-center gap-1" aria-label={`${dog.fosters} could foster`}>
                <House size={14} strokeWidth={1.75} aria-hidden /> {dog.fosters}
              </span>
            </span>
          </div>
        </div>
      </article>
    </Link>
  );
}
