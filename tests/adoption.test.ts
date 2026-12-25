// Daily adoption check: the pure decision, the re-check with mocked fetches, and the DB side.
import { convexTest } from "convex-test";
import { describe, expect, test, vi } from "vitest";
import schema from "../convex/schema";
import { modules } from "../convex/test.setup";
import { internal } from "../convex/_generated/api";
import { decideStatus, recheckListing, type RecheckDeps } from "../convex/lib/adoption";

describe("decideStatus", () => {
  test.each([
    [{ pageText: "Great news! Biscuit has been adopted." }, "adopted"],
    [{ pageText: "Status: Adopted" }, "adopted"],
    [{ pageText: "Biscuit found his forever home in May." }, "adopted"],
    [{ httpStatus: 404, pageText: "" }, "gone"],
    [{ httpStatus: 410 }, "gone"],
    [{ httpStatus: 200, pageText: "This animal is no longer available." }, "gone"],
    [{ listed: false }, "gone"],
    [{ listed: true }, "waiting"],
    [{ httpStatus: 200, pageText: "Biscuit is available for adoption. Adopt me!" }, "waiting"],
    [{ httpStatus: 200, pageText: "Fill in our adoption application to adopt a dog." }, "waiting"],
    [{ httpStatus: 500, pageText: "" }, "waiting"],
    [{}, "waiting"],
  ] as const)("%j → %s", (input, expected) => {
    expect(decideStatus(input)).toBe(expected);
  });
});

function deps(over: Partial<RecheckDeps> = {}): RecheckDeps {
  return {
    shelterluvListed: vi.fn(async () => true),
    firecrawl: vi.fn(async () => ({ httpStatus: 200, text: "Adopt me!" })),
    anchor: vi.fn(async () => ({ text: "Adopt me!" })),
    ...over,
  };
}

describe("recheckListing (mocked fetches)", () => {
  test("Shelterluv dogs use the shelter's available list, never Firecrawl", async () => {
    const d = deps({ shelterluvListed: vi.fn(async () => false) });
    const r = await recheckListing({ url: "https://new.shelterluv.com/embed/animal/X-A-1", shelterluv: { shelterId: 1, uniqueId: "X-A-1" } }, d);
    expect(r).toEqual({ decision: "gone", fetchedVia: "shelterluv" });
    expect(d.firecrawl).not.toHaveBeenCalled();
  });

  test("a 404 from Firecrawl is gone", async () => {
    const r = await recheckListing({ url: "https://x.example/dog" }, deps({ firecrawl: vi.fn(async () => ({ httpStatus: 404, text: "" })) }));
    expect(r).toEqual({ decision: "gone", fetchedVia: "firecrawl" });
  });

  test("Firecrawl fails → Anchor reads 'adopted'", async () => {
    const d = deps({
      firecrawl: vi.fn(async () => {
        throw new Error("blocked");
      }),
      anchor: vi.fn(async () => ({ text: "Biscuit was adopted last week!" })),
    });
    expect(await recheckListing({ url: "https://x.example/dog" }, d)).toEqual({ decision: "adopted", fetchedVia: "anchorbrowser" });
  });

  test("both reads fail → throws (dog stays waiting)", async () => {
    const boom = vi.fn(async () => {
      throw new Error("down");
    });
    await expect(recheckListing({ url: "https://x.example/dog" }, deps({ firecrawl: boom, anchor: boom }))).rejects.toThrow("down");
  });
});

async function setup(lastCheckedAt?: number) {
  const t = convexTest(schema, modules);
  const ids = await t.run(async (ctx) => {
    const shelterId = await ctx.db.insert("shelters", { name: "Test Rescue", domain: "test.example" });
    const listingId = await ctx.db.insert("listings", {
      url: "https://new.shelterluv.com/embed/animal/TR-A-7",
      normalizedUrl: "https://new.shelterluv.com/embed/animal/TR-A-7",
      shelterId,
      fetchedAt: 0,
      fetchedVia: "fixture",
      notesText: "Biscuit is a calm dog.",
      rawFacts: { name: "Biscuit" },
      attributes: [],
      source: { kind: "shelterluv", shelterId: 42, uniqueId: "TR-A-7" },
    });
    const dogId = await ctx.db.insert("dogs", {
      slug: "biscuit-10d-abcd",
      listingId,
      shelterId,
      name: "Biscuit",
      facts: { goodWithKids: "unknown", goodWithCats: "unknown", goodWithDogs: "unknown", houseTrained: "unknown", energy: "unknown" },
      status: "waiting",
      lastCheckedAt,
      hearts: 0,
      fosters: 0,
      featured: true,
      createdAt: 0,
    });
    return { dogId };
  });
  return { t, ...ids };
}

describe("adoptedDb", () => {
  test("due: never-checked dogs, with the Shelterluv source", async () => {
    const { t, dogId } = await setup();
    const due = await t.query(internal.adoptedDb.dueForCheck, { before: 1000 });
    expect(due).toEqual([{ dogId, url: "https://new.shelterluv.com/embed/animal/TR-A-7", shelterluv: { shelterId: 42, uniqueId: "TR-A-7" } }]);
  });

  test("at most once a day: checked after `before` → not due", async () => {
    const { t } = await setup(5000);
    expect(await t.query(internal.adoptedDb.dueForCheck, { before: 1000 })).toEqual([]);
  });

  test("markChecked: waiting only stamps lastCheckedAt; adopted sets status + adoptedDetectedAt", async () => {
    const { t, dogId } = await setup();
    await t.mutation(internal.adoptedDb.markChecked, { dogId, decision: "waiting", now: 10 });
    let dog = await t.run((ctx) => ctx.db.get("dogs", dogId));
    expect(dog).toMatchObject({ status: "waiting", lastCheckedAt: 10 });
    expect(dog?.adoptedDetectedAt).toBeUndefined();

    await t.mutation(internal.adoptedDb.markChecked, { dogId, decision: "adopted", now: 20 });
    dog = await t.run((ctx) => ctx.db.get("dogs", dogId));
    expect(dog).toMatchObject({ status: "adopted", adoptedDetectedAt: 20, lastCheckedAt: 20 });

    // Once out of "waiting", later checks never flip it back.
    await t.mutation(internal.adoptedDb.markChecked, { dogId, decision: "gone", now: 30 });
    dog = await t.run((ctx) => ctx.db.get("dogs", dogId));
    expect(dog).toMatchObject({ status: "adopted", adoptedDetectedAt: 20 });
  });
});
