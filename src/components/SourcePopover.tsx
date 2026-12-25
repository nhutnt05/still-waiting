// The paw at the end of a kept sentence is a button: it opens the shelter's own words that back
// the sentence, with the quoted part highlighted (docs/04 §2.3.4). Opens inline under the line so
// it never covers text on a phone.
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ExternalLink } from "lucide-react";
import { PawMark } from "./PawMark";

/** The note sentence(s) around the evidence, split into before / quote / after. */
export function locateEvidence(notesText: string, evidence: string) {
  const at = notesText.toLowerCase().indexOf(evidence.trim().toLowerCase());
  if (at < 0 || !evidence.trim()) return null;
  const end = at + evidence.trim().length;
  const start = Math.max(0, notesText.lastIndexOf(". ", at) + 1, notesText.lastIndexOf("\n", at) + 1);
  const stop = (() => {
    const m = /[.!?](\s|$)/.exec(notesText.slice(end));
    return m ? end + m.index + 1 : notesText.length;
  })();
  return {
    before: notesText.slice(start, at).trimStart(),
    quote: notesText.slice(at, end),
    after: notesText.slice(end, stop),
  };
}

type Props = {
  id: string;
  open: boolean;
  onToggle: () => void;
};

export function PawButton({ id, open, onToggle }: Props) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      aria-controls={id}
      className="ml-1.5 inline-flex h-7 w-7 translate-y-[2px] items-center justify-center rounded-full text-sage-deep transition-colors hover:bg-sage/15"
    >
      <PawMark />
      <span className="sr-only">{open ? "Hide" : "Show"} where this comes from</span>
    </button>
  );
}

export function SourcePanel({
  id,
  open,
  evidence,
  notesText,
  shelterName,
  listingUrl,
}: Props & { evidence: string | null; notesText: string; shelterName: string | null; listingUrl: string | null }) {
  const reduced = useReducedMotion();
  const spot = evidence ? locateEvidence(notesText, evidence) : null;
  const who = shelterName ?? "the shelter";
  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          id={id}
          role="region"
          aria-label={`Source from ${who}`}
          initial={{ opacity: 0, height: reduced ? "auto" : 0 }}
          animate={{ opacity: 1, height: "auto" }}
          exit={{ opacity: 0, height: reduced ? "auto" : 0 }}
          transition={{ duration: 0.2 }}
          className="overflow-hidden"
        >
          <div className="mb-2 mt-2 rounded-[10px] border border-edge bg-paper px-4 py-3 font-body text-sm text-ink">
            {evidence ? (
              <>
                <p className="text-xs font-bold text-ink-soft">From {who}'s notes:</p>
                <p className="mt-1 leading-relaxed">
                  {spot ? (
                    <>
                      {spot.before}
                      <mark className="rounded-sm bg-tag/25 px-0.5 text-ink">{spot.quote}</mark>
                      {spot.after}
                    </>
                  ) : (
                    <mark className="rounded-sm bg-tag/25 px-0.5 text-ink">“{evidence}”</mark>
                  )}
                </p>
              </>
            ) : (
              <p className="leading-relaxed">
                Written by our code from {who}'s own record (name, age, breed and intake date). No AI wording.
              </p>
            )}
            {listingUrl && (
              <a href={listingUrl} target="_blank" rel="noreferrer" className="link mt-2 inline-flex items-center gap-1 text-xs">
                See the original listing <ExternalLink size={12} strokeWidth={1.75} aria-hidden />
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
