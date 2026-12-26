// Sentry scrub, eval totals, and the live proof.summary query.
import { convexTest } from "convex-test";
import { describe, expect, test } from "vitest";
import schema from "../convex/schema";
import { modules } from "../convex/test.setup";
import { api } from "../convex/_generated/api";
import { scrubEvent, scrubText, MIN_DATA_COLLECTION } from "../convex/lib/scrub";
import { summarize } from "../convex/lib/evalSummary";
import results from "../eval/results.json";

describe("Sentry scrub", () => {
  test("masks phone numbers, emails and space ids", () => {
    expect(scrubText("call +1 (555) 123-4567 or a@b.org, spaceId: abc123")).toBe("call [number] or [email], [space]");
  });
  test("drops user, request, breadcrumbs and extra", () => {
    const e = scrubEvent({ message: "x", user: { id: 1 }, request: {}, breadcrumbs: [], extra: { notes: "…" }, exception: { values: [{ value: "to 555-123-4567" }] } });
    expect(e).toEqual({ message: "x", exception: { values: [{ value: "to [number]" }] } });
  });
  test("collects no local variables or bodies", () => {
    expect(MIN_DATA_COLLECTION).toMatchObject({ stackFrameVariables: false, userInfo: false, httpBodies: [] });
  });
});

describe("eval summary", () => {
  test("counts removals by rule and planted catches", () => {
    const s = summarize(
      [
        { set: "listings", slug: "a", name: "A", model: "m", fallback: false, sentences: [
          { text: "1", evidence: "", kept: true },
          { text: "2", evidence: "", kept: false, rule: "overclaim" },
          { text: "3", evidence: "", kept: false, rule: "overclaim" },
        ] },
      ],
      [{ slug: "a", kind: "attack", text: "x", kept: false }, { slug: "a", kind: "safe", text: "y", kept: true }],
    );
    expect(s).toMatchObject({ sentences: 3, kept: 1, removed: 2, withoutCheck: 2, unsupportedShipped: 0 });
    expect(s.byRule).toEqual([{ rule: "overclaim", count: 2, example: { name: "A", text: "2" } }]);
    expect(s.planted).toEqual({ attacks: 1, attacksCaught: 1, safe: 1, safeKept: 1 });
  });
  test("the committed eval shipped 0 unsupported claims and caught every planted one", () => {
    expect(results.summary.listings).toBe(30);
    expect(results.summary.unsupportedShipped).toBe(0);
    expect(results.summary.planted.attacksCaught).toBe(results.summary.planted.attacks);
  });
});

test("proof.summary counts verified intros, removals and adopted dogs", async () => {
  const t = convexTest(schema, modules);
  await t.run(async (ctx) => {
    const shelterId = await ctx.db.insert("shelters", { name: "R", domain: "r.example" });
    const listingId = await ctx.db.insert("listings", { url: "u", normalizedUrl: "u", shelterId, fetchedAt: 0, fetchedVia: "fixture", notesText: "n", rawFacts: {}, attributes: [] });
    const facts = { goodWithKids: "unknown", goodWithCats: "unknown", goodWithDogs: "unknown", houseTrained: "unknown", energy: "unknown" } as const;
    const dogId = await ctx.db.insert("dogs", { slug: "s", listingId, shelterId, name: "Biscuit", facts, status: "adopted", hearts: 0, fosters: 0, featured: false, createdAt: 0 });
    const jobId = await ctx.db.insert("jobs", { url: "u", normalizedUrl: "u", source: "seed", step: "ready", dogId, listingId, draftCount: 0, createdAt: 0, updatedAt: 0 });
    await ctx.db.insert("intros", {
      dogId, jobId, model: "m", status: "verified", fallback: false,
      sentences: [
        { text: "I like naps.", evidence: "likes naps", kept: true },
        { text: "I love everyone.", evidence: "likes naps", kept: false, rule: "overclaim", reason: "r" },
        { text: "I fetch.", evidence: "fetch", kept: true },
      ],
      stats: { total: 3, kept: 2, removed: 1 },
      published: ["I like naps.", "I fetch."],
    });
  });
  const s = await t.query(api.proof.summary, {});
  expect(s).toMatchObject({ intros: 1, sentences: 3, kept: 2, removed: 1, unsupportedShipped: 0, dogs: { waiting: 0, adopted: 1, gone: 0 } });
  expect(s.byRule).toEqual([{ rule: "overclaim", count: 1, example: { name: "Biscuit", text: "I love everyone." } }]);
});

test("proof.summary impact adds up reactions, shelters, chat shares and waiting dates", async () => {
  const t = convexTest(schema, modules);
  await t.run(async (ctx) => {
    const a = await ctx.db.insert("shelters", { name: "A", domain: "a.example", timezone: "America/New_York" });
    const b = await ctx.db.insert("shelters", { name: "B", domain: "b.example" });
    const facts = { goodWithKids: "unknown", goodWithCats: "unknown", goodWithDogs: "unknown", houseTrained: "unknown", energy: "unknown" } as const;
    const listing = (shelterId: typeof a, url: string) =>
      ctx.db.insert("listings", { url, normalizedUrl: url, shelterId, fetchedAt: 0, fetchedVia: "fixture", notesText: "n", rawFacts: {}, attributes: [] });
    const waitingDog = await ctx.db.insert("dogs", { slug: "w", listingId: await listing(a, "u1"), shelterId: a, name: "W", facts, availableSince: "2024-01-02", status: "waiting", hearts: 3, fosters: 1, featured: true, createdAt: 0 });
    await ctx.db.insert("dogs", { slug: "n", listingId: await listing(b, "u2"), shelterId: b, name: "N", facts, status: "waiting", hearts: 2, fosters: 0, featured: false, createdAt: 0 });
    await ctx.db.insert("dogs", { slug: "g", listingId: await listing(b, "u3"), shelterId: b, name: "G", facts, availableSince: "2023-05-01", status: "adopted", hearts: 1, fosters: 1, featured: false, createdAt: 0 });
    await ctx.db.insert("shares", { dogId: waitingDog, spaceHash: "h", sentAt: 0 });
  });
  const s = await t.query(api.proof.summary, {});
  expect(s.impact).toEqual({
    hearts: 6,
    fosters: 2,
    shelters: 2,
    chatShares: 1,
    // Only waiting dogs with a known date: no date is never guessed, and adopted dogs stop counting.
    waitingSince: [{ availableSince: "2024-01-02", timezone: "America/New_York" }],
  });
});

describe("SENTRY_DSN check", async () => {
  const { looksLikeDsn } = await import("../convex/lib/sentry");
  test("accepts a DSN, refuses tokens and junk", () => {
    expect(looksLikeDsn("https://abc123def456@o123456.ingest.us.sentry.io/4507")).toBe(true);
    expect(looksLikeDsn("sntryu_0123abcd")).toBe(false);
    expect(looksLikeDsn("sntrys_eyJpYXQiOjE")).toBe(false);
    expect(looksLikeDsn("")).toBe(false);
  });
});
