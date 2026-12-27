// Page and share titles (docs/04 §4): "Biscuit — 412 days waiting · Still Waiting".
// Shared by the browser <title> and the OpenGraph page so they always match.

export function ogTitle(name: string, days: number | null, status: "waiting" | "adopted" | "gone"): string {
  if (status === "adopted") return `${name} found a home · Still Waiting`;
  if (status === "gone") return `${name} is no longer listed · Still Waiting`;
  if (days === null || days < 0) return `${name} — long stay · Still Waiting`;
  return `${name} — ${days.toLocaleString("en-US")} ${days === 1 ? "day" : "days"} waiting · Still Waiting`;
}

/**
 * Share text for a shelter's ranked list (/shelter/:scanId). The longest wait leads the title;
 * the description totals the ranked dogs with the same day math the page uses. Dogs without a
 * readable intake date are left out of the total, never guessed.
 */
export function shelterShareText(
  shelterName: string | null,
  totalDogs: number | null,
  ranked: ReadonlyArray<{ name: string; days: number | null }>,
): { title: string; description: string } {
  const shelter = shelterName ?? "this shelter";
  const counted = ranked.filter((d): d is { name: string; days: number } => d.days !== null && d.days >= 0);
  const first = counted[0];
  const n = (x: number) => x.toLocaleString("en-US");
  const title = first
    ? `At ${shelter}, ${first.name} has waited ${n(first.days)} ${first.days === 1 ? "day" : "days"} · Still Waiting`
    : `The dogs who've waited longest at ${shelter} · Still Waiting`;
  const listed = totalDogs !== null ? `${n(totalDogs)} dogs are listed. ` : "";
  const total = counted.reduce((a, d) => a + d.days, 0);
  const together = counted.length > 1 ? `Together, the ${counted.length} who've waited longest have waited ${n(total)} days. ` : "";
  return { title, description: `${listed}${together}Meet them, in their own words, checked against the shelter's notes.` };
}
