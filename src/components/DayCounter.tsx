// Live days-waiting number (docs/04 §1 Motion): counts up 0 → N over 1.2 s, ease-out, the first
// time it scrolls into view. Reduced motion shows the final number at once. The day math is
// convex/lib/days.ts, shared with the server, so the browser never invents a number.
import { useEffect, useRef, useState } from "react";
import { daysWaiting } from "../../convex/lib/days";
import { useNow, usePrefersReducedMotion } from "@/lib/useNow";

export function useDays(availableSince: string | null | undefined, timezone?: string | null) {
  const now = useNow();
  return daysWaiting(availableSince, now, timezone ?? undefined);
}

/** True once the element has been on screen (IntersectionObserver; no animation library needed). */
function useSeenOnce(ref: React.RefObject<Element | null>): boolean {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || seen) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setSeen(true);
          io.disconnect();
        }
      },
      { threshold: 0 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [ref, seen]);
  return seen;
}

export function DayCounter({ days, className = "" }: { days: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useSeenOnce(ref);
  const reduced = usePrefersReducedMotion();
  const [shown, setShown] = useState(reduced ? days : 0);
  const done = useRef(false);

  useEffect(() => {
    if (reduced || done.current) {
      setShown(days);
      return;
    }
    if (!inView) return;
    done.current = true;
    // 1.2 s ease-out (cubic) with requestAnimationFrame.
    const start = performance.now();
    let frame = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / 1200);
      setShown(Math.round(days * (1 - (1 - p) ** 3)));
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    // rAF pauses in hidden tabs: never leave a wrong number on screen.
    const settle = window.setTimeout(() => setShown(days), 1400);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(settle);
    };
  }, [days, inView, reduced]);

  return (
    <span
      ref={ref}
      className={`font-display tabular-nums ${className}`}
      // Before it has been seen, the digits are invisible rather than a "0" that reads as a real count.
      style={{
        fontVariantNumeric: "tabular-nums",
        minWidth: `${String(days).length}ch`,
        visibility: inView || reduced || done.current ? "visible" : "hidden",
      }}
    >
      {shown.toLocaleString("en-US")}
    </span>
  );
}
