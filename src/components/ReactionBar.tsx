// ❤️ hearts and 🏠 "I could foster" (docs/04 §2.3.7). Counts are live (the card query is
// reactive), taps are optimistic (Convex `withOptimisticUpdate`), and the first heart throws a
// few paws. Sticky at the bottom on phones. Frozen once the dog is adopted.
import { useMutation, useQuery } from "convex/react";
import { useSessionId } from "convex-helpers/react/sessions";
import { Heart, House } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { errorText } from "@/lib/errors";
import { PawMark } from "./PawMark";
import { ShareButton } from "./ShareButton";

type Props = {
  dogId: Id<"dogs">;
  slug: string;
  name: string;
  hearts: number;
  fosters: number;
  frozen: boolean;
  shareTitle: string;
};

function Confetti() {
  const paws = Array.from({ length: 7 }, (_, i) => {
    const angle = (-150 + i * 20) * (Math.PI / 180);
    return { x: Math.cos(angle) * 46, y: Math.sin(angle) * 46, r: -30 + i * 10 };
  });
  return (
    <span aria-hidden className="pointer-events-none absolute left-1/2 top-1/2">
      {paws.map((p, i) => (
        <motion.span
          key={i}
          className="absolute text-tag"
          initial={{ x: 0, y: 0, opacity: 1, scale: 0.4, rotate: 0 }}
          animate={{ x: p.x, y: p.y, opacity: 0, scale: 1, rotate: p.r }}
          transition={{ duration: 0.7, ease: "easeOut" }}
        >
          <PawMark />
        </motion.span>
      ))}
    </span>
  );
}

export function ReactionBar({ dogId, slug, name, hearts, fosters, frozen, shareTitle }: Props) {
  const [sessionId] = useSessionId();
  const reduced = useReducedMotion();
  const mine = useQuery(api.reactions.mine, sessionId ? { sessionId, dogId } : "skip");
  const [burst, setBurst] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const react = useMutation(api.reactions.react).withOptimisticUpdate((store, args) => {
    const mineNow = store.getQuery(api.reactions.mine, { sessionId: args.sessionId, dogId: args.dogId });
    if (!mineNow) return;
    const on = !mineNow[args.kind];
    store.setQuery(api.reactions.mine, { sessionId: args.sessionId, dogId: args.dogId }, { ...mineNow, [args.kind]: on });
    const card = store.getQuery(api.dogs.getBySlug, { slug });
    if (card) {
      const field = args.kind === "heart" ? "hearts" : "fosters";
      store.setQuery(api.dogs.getBySlug, { slug }, { ...card, [field]: Math.max(0, card[field] + (on ? 1 : -1)) });
    }
  });

  async function tap(kind: "heart" | "foster") {
    if (!sessionId || frozen) return;
    setError(null);
    if (kind === "heart" && mine && !mine.heart && !reduced) setBurst((b) => b + 1);
    try {
      await react({ sessionId, dogId, kind });
    } catch (e) {
      setError(errorText(e));
    }
  }

  const btn =
    "relative inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-full border px-3.5 text-sm font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-60";
  const heartOn = mine?.heart ?? false;
  const fosterOn = mine?.foster ?? false;

  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-edge bg-card/95 px-4 py-3 backdrop-blur md:static md:z-auto md:mt-8 md:border-0 md:bg-transparent md:p-0 md:backdrop-blur-none">
      <div className="mx-auto flex max-w-[40rem] items-center gap-2 md:mx-0">
        <button
          type="button"
          onClick={() => tap("heart")}
          disabled={frozen || !sessionId}
          aria-pressed={heartOn}
          className={`${btn} ${heartOn ? "border-strike/40 bg-strike/10 text-strike" : "border-edge bg-card text-ink hover:border-ink-soft"}`}
        >
          <Heart size={18} strokeWidth={1.75} aria-hidden fill={heartOn ? "currentColor" : "none"} />
          <span className="tabular-nums">{hearts}</span>
          <span className="sr-only">hearts{heartOn ? ", you hearted " + name : ""}</span>
          <AnimatePresence>{burst > 0 && <Confetti key={burst} />}</AnimatePresence>
        </button>
        <button
          type="button"
          onClick={() => tap("foster")}
          disabled={frozen || !sessionId}
          aria-pressed={fosterOn}
          className={`${btn} ${fosterOn ? "border-sage/50 bg-sage/15 text-sage-deep" : "border-edge bg-card text-ink hover:border-ink-soft"}`}
        >
          <House size={18} strokeWidth={1.75} aria-hidden />
          <span>I could foster</span>
          <span className="tabular-nums">{fosters}</span>
        </button>
        <ShareButton slug={slug} title={shareTitle} compact className="ml-auto min-h-[44px] md:ml-0" />
      </div>
      <p role="status" className="mx-auto max-w-[40rem] text-xs text-strike empty:hidden md:mx-0">
        {error}
      </p>
    </div>
  );
}
