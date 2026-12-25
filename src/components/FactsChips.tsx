// Facts from the shelter's record (docs/04 §2.3.5). Yes / no / unknown; unknown is shown in grey,
// never hidden and never guessed.
import { Check, HelpCircle, X } from "lucide-react";

type Tri = "yes" | "no" | "unknown";
type Facts = {
  goodWithKids: Tri;
  goodWithCats: Tri;
  goodWithDogs: Tri;
  houseTrained: Tri;
  energy: "high" | "medium" | "low" | "unknown";
};

function Chip({ label, value }: { label: string; value: Tri }) {
  const style =
    value === "yes"
      ? "border-sage/40 bg-sage/10 text-sage-deep"
      : value === "no"
        ? "border-strike/30 bg-strike/5 text-strike-deep"
        : "border-edge bg-paper text-ink-soft";
  const Icon = value === "yes" ? Check : value === "no" ? X : HelpCircle;
  const spoken = value === "yes" ? "yes" : value === "no" ? "no" : "unknown";
  return (
    <li className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${style}`}>
      <Icon size={14} strokeWidth={2} aria-hidden />
      {label}
      <span className="sr-only">: {spoken}</span>
      {value === "unknown" && <span aria-hidden className="font-normal">· unknown</span>}
    </li>
  );
}

export function FactsChips({ facts }: { facts: Facts }) {
  const energy = facts.energy === "unknown" ? "Energy" : `${facts.energy[0].toUpperCase()}${facts.energy.slice(1)} energy`;
  return (
    <ul className="flex flex-wrap gap-2" aria-label="From the shelter's record">
      <Chip label="Good with kids" value={facts.goodWithKids} />
      <Chip label="Good with cats" value={facts.goodWithCats} />
      <Chip label="Good with dogs" value={facts.goodWithDogs} />
      <Chip label="House-trained" value={facts.houseTrained} />
      <Chip label={energy} value={facts.energy === "unknown" ? "unknown" : "yes"} />
    </ul>
  );
}
