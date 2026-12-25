import { describe, expect, test, vi } from "vitest";

vi.mock("firecrawl", () => ({ Firecrawl: vi.fn() }));
vi.mock("anchorbrowser", () => ({ client: { setConfig: vi.fn() }, Tools: { fetchWebpage: vi.fn() } }));

import { stripContacts } from "../convex/lib/contacts";
import { parseJsonObject } from "../convex/lib/json";
import { findAnimal, parseShelterId, parseShelterluvUrl, shelterNameFromTitle } from "../convex/ingest/shelterluv";
import { notesFromPage, toExtracted } from "../convex/ingest/firecrawl";
import { htmlToText } from "../convex/ingest/anchor";
import { writerUserMessage } from "../convex/writer/prompt";

describe("contacts", () => {
  test("strips emails and US phone numbers and counts them", () => {
    const r = stripContacts("Call (813) 555-0199 or 813.555.0100, or write adopt@shelter.org today.");
    expect(r.text).not.toMatch(/555|@/);
    expect(r.removed).toBe(3);
  });
  test("leaves ordinary numbers alone", () => {
    expect(stripContacts("He is 7 years old and 62 lbs.").removed).toBe(0);
  });
});

describe("parseJsonObject", () => {
  test("takes the outermost object out of chatty or fenced replies", () => {
    expect(parseJsonObject('Sure!\n```json\n{"sentences":[{"text":"a","evidence":"b"}]}\n```')).toEqual({
      sentences: [{ text: "a", evidence: "b" }],
    });
  });
  test("returns null for no JSON or broken JSON", () => {
    expect(parseJsonObject("no json here")).toBeNull();
    expect(parseJsonObject('{"sentences": [')).toBeNull();
  });
});

describe("shelterluv", () => {
  test("parses unique id and prefix from embed URLs only", () => {
    expect(parseShelterluvUrl("https://new.shelterluv.com/embed/animal/DDAR-A-31")).toEqual({
      uniqueId: "DDAR-A-31",
      prefix: "DDAR",
    });
    expect(parseShelterluvUrl("https://example.org/embed/animal/DDAR-A-31")).toBeNull();
    expect(parseShelterluvUrl("https://new.shelterluv.com/matchme/adopt/DDAR/Dog")).toBeNull();
  });
  test("shelter name drops the page suffix from <title>", () => {
    expect(shelterNameFromTitle("Humane Society of Tampa Bay, Inc. | Apply for Adoption: Dog")).toBe(
      "Humane Society of Tampa Bay, Inc.",
    );
    expect(shelterNameFromTitle("Dizzy Dog Animal Rescue")).toBe("Dizzy Dog Animal Rescue");
    expect(shelterNameFromTitle("Shelterluv")).toBeNull();
  });
  test("reads window.shelterId from rendered HTML", () => {
    expect(parseShelterId("<script>window.shelterId = 42542;</script>")).toBe(42542);
    expect(parseShelterId("<html></html>")).toBeNull();
  });
  test("finds the animal by uniqueId with intake date and tags", () => {
    const payload = {
      animals: [
        { uniqueId: "X-A-1", name: "Other", intake_date: "1", attributes: [] },
        { uniqueId: "DDAR-A-31", name: "Brody", intake_date: "1677461645", attributes: ["No cats", { AttributeName: "HW+" }] },
      ],
    };
    expect(findAnimal(payload, "DDAR-A-31")).toEqual({
      uniqueId: "DDAR-A-31",
      name: "Brody",
      intakeUnixSeconds: 1677461645,
      attributes: ["No cats", "HW+"],
    });
    expect(findAnimal(payload, "DDAR-A-99")).toBeNull();
    expect(findAnimal({ nope: true }, "DDAR-A-31")).toBeNull();
  });
});

describe("firecrawl helpers", () => {
  const notes =
    "Meet Brody, a 5 year-old Cattle Dog mix with the perfect mix of playful energy and easygoing charm. He walks calmly on a loose leash.";
  test("notes are trusted only when they appear on the page", () => {
    expect(notesFromPage(notes, `# Brody\n\n${notes.replace("Brody,", "Brody ,")}\n\nAdopt`)).toBe(notes);
    expect(notesFromPage("An extractor paraphrase that is long enough but nowhere on the page at all, sadly.", notes)).toBeNull();
    expect(notesFromPage("Too short.", notes)).toBeNull();
  });
  test("toExtracted keeps only non-empty schema strings", () => {
    expect(toExtracted({ name: " Brody ", breed: "", weight: 5, extra: "x", goodWithCats: "No" })).toEqual({
      name: "Brody",
      goodWithCats: "No",
    });
    expect(toExtracted(null)).toEqual({});
  });
});

describe("anchor + prompt helpers", () => {
  test("htmlToText drops scripts and keeps paragraphs", () => {
    expect(htmlToText("<script>x()</script><p>Hi&nbsp;there</p><p>It&#39;s me</p>")).toBe("Hi there\nIt's me");
  });
  test("writer message carries facts, notes and days", () => {
    const m = writerUserMessage({
      name: "Brody",
      facts: { goodWithKids: "unknown", goodWithCats: "no", goodWithDogs: "unknown", houseTrained: "yes", energy: "unknown" },
      notesText: "NOTES",
      days: null,
    });
    expect(m).toContain("NAME: Brody");
    expect(m).toContain('"goodWithCats":"no"');
    expect(m).toContain("DAYS WAITING: unknown");
    expect(m.endsWith("NOTES")).toBe(true);
  });
});
