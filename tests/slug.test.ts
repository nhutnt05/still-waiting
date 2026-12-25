import { describe, expect, test } from "vitest";
import { makeSlug, shortHash, slugifyName } from "../convex/lib/slug";

describe("slug", () => {
  test("name, days and a 4-char suffix", () => {
    expect(makeSlug("Brody", 1397, "https://x.org/a")).toMatch(/^brody-1397d-[a-z2-9]{4}$/);
  });
  test("no day segment when the date is unknown", () => {
    expect(makeSlug("Stella 1", null, "seed")).toMatch(/^stella-1-[a-z2-9]{4}$/);
  });
  test("deterministic per seed, different across seeds", () => {
    expect(shortHash("a")).toBe(shortHash("a"));
    expect(shortHash("https://x.org/max-1")).not.toBe(shortHash("https://x.org/max-2"));
  });
  test("accents, emoji and empty names", () => {
    expect(slugifyName("Chloé 🐶 (Flora)")).toBe("chloe-flora");
    expect(slugifyName("🐶")).toBe("dog");
  });
});
