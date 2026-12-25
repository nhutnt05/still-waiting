import { describe, expect, test } from "vitest";
import {
  attributeEffects,
  buildFacts,
  isoFromUnixSeconds,
  parseAgeYears,
  parseDate,
  parseEnergy,
  parseSex,
  parseTri,
  parseWeightLbs,
} from "../convex/lib/facts";
import { fixture, fixtures } from "./fixtures";

describe("parseTri", () => {
  test("plain yes / no", () => {
    expect(parseTri("Yes", "goodWithCats")).toBe("yes");
    expect(parseTri("No", "goodWithCats")).toBe("no");
    expect(parseTri("", "goodWithCats")).toBe("unknown");
    expect(parseTri(undefined, "goodWithKids")).toBe("unknown");
  });
  test("negative phrases win", () => {
    expect(parseTri("Not Good with Cats", "goodWithCats")).toBe("no");
    expect(parseTri("No dogs", "goodWithDogs")).toBe("no");
    expect(parseTri("House training may be needed", "houseTrained")).toBe("no");
  });
  test("hedges stay unknown", () => {
    expect(parseTri("Dog Selective", "goodWithDogs")).toBe("unknown");
    expect(parseTri("Likely Housebroken", "houseTrained")).toBe("unknown");
    expect(
      parseTri("Requires slow and guided introductions to other dogs", "goodWithDogs"),
    ).toBe("unknown");
  });
  test("positive phrases", () => {
    expect(parseTri("Plays Well with Other Dogs", "goodWithDogs")).toBe("yes");
    expect(parseTri("Lived with children", "goodWithKids")).toBe("yes");
    expect(parseTri("Fully housebroken.", "houseTrained")).toBe("yes");
    expect(parseTri("Yes, with older children (10+)", "goodWithKids")).toBe("yes");
  });
  test("qualified descriptions without a clear yes stay unknown", () => {
    expect(parseTri("Older, dog-savvy kids (8–10+)", "goodWithKids")).toBe("unknown");
    expect(parseTri("Crate Trained", "houseTrained")).toBe("unknown");
  });
});

describe("attribute tags", () => {
  test("shelterluv tags map to facts", () => {
    expect(attributeEffects("No cats")).toEqual([{ field: "goodWithCats", value: "no" }]);
    expect(attributeEffects("Single Dog Home")).toEqual([{ field: "goodWithDogs", value: "no" }]);
    expect(attributeEffects("Housetrained")).toEqual([{ field: "houseTrained", value: "yes" }]);
    expect(attributeEffects("House training may be needed")).toEqual([
      { field: "houseTrained", value: "no" },
    ]);
    expect(attributeEffects("Active/Playful")).toEqual([{ field: "energy", value: "high" }]);
    expect(attributeEffects("HW+")).toEqual([
      { field: "specialNeeds", value: "heartworm positive" },
    ]);
  });
  test("promotional or vague tags have no effect", () => {
    expect(attributeEffects("☃️🌲 HOME FOR THE HOWLIDAYS - 50% Off Adoption Fee 🌲☃️")).toEqual([]);
    expect(attributeEffects("Spirited Sidekick")).toEqual([]);
    expect(attributeEffects("Dog Selective")).toEqual([]);
  });
});

describe("numbers, sex, energy", () => {
  test("age", () => {
    expect(parseAgeYears("7Y/1M/0W")).toBe(7.1);
    expect(parseAgeYears("1Y/8M/2W")).toBe(1.7);
    expect(parseAgeYears("5 years")).toBe(5);
    expect(parseAgeYears("8 months")).toBe(0.7);
    expect(parseAgeYears("senior")).toBeUndefined();
  });
  test("weight", () => {
    expect(parseWeightLbs("62 lbs")).toBe(62);
    expect(parseWeightLbs("8.2 lbs")).toBe(8.2);
    expect(parseWeightLbs("20 kg")).toBe(44.1);
    expect(parseWeightLbs("")).toBeUndefined();
  });
  test("sex", () => {
    expect(parseSex("Male")).toBe("male");
    expect(parseSex("Spayed Female")).toBe("female");
    expect(parseSex("")).toBeUndefined();
  });
  test("energy", () => {
    expect(parseEnergy("Fairly high but not obnoxious")).toBe("high");
    expect(parseEnergy("High energy needs; thrives in a moderately active home.")).toBe("high");
    expect(parseEnergy("Mellow couch buddy")).toBe("low");
    expect(parseEnergy("Fun-Loving Friend")).toBe("unknown");
  });
});

describe("dates", () => {
  test("formats", () => {
    expect(parseDate("2023-02-27")).toBe("2023-02-27");
    expect(parseDate("2023-02-27T10:00:00Z")).toBe("2023-02-27");
    expect(parseDate("02/27/2023")).toBe("2023-02-27");
    expect(parseDate("February 27, 2023")).toBe("2023-02-27");
    expect(parseDate("27 Feb 2023")).toBe("2023-02-27");
    expect(parseDate("1677456000")).toBe("2023-02-27");
  });
  test("invalid or vague dates are undefined", () => {
    expect(parseDate("2023-02-30")).toBeUndefined();
    expect(parseDate("a long time")).toBeUndefined();
    expect(parseDate("")).toBeUndefined();
  });
  test("unix seconds", () => {
    expect(isoFromUnixSeconds(1677456000)).toBe("2023-02-27");
    expect(isoFromUnixSeconds(0)).toBeUndefined();
  });
});

describe("buildFacts on real fixtures", () => {
  test("Brody: no cats, house trained, date from intake", () => {
    const { facts, availableSince } = buildFacts(fixture("brody"));
    expect(facts.goodWithCats).toBe("no");
    expect(facts.houseTrained).toBe("yes");
    expect(facts.goodWithKids).toBe("unknown");
    expect(facts.sex).toBe("male");
    expect(facts.weightLbs).toBe(62);
    expect(availableSince).toBe("2023-02-27");
  });
  test("Stella 1: tags give no cats, no dogs, heartworm positive", () => {
    const { facts } = buildFacts(fixture("stella-1"));
    expect(facts.goodWithCats).toBe("no");
    expect(facts.goodWithDogs).toBe("no");
    expect(facts.specialNeeds).toContain("heartworm positive");
  });
  test("Kane: 'Single Dog Home' in specialNeeds text becomes goodWithDogs no", () => {
    const { facts } = buildFacts(fixture("kane"));
    expect(facts.goodWithDogs).toBe("no");
    expect(facts.specialNeeds).toBeUndefined();
  });
  test("Maxx Rebo: adult-only home → kids no, high energy", () => {
    const { facts } = buildFacts(fixture("maxx-rebo"));
    expect(facts.goodWithKids).toBe("no");
    expect(facts.goodWithDogs).toBe("no");
    expect(facts.energy).toBe("high");
  });
  test("Duncan: deaf is kept as a special need", () => {
    const { facts } = buildFacts(fixture("duncan"));
    expect(facts.specialNeeds).toBe("deaf");
    expect(facts.goodWithDogs).toBe("yes");
  });
  test("conflicting sources become unknown", () => {
    const { facts } = buildFacts({
      rawFacts: { goodWithCats: "Yes" },
      attributes: ["No cats"],
    });
    expect(facts.goodWithCats).toBe("unknown");
  });
  test("Shelterluv intake timestamp wins over page text", () => {
    const { availableSince } = buildFacts({
      rawFacts: { intakeDateText: "2020-01-01" },
      attributes: [],
      intakeUnixSeconds: 1677456000,
    });
    expect(availableSince).toBe("2023-02-27");
  });
  test("every fixture builds, has a date and a name", () => {
    const names = Object.keys(fixtures);
    expect(names.length).toBe(20);
    for (const name of names) {
      const f = fixtures[name];
      const { facts, availableSince } = buildFacts(f);
      expect(availableSince, name).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(f.rawFacts.name, name).toBeTruthy();
      expect(["yes", "no", "unknown"]).toContain(facts.goodWithCats);
    }
  });
});
