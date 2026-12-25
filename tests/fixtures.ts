// Loads the P1 listing snapshots (tests/fixtures/listings/*.json) without fs,
// so the tests run in the edge-runtime environment.
import type { RawFacts } from "../convex/lib/facts";

export type ListingFixture = {
  url: string;
  shelterName: string;
  notesText: string;
  rawFacts: RawFacts;
  attributes: string[];
  featured: boolean;
  source?: { kind: "shelterluv"; shelterId: number; uniqueId: string };
};

const files = import.meta.glob<ListingFixture>("./fixtures/listings/*.json", {
  eager: true,
  import: "default",
});

export const fixtures: Record<string, ListingFixture> = Object.fromEntries(
  Object.entries(files).map(([path, data]) => [
    path.replace(/^.*\//, "").replace(/-new-shelterluv-com\.json$/, ""),
    data,
  ]),
);

export function fixture(name: string): ListingFixture {
  const f = fixtures[name];
  if (!f) throw new Error(`missing fixture ${name}`);
  return f;
}
