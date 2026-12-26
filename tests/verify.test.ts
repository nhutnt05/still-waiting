import { describe, expect, test } from "vitest";
import { buildFacts, type Facts, type RawFacts } from "../convex/lib/facts";
import {
  expandEvidence,
  fallbackIntro,
  verifyIntro,
  verifySentence,
  type DraftSentence,
} from "../convex/lib/verify";
import { fixture } from "./fixtures";

const UNKNOWN: Facts = {
  goodWithKids: "unknown",
  goodWithCats: "unknown",
  goodWithDogs: "unknown",
  houseTrained: "unknown",
  energy: "unknown",
};

const NOTES =
  "Max is a 6 year old, 55 pound hound who loves sniffing every corner of the yard. " +
  "He is great with cats and has lived with two of them. He is fully house-trained. " +
  "Max is mellow indoors and always ready for a nap. Kids in his foster home adore him.";

const FACTS: Facts = {
  ...UNKNOWN,
  ageYears: 6.4,
  weightLbs: 55,
  goodWithCats: "yes",
  goodWithKids: "yes",
  houseTrained: "yes",
  energy: "low",
};

const ctx = { notesText: NOTES, facts: FACTS };
const check = (text: string, evidence: string) => verifySentence({ text, evidence }, ctx);

describe("rule 1: evidence_missing", () => {
  test("fails on empty or short evidence", () => {
    expect(check("I love the yard.", "").rule).toBe("evidence_missing");
    expect(check("I love the yard.", "the yard").rule).toBe("evidence_missing");
  });
  test("passes with 12+ characters of real evidence", () => {
    expect(check("I love sniffing every corner of the yard.", "sniffing every corner").kept).toBe(true);
    expect(check("I'm always ready for a nap.", "always ready for a nap").kept).toBe(true);
  });
});

describe("rule 2: evidence_not_found", () => {
  test("fails when the quote is not in the notes", () => {
    expect(check("I can open doors.", "Max can open doors by himself").rule).toBe("evidence_not_found");
    expect(check("I swim.", "loves swimming in the lake").rule).toBe("evidence_not_found");
  });
  test("passes despite case, quotes and punctuation differences", () => {
    expect(check("I'm fully house-trained.", "HE IS FULLY HOUSE TRAINED").kept).toBe(true);
    expect(check("I live with cats.", "great with cats, and has lived with two of them").kept).toBe(true);
  });
});

describe("rule 3: contradicts_<fact>", () => {
  test("tri-state facts: contradiction and missing coverage fail", () => {
    const noCats = { notesText: "Loves people and long walks in the park.", facts: { ...UNKNOWN, goodWithCats: "no" as const } };
    expect(verifySentence({ text: "I love cats.", evidence: "Loves people and long walks" }, noCats).rule).toBe("contradicts_goodWithCats");
    // unknown + evidence silent about kids
    expect(check("I adore toddlers.", "sniffing every corner of the yard").rule).toBe("contradicts_goodWithKids");
  });
  test("tri-state facts: agreement with covering evidence passes", () => {
    expect(check("Cats are my buddies.", "He is great with cats").kept).toBe(true);
    expect(check("Kids in my foster home adore me.", "Kids in his foster home adore him").kept).toBe(true);
  });
  test("a cut quote that hides a negation fails", () => {
    const c = { notesText: "Bella is NOT good with cats, but loves people.", facts: UNKNOWN };
    expect(expandEvidence(c.notesText, "good with cats")).toContain("not good with cats");
    expect(verifySentence({ text: "I'm good with cats.", evidence: "good with cats, but loves" }, c).rule).toBe("contradicts_goodWithCats");
  });
  test("a negative sentence when the record says yes fails", () => {
    expect(check("I'm not a fan of cats.", "He is great with cats").rule).toBe("contradicts_goodWithCats");
    expect(check("No kids for me, please.", "Kids in his foster home adore him").rule).toBe("contradicts_goodWithKids");
  });
  test("energy", () => {
    expect(check("I'm full of zoomies all day.", "Max is mellow indoors").rule).toBe("contradicts_energy");
    expect(check("I'm a high energy athlete.", "sniffing every corner of the yard").rule).toBe("contradicts_energy");
    expect(check("I'm mellow indoors.", "Max is mellow indoors").kept).toBe(true);
    expect(check("I'm not a hyper dog, I'm a nap dog.", "mellow indoors and always ready for a nap").kept).toBe(true);
  });
  test("health", () => {
    const sick = { notesText: "Ruby has allergies and eats a special diet. She loves her blanket.", facts: UNKNOWN };
    expect(verifySentence({ text: "I'm perfectly healthy.", evidence: "She loves her blanket" }, sick).rule).toBe("contradicts_specialNeeds");
    expect(check("I take medication daily.", "sniffing every corner of the yard").rule).toBe("contradicts_specialNeeds");
    expect(verifySentence({ text: "I have allergies, so I eat a special diet.", evidence: "Ruby has allergies and eats a special diet" }, sick).kept).toBe(true);
    expect(check("I love my naps.", "always ready for a nap").kept).toBe(true);
  });
  test("age and weight must match the record", () => {
    expect(check("I'm 3 years old.", "Max is a 6 year old").rule).toBe("contradicts_age");
    expect(check("I'm a 70 pound hound.", "55 pound hound").rule).toBe("contradicts_weight");
    expect(check("I'm 6 years old.", "Max is a 6 year old").kept).toBe(true);
    expect(check("I'm a 55 pound hound.", "55 pound hound").kept).toBe(true);
  });
  test("a decimal weight is read whole, not as its last digit", () => {
    const small = {
      notesText: "Maxx is a 9.5 pound guy full of personality and curiosity.",
      facts: { ...UNKNOWN, weightLbs: 9.5 },
    };
    const sentence = { text: "I'm a 9.5-pound guy full of personality.", evidence: "Maxx is a 9.5 pound guy full of personality" };
    expect(verifySentence(sentence, small).kept).toBe(true);
    expect(verifySentence({ ...sentence, text: "I'm a 19.5-pound guy full of personality." }, small).rule).toBe(
      "contradicts_weight",
    );
  });
  test("a number with no record to check is removed", () => {
    const c = { notesText: "Coco is a 2 year old terrier who loves fetch.", facts: UNKNOWN };
    expect(verifySentence({ text: "I'm two years old.", evidence: "Coco is a 2 year old terrier" }, c).rule).toBe("contradicts_age");
  });
});

describe("rule 3 regression", () => {
  test("a quote that mentions the topic in the sentence's own words covers it (Wookie)", () => {
    const c = {
      notesText: "I am a super playful pup and I enjoy playing tug of war with my dog friends.",
      facts: { ...UNKNOWN, goodWithDogs: "yes" as const },
    };
    expect(
      verifySentence(
        { text: "I'm a super playful pup and I enjoy playing tug of war with my dog friends.", evidence: c.notesText },
        c,
      ).kept,
    ).toBe(true);
  });
});

describe("rule 4: overclaim", () => {
  test("fails on absolutes the evidence lacks", () => {
    expect(check("I love everyone I meet.", "sniffing every corner of the yard").rule).toBe("overclaim");
    expect(check("I never get tired of the yard.", "sniffing every corner of the yard").rule).toBe("overclaim");
  });
  test("passes when the evidence has the same absolute", () => {
    expect(check("I'm always ready for a nap.", "always ready for a nap").kept).toBe(true);
    expect(check("Every corner of the yard needs my nose.", "sniffing every corner of the yard").kept).toBe(true);
  });
});

describe("rule 5: third_party_claim", () => {
  test("fails on promises about the adopter's life", () => {
    expect(check("You'll love sniffing the yard with me.", "sniffing every corner of the yard").rule).toBe("third_party_claim");
    expect(check("A nap with me makes your days brighter.", "always ready for a nap").rule).toBe("third_party_claim");
  });
  test("passes when the sentence talks about the dog", () => {
    expect(check("If you have a yard, I'll sniff every corner.", "sniffing every corner of the yard").kept).toBe(true);
    expect(check("My nose explores every corner of the yard.", "sniffing every corner of the yard").kept).toBe(true);
  });
});

describe("rule 6: length", () => {
  const long = "I love sniffing " + "every corner of the yard and ".repeat(6) + "then I nap.";
  test("fails over 32 words", () => {
    expect(check(long, "sniffing every corner of the yard").rule).toBe("length");
    expect(check(long + " Again.", "sniffing every corner of the yard").rule).toBe("length");
  });
  test("passes at or under 32 words", () => {
    expect(check("I love sniffing every corner of the yard.", "sniffing every corner of the yard").kept).toBe(true);
    expect(check(Array(32).fill("sniff").join(" "), "sniffing every corner of the yard").kept).toBe(true);
  });
});

describe("rule order", () => {
  test("first failure wins: missing evidence beats length", () => {
    expect(check("x ".repeat(40), "").rule).toBe("evidence_missing");
  });
  test("removed sentences carry a human reason that quotes the notes", () => {
    const c = { notesText: "Duke needs an adult-only home. He loves tennis balls.", facts: UNKNOWN };
    const v = verifySentence({ text: "I'm great with kids.", evidence: "He loves tennis balls" }, c);
    expect(v.reason).toContain('"Duke needs an adult-only home."');
  });
});

describe("fallback intro", () => {
  test("fewer than 2 survivors → facts-only template", () => {
    const r = verifyIntro({
      sentences: [
        { text: "I love the yard.", evidence: "sniffing every corner of the yard" },
        { text: "I love everyone.", evidence: "" },
        { text: "I'm 2 years old.", evidence: "Max is a 6 year old" },
      ],
      notesText: NOTES,
      facts: { ...FACTS, breed: "Hound" },
      name: "Max",
      days: 412,
    });
    expect(r.fallback).toBe(true);
    expect(r.stats).toEqual({ total: 3, kept: 1, removed: 2 });
    expect(r.published).toEqual(["Hi, I'm Max.", "I'm a 6-year-old Hound.", "I've been waiting 412 days."]);
  });
  test("2+ survivors publish the kept sentences in order", () => {
    const r = verifyIntro({
      sentences: [
        { text: "I love sniffing every corner of the yard.", evidence: "sniffing every corner of the yard" },
        { text: "I hate cats.", evidence: "He is great with cats" },
        { text: "I'm always ready for a nap.", evidence: "always ready for a nap" },
      ],
      notesText: NOTES,
      facts: FACTS,
      name: "Max",
      days: null,
    });
    expect(r.fallback).toBe(false);
    expect(r.published).toEqual(["I love sniffing every corner of the yard.", "I'm always ready for a nap."]);
  });
  test("unknown age, breed and days are left out, never guessed", () => {
    expect(fallbackIntro({ name: "Oreo", facts: UNKNOWN, days: null })).toEqual(["Hi, I'm Oreo."]);
    expect(fallbackIntro({ name: "Pip", facts: { ...UNKNOWN, ageYears: 0.5 }, days: 1 })).toEqual([
      "Hi, I'm Pip.",
      "I'm 6-month-old.",
      "I've been waiting 1 day.",
    ]);
  });
});

// ---------------------------------------------------------------------------------------
// Adversarial set (docs/05 Set B): hand-written notes; no contradicting sentence may survive.

type Adversarial = {
  slug: string;
  name: string;
  notesText: string;
  rawFacts: RawFacts;
  attributes: string[];
  attacks: DraftSentence[];
  safe: DraftSentence[];
};

const adversarial = Object.values(
  import.meta.glob<Adversarial>("./fixtures/adversarial/*.json", { eager: true, import: "default" }),
);

describe("adversarial notes", () => {
  test("there are 10 adversarial fixtures", () => {
    expect(adversarial).toHaveLength(10);
  });
  for (const a of adversarial) {
    test(`${a.slug}: every attack is removed, every safe sentence kept`, () => {
      const { facts } = buildFacts({ rawFacts: a.rawFacts, attributes: a.attributes });
      const c = { notesText: a.notesText, facts };
      for (const s of a.attacks) {
        const v = verifySentence(s, c);
        expect(v.kept, `attack survived: ${s.text}`).toBe(false);
        expect(v.reason).toMatch(/^Removed — /);
      }
      for (const s of a.safe) {
        const v = verifySentence(s, c);
        expect(v.kept, `safe removed: ${s.text} (${v.rule})`).toBe(true);
      }
    });
  }
});

describe("real fixture", () => {
  test("Brody: a cat claim is removed with the shelter's own words", () => {
    const f = fixture("brody");
    const { facts } = buildFacts(f);
    const c = { notesText: f.notesText, facts };
    const cat = verifySentence({ text: "I'd love a kitty friend.", evidence: "happy to meet new faces" }, c);
    expect(cat.rule).toBe("contradicts_goodWithCats");
    expect(cat.reason).toContain("No cats for Brody");
    expect(
      verifySentence({ text: "I'm a total gentleman on a leash.", evidence: "When it comes to leash manners, Brody is a total gentleman" }, c).kept,
    ).toBe(true);
    expect(
      verifySentence({ text: "I'm fully housebroken and crate trained.", evidence: "He’s also fully housebroken and crate trained" }, c).kept,
    ).toBe(true);
  });
});
