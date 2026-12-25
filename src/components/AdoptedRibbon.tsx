// Adopted state (docs/04 §2.3.9): the orange counter tag becomes a sage ribbon.
// The day count is the real span from the shelter's date to when we saw the listing close.
// "gone" = the listing disappeared without saying "adopted": a quiet grey tag, no celebration,
// because we don't know where the dog went (AGENTS.md rule 4).
import { daysWaiting } from "../../convex/lib/days";

export function AdoptedRibbon({
  availableSince,
  adoptedAt,
  timezone,
  status = "adopted",
}: {
  availableSince: string | null;
  adoptedAt: number | null;
  timezone: string | null;
  status?: "adopted" | "gone";
}) {
  const days = adoptedAt ? daysWaiting(availableSince, adoptedAt, timezone ?? undefined) : null;
  const gone = status === "gone";
  return (
    <div
      className={`relative inline-flex items-center gap-2 rounded-[10px] py-3 pl-9 pr-5 ${gone ? "bg-edge text-ink" : "bg-sage text-white"}`}
      style={{ boxShadow: "inset 0 -2px 0 rgba(42,36,32,.18)" }}
    >
      <span
        aria-hidden
        className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 rounded-full bg-paper"
        style={{ boxShadow: "inset 0 1px 2px rgba(42,36,32,.35)" }}
      />
      <span className="font-display text-xl">
        {gone ? "No longer listed" : <>Adopted <span aria-hidden>🎉</span></>}
        {days !== null && days >= 0 && (
          <span className="font-body text-base font-bold">
            {" after "}
            {days.toLocaleString("en-US")} days{gone ? " on the list" : ""}
          </span>
        )}
      </span>
    </div>
  );
}
