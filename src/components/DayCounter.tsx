// Live days-waiting number (docs/04 §1 Motion): counts up 0 → N over 1.2 s, ease-out, the first
// time it scrolls into view. Reduced motion shows the final number at once. The day math is
// convex/lib/days.ts, shared with the server, so the browser never invents a number.
import { animate, useInView } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { daysWaiting } from "../../convex/lib/days";
import { useNow, usePrefersReducedMotion } from "@/lib/useNow";

export function useDays(availableSince: string | null | undefined, timezone?: string | null) {
  const now = useNow();
  return daysWaiting(availableSince, now, timezone ?? undefined);
}

export function DayCounter({ days, className = "" }: { days: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "0px 0px -10% 0px" });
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
    const controls = animate(0, days, {
      duration: 1.2,
      ease: "easeOut",
      onUpdate: (v) => setShown(Math.round(v)),
    });
    return () => controls.stop();
  }, [days, inView, reduced]);

  return (
    <span
      ref={ref}
      className={`font-display tabular-nums ${className}`}
      style={{ fontVariantNumeric: "tabular-nums", minWidth: `${String(days).length}ch` }}
    >
      {shown.toLocaleString("en-US")}
    </span>
  );
}
