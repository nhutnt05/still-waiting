// "What we removed (n)": the trust feature (docs/04 §2.3.4). Visible but quiet: a native
// <details> so it works with keyboard and screen readers for free. Open by default so the check
// is the first thing a visitor sees under the intro; it can still be collapsed.
import { ChevronDown } from "lucide-react";

type Removed = { text: string; reason?: string };

export function RemovedList({ items }: { items: Removed[] }) {
  if (items.length === 0) {
    return (
      <p className="mt-6 text-xs text-ink-soft">
        Every sentence the AI wrote checked out against the shelter's notes. Nothing was removed.
      </p>
    );
  }
  return (
    <details open className="group mt-6 rounded-[10px] border border-edge bg-paper/60 px-4 py-3">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-bold text-ink-soft [&::-webkit-details-marker]:hidden">
        What we removed ({items.length})
        <ChevronDown size={16} strokeWidth={1.75} aria-hidden className="transition-transform group-open:rotate-180" />
      </summary>
      <ul className="mt-3 space-y-3">
        {items.map((r, i) => (
          <li key={i}>
            <span className="sr-only">
              Removed: {r.text} Reason: {r.reason}
            </span>
            <div aria-hidden>
              <p className="font-hand text-base text-ink/50 line-through decoration-strike decoration-2">{r.text}</p>
              {r.reason && <p className="mt-0.5 text-xs text-strike-deep">{r.reason}</p>}
            </div>
          </li>
        ))}
      </ul>
    </details>
  );
}
