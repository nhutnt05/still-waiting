// GET /photo/:slug and /photo/_hero (stable photo URLs for preloading), and the photo swap.
import { convexTest } from "convex-test";
import { describe, expect, test } from "vitest";
import schema from "../convex/schema";
import { modules } from "../convex/test.setup";
import { internal } from "../convex/_generated/api";

async function setup() {
  const t = convexTest(schema, modules);
  const ids = await t.run(async (ctx) => {
    const shelterId = await ctx.db.insert("shelters", { name: "R", domain: "r.example" });
    const photo = await ctx.storage.store(new Blob([new Uint8Array([1, 2, 3])], { type: "image/jpeg" }));
    const mk = async (slug: string, since: string, withPhoto: boolean) => {
      const listingId = await ctx.db.insert("listings", {
        url: slug, normalizedUrl: slug, shelterId, fetchedAt: 0, fetchedVia: "fixture", notesText: "n", rawFacts: {}, attributes: [],
        ...(withPhoto ? { photoStorageId: photo } : {}),
      });
      const facts = { goodWithKids: "unknown", goodWithCats: "unknown", goodWithDogs: "unknown", houseTrained: "unknown", energy: "unknown" } as const;
      await ctx.db.insert("dogs", { slug, listingId, shelterId, name: slug, facts, availableSince: since, status: "waiting", hearts: 0, fosters: 0, featured: true, createdAt: 0 });
      return listingId;
    };
    const oldest = await mk("old-dog", "2020-01-01", true);
    await mk("new-dog", "2025-01-01", false);
    return { oldest, photo };
  });
  return { t, ...ids };
}

describe("GET /photo", () => {
  test("a dog's photo redirects to the stored file", async () => {
    const { t } = await setup();
    const res = await t.fetch("/photo/old-dog", { method: "GET", redirect: "manual" });
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toMatch(/^https?:\/\//);
  });
  test("_hero is the longest-waiting featured dog", async () => {
    const { t } = await setup();
    expect(await t.query(internal.dogs.heroSlug, {})).toBe("old-dog");
    const res = await t.fetch("/photo/_hero", { method: "GET", redirect: "manual" });
    expect(res.status).toBe(302);
  });
  test("no photo or unknown dog → 404", async () => {
    const { t } = await setup();
    expect((await t.fetch("/photo/new-dog", { method: "GET" })).status).toBe(404);
    expect((await t.fetch("/photo/nobody", { method: "GET" })).status).toBe(404);
  });
});

test("finishOptimize swaps in the smaller photo and deletes the original", async () => {
  const { t, oldest, photo } = await setup();
  const small = await t.run((ctx) => ctx.storage.store(new Blob([new Uint8Array([9])], { type: "image/webp" })));
  await t.mutation(internal.media.finishOptimize, { listingId: oldest, original: photo, optimized: small });
  const after = await t.run(async (ctx) => ({ l: await ctx.db.get("listings", oldest), gone: (await ctx.storage.get(photo)) === null }));
  expect(after.l).toMatchObject({ photoStorageId: small, photoOptimized: true });
  expect(after.gone).toBe(true);
  expect(await t.query(internal.media.optimizeTarget, { listingId: oldest })).toBeNull();
});
