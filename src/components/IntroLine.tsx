// One sentence in the dog's hand. Kept: fades up and its paw pops. Removed: a red pen line
// draws across (400 ms), the text fades to 40%, then it folds into a one-line reason
// (docs/04 §1 Motion). Screen readers hear "Removed: … Reason: …".
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { PawMark } from "./PawMark";

export type Verdict = "pending" | "kept" | "removed";

type Props = { text: string; verdict: Verdict; reason?: string; size?: "md" | "lg" };

export function IntroLine({ text, verdict, reason, size = "md" }: Props) {
  const reduced = useReducedMotion();
  const [folded, setFolded] = useState(false);
  useEffect(() => {
    if (verdict !== "removed") return;
    const id = window.setTimeout(() => setFolded(true), reduced ? 0 : 1200);
    return () => window.clearTimeout(id);
  }, [verdict, reduced]);

  const textSize = size === "lg" ? "text-lg md:text-[24px] md:leading-[1.45]" : "text-base md:text-lg";

  if (verdict === "removed") {
    return (
      <motion.li layout={!reduced} className="list-none">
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
            <motion.span
              className="pointer-events-none absolute left-0 top-[55%] h-[2.5px] w-full origin-left rounded-full bg-strike"
              initial={{ scaleX: reduced ? 1 : 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 0.4, ease: "easeOut" }}
            />
          </span>
          <AnimatePresence>
            {folded && reason && (
              <motion.p
                initial={{ opacity: 0, y: reduced ? 0 : -4 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-1 text-xs text-strike"
              >
                {reason}
              </motion.p>
            )}
          </AnimatePresence>
        </div>
      </motion.li>
    );
  }

  return (
    <motion.li
      layout={!reduced}
      initial={{ opacity: 0, y: reduced ? 0 : 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: "easeOut" }}
      className={`list-none font-hand text-ink ${textSize}`}
    >
      {text}
      <span className="ml-1.5 inline-flex h-5 w-5 translate-y-[3px] items-center justify-center">
        {verdict === "kept" ? (
          <motion.span
            initial={{ scale: reduced ? 1 : 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.18 }}
            className="text-sage-deep"
          >
            <PawMark title="Checked against the shelter's notes" />
          </motion.span>
        ) : (
          <span className="h-1.5 w-1.5 rounded-full bg-edge" aria-hidden />
        )}
      </span>
    </motion.li>
  );
}
