// The orange kennel tag with a punched hole that holds the counter (docs/04 §1 Shape).
// No date → "Long stay (per shelter)"; a number is never guessed.
import { DayCounter, useDays } from "./DayCounter";

type Props = {
  availableSince: string | null;
  timezone?: string | null;
  size?: "sm" | "lg";
};

export function KennelTag({ availableSince, timezone, size = "sm" }: Props) {
  const days = useDays(availableSince, timezone);
  const big = size === "lg";
  return (
    <div
      className={`relative inline-flex items-center gap-3 rounded-[10px] bg-tag text-ink ${
        big ? "py-3 pl-9 pr-5" : "py-1.5 pl-7 pr-3"
      }`}
      style={{ boxShadow: "inset 0 -2px 0 rgba(42,36,32,.18)" }}
      aria-label={days === null ? "Long stay, per shelter" : `${days} days waiting`}
      role="img"
    >
      <span
        aria-hidden
        className={`absolute left-2.5 top-1/2 -translate-y-1/2 rounded-full bg-paper ${big ? "h-3.5 w-3.5" : "h-2.5 w-2.5"}`}
        style={{ boxShadow: "inset 0 1px 2px rgba(42,36,32,.35)" }}
      />
      {days === null ? (
        <span className={`font-bold ${big ? "text-base" : "text-xs"}`}>Long stay (per shelter)</span>
      ) : (
        <span className="flex flex-wrap items-baseline gap-x-2" aria-hidden>
          <DayCounter
            days={days}
            className={big ? "text-[44px] leading-none min-[400px]:text-3xl md:text-[80px]" : "text-xl leading-none"}
          />
          <span className={`font-bold ${big ? "text-base" : "text-xs"}`}>{days === 1 ? "day" : "days"} waiting</span>
        </span>
      )}
    </div>
  );
}
