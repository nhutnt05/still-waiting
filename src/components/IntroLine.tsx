// One sentence in the dog's hand. Kept: fades up and its paw pops. Removed: a red pen line
// draws across (400 ms), the text fades to 40%, then it folds into a one-line reason
// (docs/04 §1 Motion). Screen readers hear "Removed: … Reason: …".
import { useEffect, useState } from "react";
import { usePrefersReducedMotion } from "@/lib/useNow";
import { PawMark } from "./PawMark";

export type Verdict = "pending" | "kept" | "removed";

type Props = { text: string; verdict: Verdict; reason?: string; size?: "md" | "lg" };

export function IntroLine({ text, verdict, reason, size = "md" }: Props) {
  const reduced = usePrefersReducedMotion();
  const [folded, setFolded] = useState(false);
  useEffect(() => {
    if (verdict !== "removed") return;
    const id = window.setTimeout(() => setFolded(true), reduced ? 0 : 1200);
    return () => window.clearTimeout(id);
  }, [verdict, reduced]);

  const textSize = size === "lg" ? "text-lg md:text-[24px] md:leading-[1.45]" : "text-base md:text-lg";

  if (verdict === "removed") {
    return (
      <li className="list-none">
        <span className="sr-only">
          Removed: {text} Reason: {reason}
        </span>
        <div aria-hidden>
          <span
            className={`relative inline font-hand text-ink transition-opacity duration-300 ${textSize} ${
              folded ? "text-xs opacity-40 md:text-sm" : "opacity-40"
            }`}
          >
            {text}
            <span className="anim-strike pointer-events-none absolute left-0 top-[55%] h-[2.5px] w-full rounded-full bg-strike" />
          </span>
          {folded && reason && <p className="anim-fade-down mt-1 text-xs text-strike-deep">{reason}</p>}
        </div>
      </li>
    );
  }

  return (
    <li className={`anim-fade-up list-none font-hand text-ink ${textSize}`}>
      {text.slice(0, text.lastIndexOf(" ") + 1)}
      {/* The last word and the paw wrap together, so the paw never sits alone on a line. */}
      <span className="whitespace-nowrap">
      {text.slice(text.lastIndexOf(" ") + 1)}
      <span className="ml-1.5 inline-flex h-5 w-5 translate-y-[3px] items-center justify-center">
        {verdict === "kept" ? (
          <span className="anim-pop text-sage-deep">
            <PawMark title="Checked against the shelter's notes" />
          </span>
        ) : (
          <span className="h-1.5 w-1.5 rounded-full bg-edge" aria-hidden />
        )}
      </span>
      </span>
    </li>
  );
}
