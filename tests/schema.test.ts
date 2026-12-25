// convex-test smoke test: the schema accepts a real fixture end to end and the indexes
// used by dogs.listFeatured / getBySlug return it (docs/testing/convex-test.mdx).
import { convexTest } from "convex-test";
import { describe, expect, test } from "vitest";
import schema from "../convex/schema";
import { modules } from "../convex/test.setup";
import { buildFacts } from "../convex/lib/facts";
import { normalizeUrl } from "../convex/lib/normalize";
import { makeSlug } from "../convex/lib/slug";
import { daysWaiting } from "../convex/lib/days";
import { fixture } from "./fixtures";

describe("schema", () => {
  test("stores a fixture as shelter → listing → dog and reads it back by index", async () => {
    const t = convexTest(schema, modules);
    const f = fixture("brody");
    const normalizedUrl = normalizeUrl(f.url)!;
    const { facts, availableSince } = buildFacts(f);
    const slug = makeSlug(f.rawFacts.name!, daysWaiting(availableSince, Date.parse("2026-12-25T12:00:00Z")), normalizedUrl);

    await t.run(async (ctx) => {
      const shelterId = await ctx.db.insert("shelters", {
        name: f.shelterName,
        domain: "new.shelterluv.com/DDAR",
        shelterluvId: f.source!.shelterId,
      });
      const listingId = await ctx.db.insert("listings", {
        url: f.url,
        normalizedUrl,
        shelterId,
        fetchedAt: 0,
        fetchedVia: "fixture",
        notesText: f.notesText,
        rawFacts: f.rawFacts,
        attributes: f.attributes,
        source: { kind: "shelterluv", shelterId: f.source!.shelterId, uniqueId: f.source!.uniqueId },
      });
      await ctx.db.insert("dogs", {
        slug,
        listingId,
        shelterId,
        name: f.rawFacts.name!,
        facts,
        availableSince,
        status: "waiting",
        hearts: 0,
        fosters: 0,
        featured: true,
        createdAt: 0,
      });
    });

    const dog = await t.run((ctx) =>
      ctx.db.query("dogs").withIndex("by_slug", (q) => q.eq("slug", slug)).unique(),
    );
    expect(dog?.name).toBe("Brody");
    expect(slug).toMatch(/^brody-1397d-/);

    const wall = await t.run((ctx) =>
      ctx.db
        .query("dogs")
        .withIndex("by_featured_and_status", (q) => q.eq("featured", true).eq("status", "waiting"))
        .take(24),
    );
    expect(wall).toHaveLength(1);
  });
});
