// reactions.react / reactions.mine with convex-test: toggling, counters, two visitors,
// adopted dogs frozen, the per-actor rate limit, and no raw session id stored.
import { convexTest } from "convex-test";
import { describe, expect, test } from "vitest";
import rateLimiterTest from "@convex-dev/rate-limiter/test";
import type { SessionId } from "convex-helpers/server/sessions";
import schema from "../convex/schema";
import { modules } from "../convex/test.setup";
import { api, internal } from "../convex/_generated/api";
import type { Id } from "../convex/_generated/dataModel";
import { ogTitle } from "../convex/lib/og";

const A = "11111111-1111-4111-8111-111111111111" as SessionId;
const B = "22222222-2222-4222-8222-222222222222" as SessionId;

async function setup(status: "waiting" | "adopted" = "waiting") {
  const t = convexTest(schema, modules);
  rateLimiterTest.register(t, "rateLimiter");
  const dogId = await t.run(async (ctx) => {
    const shelterId = await ctx.db.insert("shelters", { name: "Test Rescue", domain: "test.example" });
    const listingId = await ctx.db.insert("listings", {
      url: "https://test.example/dogs/biscuit",
      normalizedUrl: "https://test.example/dogs/biscuit",
      shelterId,
      fetchedAt: 0,
      fetchedVia: "fixture",
      notesText: "Biscuit is a calm dog who loves walks.",
      rawFacts: {},
      attributes: [],
    });
    return await ctx.db.insert("dogs", {
      slug: "biscuit-10d-abcd",
      listingId,
      shelterId,
      name: "Biscuit",
      facts: {
        goodWithKids: "unknown",
        goodWithCats: "unknown",
        goodWithDogs: "unknown",
        houseTrained: "unknown",
        energy: "unknown",
      },
      availableSince: "2026-01-01",
      status,
      hearts: 0,
      fosters: 0,
      featured: false,
      createdAt: 0,
    });
  });
  return { t, dogId: dogId as Id<"dogs"> };
}

describe("reactions.react", () => {
  test("heart toggles on and off and keeps the counter in step", async () => {
    const { t, dogId } = await setup();
    expect(await t.mutation(api.reactions.react, { sessionId: A, dogId, kind: "heart" })).toEqual({
      on: true,
      hearts: 1,
      fosters: 0,
    });
    expect(await t.query(api.reactions.mine, { sessionId: A, dogId })).toEqual({ heart: true, foster: false });
    expect(await t.mutation(api.reactions.react, { sessionId: A, dogId, kind: "heart" })).toMatchObject({
      on: false,
      hearts: 0,
    });
    expect(await t.query(api.reactions.mine, { sessionId: A, dogId })).toEqual({ heart: false, foster: false });
  });

  test("two visitors count separately; heart and foster are independent", async () => {
    const { t, dogId } = await setup();
    await t.mutation(api.reactions.react, { sessionId: A, dogId, kind: "heart" });
    await t.mutation(api.reactions.react, { sessionId: B, dogId, kind: "heart" });
    const r = await t.mutation(api.reactions.react, { sessionId: B, dogId, kind: "foster" });
    expect(r).toEqual({ on: true, hearts: 2, fosters: 1 });
    expect(await t.query(api.reactions.mine, { sessionId: A, dogId })).toEqual({ heart: true, foster: false });
    const dog = await t.run((ctx) => ctx.db.get("dogs", dogId));
    expect(dog).toMatchObject({ hearts: 2, fosters: 1 });
  });

  test("the raw session id is never stored", async () => {
    const { t, dogId } = await setup();
    await t.mutation(api.reactions.react, { sessionId: A, dogId, kind: "heart" });
    const rows = await t.run((ctx) => ctx.db.query("reactions").collect());
    expect(rows).toHaveLength(1);
    expect(JSON.stringify(rows)).not.toContain(A);
    expect(rows[0].actorHash).toMatch(/^[0-9a-f]{32}$/);
  });

  test("an adopted dog's reactions are frozen", async () => {
    const { t, dogId } = await setup("adopted");
    await expect(t.mutation(api.reactions.react, { sessionId: A, dogId, kind: "heart" })).rejects.toThrow(
      /found a home/,
    );
  });

  test("more than 30 taps a minute from one visitor are refused", async () => {
    const { t, dogId } = await setup();
    for (let i = 0; i < 30; i++) {
      await t.mutation(api.reactions.react, { sessionId: A, dogId, kind: "heart" });
    }
    await expect(t.mutation(api.reactions.react, { sessionId: A, dogId, kind: "heart" })).rejects.toThrow(
      /lot of love/,
    );
    // Another visitor is not affected.
    await expect(t.mutation(api.reactions.react, { sessionId: B, dogId, kind: "heart" })).resolves.toMatchObject({
      on: true,
    });
  });

  test("a bad session id is rejected by the validator", async () => {
    const { t, dogId } = await setup();
    await expect(
      t.mutation(api.reactions.react, { sessionId: 42 as unknown as SessionId, dogId, kind: "heart" }),
    ).rejects.toThrow();
  });
});

describe("OpenGraph page", () => {
  test("titles match the spec", () => {
    expect(ogTitle("Biscuit", 412, "waiting")).toBe("Biscuit — 412 days waiting · Still Waiting");
    expect(ogTitle("Biscuit", 1397, "waiting")).toBe("Biscuit — 1,397 days waiting · Still Waiting");
    expect(ogTitle("Biscuit", null, "waiting")).toBe("Biscuit — long stay · Still Waiting");
    expect(ogTitle("Biscuit", 9, "adopted")).toBe("Biscuit found a home · Still Waiting");
  });

  test("GET /og/:slug serves tags and points at the card", async () => {
    const { t } = await setup();
    const res = await t.fetch("/og/biscuit-10d-abcd", { method: "GET" });
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain('property="og:title" content="Biscuit — ');
    expect(html).toContain("/d/biscuit-10d-abcd");
    expect(html).toContain('http-equiv="refresh"');
  });

  test("unknown slug redirects home", async () => {
    const { t } = await setup();
    const res = await t.fetch("/og/nobody", { method: "GET", redirect: "manual" });
    expect(res.status).toBe(302);
  });

  test("internal og query returns null for a missing dog", async () => {
    const { t } = await setup();
    expect(await t.query(internal.dogs.ogBySlug, { slug: "nope" })).toBeNull();
  });
});
