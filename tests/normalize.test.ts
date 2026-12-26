import { describe, expect, test } from "vitest";
import {
  containsNormalized,
  normalizeForMatch,
  normalizeText,
  normalizeUrl,
  ownCardSlug,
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
  test("normalizeForMatch keeps a decimal point between digits", () => {
    expect(normalizeForMatch("I'm a 9.5-pound guy.")).toBe("i m a 9.5 pound guy");
    expect(normalizeForMatch("Weighs 3.5 lbs. Loves naps...")).toBe("weighs 3.5 lbs loves naps");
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

describe("ownCardSlug", () => {
  const app = "https://nhutnt05-still-waiting.vercel.app";
  test("reads the slug from our own card link", () => {
    expect(ownCardSlug(`${app}/d/scented-candle-274d-saau`, app)).toBe("scented-candle-274d-saau");
    expect(ownCardSlug(`${app}/d/bobo-211d-yegb/?ref=chat`, app)).toBe("bobo-211d-yegb");
  });
  test("reads the slug from the bot's unfurl link on the Convex site", () => {
    const site = "https://marvelous-mink-544.convex.site";
    expect(ownCardSlug(`${site}/og/scented-candle-274d-saau`, app, site)).toBe("scented-candle-274d-saau");
    expect(ownCardSlug(`${site}/d/scented-candle-274d-saau`, app, site)).toBeNull();
    expect(ownCardSlug(`${app}/og/scented-candle-274d-saau`, app, site)).toBeNull();
  });
  test("ignores other hosts, other paths and a missing app URL", () => {
    expect(ownCardSlug("https://new.shelterluv.com/d/scented-candle-274d-saau", app)).toBeNull();
    expect(ownCardSlug(`${app}/proof`, app)).toBeNull();
    expect(ownCardSlug(`${app}/d/a/b`, app)).toBeNull();
    expect(ownCardSlug(`${app}/d/x`, undefined)).toBeNull();
    expect(ownCardSlug("not a url", app)).toBeNull();
  });
});
