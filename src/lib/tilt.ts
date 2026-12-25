// Stable "pinned by hand" rotation between -1.5° and 1.5°, seeded by slug (docs/04 §1).
export function tiltFor(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619) >>> 0;
  return Math.round(((h % 3001) / 1000 - 1.5) * 100) / 100;
}

export function formatSince(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}
