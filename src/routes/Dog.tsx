// Dog card /d/:slug (docs/04 §2.3), the page people share. Phone: one column. Desktop: photo
// left, kennel card right. Every kept sentence has a paw that opens the shelter's own words;
// removed sentences stay listed below with the reason. The day number is computed in the
// browser from availableSince (queries never read the clock).
import { useQuery } from "convex/react";
import { Copy, ExternalLink } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../../convex/_generated/api";
import { ogTitle } from "../../convex/lib/og";
import { AdoptedRibbon } from "@/components/AdoptedRibbon";
import { useDays } from "@/components/DayCounter";
import { FactsChips } from "@/components/FactsChips";
import { GroupChatButton } from "@/components/GroupChatButton";
import { HearMeButton } from "@/components/HearMeButton";
import { DogPhoto, Thumbtack } from "@/components/KennelCard";
import { photoSrc, SITE } from "@/lib/site";
import { KennelTag } from "@/components/KennelTag";
import { ReactionBar } from "@/components/ReactionBar";
import { RemovedList } from "@/components/RemovedList";
import { copyText } from "@/components/ShareButton";
import { PawButton, SourcePanel } from "@/components/SourcePopover";
import { formatSince } from "@/lib/tilt";
import { NotFound } from "./NotFound";

type Facts = {
  ageYears?: number;
  sex?: "male" | "female";
  weightLbs?: number;
  breed?: string;
};

function metaLine(f: Facts): string {
  const age =
    f.ageYears === undefined
      ? null
      : f.ageYears >= 1
        ? `${Math.floor(f.ageYears)} ${Math.floor(f.ageYears) === 1 ? "year" : "years"}`
        : `${Math.max(1, Math.round(f.ageYears * 12))} months`;
  return [f.breed, age, f.sex, f.weightLbs ? `${Math.round(f.weightLbs)} lbs` : null].filter(Boolean).join(" · ");
}

function inquiry(name: string, sex: Facts["sex"]): string {
  const they = sex === "male" ? "he" : sex === "female" ? "she" : "they";
  const is = they === "they" ? "are" : "is";
  return (
    `Hi! I saw ${name} on your adoption page and would love to learn more. ` +
    `Is ${they} still available, and what are the next steps to meet ${sex === "male" ? "him" : sex === "female" ? "her" : "them"}? ` +
    `Is there anything about ${name}'s routine or needs you'd want an adopter to know? ` +
    `Thank you for caring for ${name} while ${they} ${is} waiting.`
  );
}

export function Dog() {
  const { slug } = useParams();
  const dog = useQuery(api.dogs.getBySlug, slug ? { slug } : "skip");
  const days = useDays(dog?.availableSince ?? null, dog?.timezone);
  const [openIdx, setOpenIdx] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);

  const title = dog ? ogTitle(dog.name, days, dog.status) : "Still Waiting";
  useEffect(() => {
    document.title = title;
    return () => {
      document.title = "Still Waiting";
    };
  }, [title]);

  if (dog === null) return <NotFound />;
  if (!dog) {
    return (
      <main className="wrap grid gap-10 pb-28 pt-6 md:grid-cols-[minmax(0,26rem)_1fr] md:gap-16 md:pt-12" aria-busy>
        {/* Same URL index.html preloaded: the photo shows while the card's data is still on its way. */}
        <DogPhoto src={slug && SITE ? `${SITE}/photo/${encodeURIComponent(slug)}` : null} alt="" eager />
        <div className="card-paper h-[28rem]" />
      </main>
    );
  }

  const shelter = dog.shelterName ?? "the shelter";
  // Adopted or gone: the counter stops, reactions freeze, the shelter link and group chat go away.
  const adopted = dog.status !== "waiting";
  const sentences = dog.intro?.sentences ?? [];
  const lines = (dog.intro?.published ?? []).map((text) => ({
    text,
    evidence: dog.intro?.fallback ? null : (sentences.find((s) => s.kept && s.text === text)?.evidence ?? null),
  }));
  const removed = dog.intro?.fallback
    ? sentences
    : sentences.filter((s) => s.kept === false);
  const meta = metaLine(dog.facts);
  const alt = `${dog.name}${dog.facts.breed ? `, a ${dog.facts.breed}` : ""} at ${shelter}`;

  async function copyMessage() {
    if (await copyText(inquiry(dog!.name, dog!.facts.sex))) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  }

  return (
    <main className="wrap grid gap-8 pb-32 pt-6 md:grid-cols-[minmax(0,26rem)_1fr] md:gap-16 md:pb-16 md:pt-12">
      <div className="md:sticky md:top-8 md:self-start">
        <DogPhoto src={photoSrc(dog.slug, dog.photoUrl)} alt={alt} eager />
      </div>

      <div className="min-w-0">
        <article className="card-paper relative p-5 md:p-8">
          <Thumbtack />
          <h1 className="font-display text-[40px] leading-[1.05] md:text-[64px]">{dog.name}</h1>
          {meta && <p className="mt-2 text-sm text-ink-soft first-letter:uppercase">{meta}</p>}

          <div className="mt-5">
            {adopted ? (
              <AdoptedRibbon
                availableSince={dog.availableSince}
                adoptedAt={dog.adoptedDetectedAt}
                timezone={dog.timezone}
                status={dog.status === "gone" ? "gone" : "adopted"}
              />
            ) : (
              <KennelTag availableSince={dog.availableSince} timezone={dog.timezone} size="lg" />
            )}
            <p className="mt-2 text-xs text-ink-soft">
              {dog.availableSince ? `since ${formatSince(dog.availableSince)} · per ${shelter}` : `per ${shelter}`}
            </p>
          </div>

          {dog.status === "adopted" && (
            <p className="mt-5 text-sm text-sage-deep">Thanks to everyone who cheered for {dog.name}.</p>
          )}
          {dog.status === "gone" && (
            <p className="mt-5 text-sm text-ink-soft">
              {shelter} took this listing down. We don't know where {dog.name} went, so we won't guess.
            </p>
          )}

          <ul className="mt-7 space-y-3">
            {lines.map((l, i) => (
              <li key={i} className="list-none">
                <p className="font-hand text-[22px] leading-[1.45] text-ink md:text-[26px]">
                  {l.text.slice(0, l.text.lastIndexOf(" ") + 1)}
                  {/* The last word and the paw wrap together, so the paw never sits alone on a line. */}
                  <span className="whitespace-nowrap">
                    {l.text.slice(l.text.lastIndexOf(" ") + 1)}
                    <PawButton id={`src-${i}`} open={openIdx === i} onToggle={() => setOpenIdx(openIdx === i ? null : i)} />
                  </span>
                </p>
                <SourcePanel
                  id={`src-${i}`}
                  open={openIdx === i}
                  onToggle={() => setOpenIdx(null)}
                  evidence={l.evidence}
                  notesText={dog.notesText}
                  shelterName={dog.shelterName}
                  listingUrl={dog.listingUrl}
                />
              </li>
            ))}
          </ul>
          {dog.intro?.fallback && (
            <p className="mt-3 text-xs text-ink-soft">
              Too few AI sentences checked out, so this intro sticks to the shelter's record.
            </p>
          )}

          <RemovedList items={removed.map((s) => ({ text: s.text, reason: s.reason }))} />

          <div className="mt-7">
            <FactsChips facts={dog.facts} />
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <HearMeButton lines={dog.intro?.published ?? []} name={dog.name} />
            {!adopted && <GroupChatButton slug={dog.slug} name={dog.name} />}
          </div>

          <ReactionBar
            dogId={dog._id}
            slug={dog.slug}
            name={dog.name}
            hearts={dog.hearts}
            fosters={dog.fosters}
            frozen={adopted}
            shareTitle={title}
          />

          {!adopted && dog.listingUrl && (
            <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-edge pt-6">
              <a
                href={dog.listingUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full border-2 border-tag px-5 text-sm font-bold text-tag-deep transition-colors hover:bg-tag/10"
              >
                Ask {shelter} about {dog.name}
                <ExternalLink size={14} strokeWidth={2} aria-hidden />
                <span className="sr-only">(opens in a new tab)</span>
              </a>
              <button type="button" onClick={copyMessage} className="link inline-flex items-center gap-1.5 text-sm">
                <Copy size={14} strokeWidth={1.75} aria-hidden />
                <span aria-live="polite">{copied ? "Message copied" : "Copy a message"}</span>
              </button>
            </div>
          )}
        </article>

        <p className="mt-6 max-w-[40rem] text-xs leading-relaxed text-ink-soft">
          Written by AI from {shelter}'s own notes, and every sentence checked against them before it was shown.
          Photos and notes © {shelter}.{" "}
          <Link to="/" className="link">
            Back to the wall
          </Link>
        </p>
      </div>
    </main>
  );
}
