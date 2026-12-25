// Page and share titles (docs/04 §4): "Biscuit — 412 days waiting · Still Waiting".
// Shared by the browser <title> and the OpenGraph page so they always match.

export function ogTitle(name: string, days: number | null, status: "waiting" | "adopted" | "gone"): string {
  if (status === "adopted") return `${name} found a home · Still Waiting`;
  if (status === "gone") return `${name} is no longer listed · Still Waiting`;
  if (days === null || days < 0) return `${name} — long stay · Still Waiting`;
  return `${name} — ${days.toLocaleString("en-US")} ${days === 1 ? "day" : "days"} waiting · Still Waiting`;
}
