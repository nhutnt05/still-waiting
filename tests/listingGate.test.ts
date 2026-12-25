import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { looksLikeDogListing } from "../convex/lib/listingGate";
import { sharesContentWord, verifySentence } from "../convex/lib/verify";
import { buildFacts } from "../convex/lib/facts";

const DIR = join(__dirname, "fixtures", "listings");

describe("listing gate", () => {
  test.each(readdirSync(DIR))("real listing %s passes", (file) => {
    const f = JSON.parse(readFileSync(join(DIR, file), "utf8")) as {
      notesText: string;
      rawFacts: { breed?: string };
      attributes?: string[];
    };
    expect(looksLikeDogListing([f.notesText, f.rawFacts.breed ?? "", ...(f.attributes ?? [])].join(" "))).toBe(true);
  });

  test.each([
    "This domain is for use in documentation examples without needing permission. Avoid use in operations.",
    "Данный домен предназначен для использования в примерах документации без необходимости получения предварительного разрешения.",
    "Our quarterly results beat expectations, with revenue up 12% on strong demand in Asia.",
    "Welcome to our shelter! Opening hours are 9 to 5.",
  ])("non-listing page is refused: %s", (text) => {
    expect(looksLikeDogListing(text)).toBe(false);
  });
});

describe("evidence must relate to the sentence (rule 3b)", () => {
  const notes =
    "Данный домен предназначен для использования в примерах документации. Brody loves long walks and squeaky toys.";
  const ctx = { notesText: notes, facts: buildFacts({ rawFacts: {}, attributes: [] }).facts };

  test("a real quote stapled to an invented line is removed", () => {
    const v = verifySentence(
      {
        text: "Hi, I'm here looking for my special someone to take me home.",
        evidence: "предназначен для использования в примерах документации",
      },
      ctx,
    );
    expect(v).toMatchObject({ kept: false, rule: "evidence_unrelated" });
  });

  test("a paraphrase that shares a word is kept", () => {
    const v = verifySentence({ text: "I love a long walk.", evidence: "Brody loves long walks" }, ctx);
    expect(v.kept).toBe(true);
  });

  test("stems match on the first four letters", () => {
    expect(sharesContentWord("Squeaky toys are my thing", "loves long walks and squeaky toys")).toBe(true);
    expect(sharesContentWord("I am so ready for you", "loves long walks and squeaky toys")).toBe(false);
  });
});

describe("photo type sniffing", async () => {
  const { sniffImageType } = await import("../convex/lib/imageType");
  test("recognises images by their first bytes", () => {
    expect(sniffImageType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0]))).toBe("image/jpeg");
    expect(sniffImageType(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe("image/png");
    expect(sniffImageType(new Uint8Array([0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x45, 0x42, 0x50]))).toBe("image/webp");
    expect(sniffImageType(new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]))).toBe("image/gif");
  });
  test("rejects HTML and empty files", () => {
    expect(sniffImageType(new TextEncoder().encode("<!doctype html>"))).toBeNull();
    expect(sniffImageType(new Uint8Array([]))).toBeNull();
  });
});
