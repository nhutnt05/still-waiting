import { describe, expect, test } from "vitest";
import {
  containsNormalized,
  normalizeForMatch,
  normalizeText,
  normalizeUrl,
} from "../convex/lib/normalize";
import { fixture } from "./fixtures";

describe("normalizeText", () => {
  test("lowercases, collapses whitespace, trims", () => {
    expect(normalizeText("  Meet   BRODY\n\tthe  dog ")).toBe("meet brody the dog");
  });
  test("curly quotes and dashes become ASCII", () => {
    expect(normalizeText("He’s “perfect” — truly")).toBe(`he's "perfect" - truly`);
  });
  test("strips emoji and bullets", () => {
    expect(normalizeText("☃️🌲 HOME FOR THE HOWLIDAYS 🌲☃️")).toBe("home for the howlidays");
    expect(normalizeText("• loves walks ● naps")).toBe("loves walks naps");
  });
  test("NFKC folds full-width and ligature forms", () => {
    expect(normalizeText("ﬁve ＤＯＧＳ")).toBe("five dogs");
  });
});

describe("containsNormalized", () => {
  const notes = fixture("brody").notesText;
  test("finds a quote despite curly apostrophes and punctuation", () => {
    expect(containsNormalized(notes, "He's also fully housebroken and crate trained")).toBe(true);
  });
  test("finds a quote that drops an em dash", () => {
    expect(containsNormalized(notes, "No cats for Brody please")).toBe(true);
  });
  test("rejects a quote that is not in the notes", () => {
    expect(containsNormalized(notes, "Brody loves cats")).toBe(false);
  });
  test("empty evidence never matches", () => {
    expect(containsNormalized(notes, "  ...  ")).toBe(false);
  });
  test("normalizeForMatch removes punctuation", () => {
    expect(normalizeForMatch("crate-trained, (8–10+)")).toBe("crate trained 8 10");
  });
});

describe("normalizeUrl", () => {
  test("drops query, hash, trailing slash and www", () => {
    expect(normalizeUrl("https://WWW.Example.org/adopt/Brody/?utm=x#top")).toBe(
      "https://example.org/adopt/Brody",
    );
  });
  test("http and https dedupe to the same key", () => {
    expect(normalizeUrl("http://new.shelterluv.com/embed/animal/DDAR-A-31")).toBe(
      normalizeUrl("https://new.shelterluv.com/embed/animal/DDAR-A-31/"),
    );
  });
  test("rejects non-http, localhost, IPs and junk", () => {
    expect(normalizeUrl("ftp://example.org/x")).toBeNull();
    expect(normalizeUrl("http://localhost:3000/dog")).toBeNull();
    expect(normalizeUrl("http://127.0.0.1/dog")).toBeNull();
    expect(normalizeUrl("http://[::1]/dog")).toBeNull();
    expect(normalizeUrl("not a url")).toBeNull();
  });
});
