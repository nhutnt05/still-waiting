// Photon iMessage: routing (pure), and the inbound handler with a mocked sender (convex-test).
import { convexTest } from "convex-test";
import { beforeEach, describe, expect, test, vi } from "vitest";
import rateLimiterTest from "@convex-dev/rate-limiter/test";
import workflowTest from "@convex-dev/workflow/test";
import schema from "../convex/schema";
import { modules } from "../convex/test.setup";
import { internal } from "../convex/_generated/api";
import type { Id } from "../convex/_generated/dataModel";
import { cardText, firstUrl, HELP_TEXT, ON_IT_TEXT, routeContent } from "../convex/lib/photonRoute";

const sent = vi.hoisted(() => [] as Array<{ spaceId: string; text: string }>);
vi.mock("../convex/photon/client", () => ({
  photonCanSend: () => true,
  photon: {
    sendMessage: async (_ctx: unknown, a: { spaceId: string; content: { text: string } }) => {
      sent.push({ spaceId: a.spaceId, text: a.content.text });
      return { queued: true };
    },
    markMessageRead: async () => ({ queued: true }),
    completeTurn: async () => undefined,
    registerRoutes: () => undefined,
  },
}));

describe("routing", () => {
  test.each([
    ["Look at him https://new.shelterluv.com/embed/animal/HSTB-A-151098!", { kind: "url", url: "https://new.shelterluv.com/embed/animal/HSTB-A-151098" }],
    ["❤️", { kind: "react", reaction: "heart" }],
    ["heart!", { kind: "react", reaction: "heart" }],
    ["<3", { kind: "react", reaction: "heart" }],
    ["I could foster", { kind: "react", reaction: "foster" }],
    ["🏠", { kind: "react", reaction: "foster" }],
    ["Dog of the day ON", { kind: "dogOfTheDay", on: true }],
    ["dog of the day off", { kind: "dogOfTheDay", on: false }],
    ["what is this?", { kind: "help" }],
    ["I love dogs but not today", { kind: "help" }],
  ])("%s", (text, expected) => {
    expect(routeContent({ type: "text", text })).toEqual(expected);
  });

  test("tapbacks: a love reaction is a heart, others are ignored", () => {
    expect(routeContent({ type: "reaction", reaction: "love" })).toEqual({ kind: "react", reaction: "heart" });
    expect(routeContent({ type: "reaction", reaction: "❤️" })).toEqual({ kind: "react", reaction: "heart" });
    expect(routeContent({ type: "reaction", reaction: "haha" })).toEqual({ kind: "ignore" });
  });

  test("attachments and unknown content get the help line", () => {
    expect(routeContent({ type: "attachment" })).toEqual({ kind: "help" });
    expect(routeContent(null)).toEqual({ kind: "help" });
  });

  test("first URL drops trailing punctuation", () => {
    expect(firstUrl("see (https://x.org/dog/1).")).toBe("https://x.org/dog/1");
  });

  test("card text is at most 3 lines plus the link", () => {
    const t = cardText({ name: "Biscuit", days: 412, firstLine: "I nap like it's my job.", sex: "male", url: "https://s/og/b" });
    expect(t.split("\n")).toEqual([
      "🐾 Biscuit has been waiting 412 days.",
      "“I nap like it's my job.”",
      "Meet him (every word checked against the shelter's notes): https://s/og/b",
    ]);
    expect(cardText({ name: "Rex", days: null, firstLine: null, url: "u" })).toContain("a long time (per the shelter)");
  });
});

const SPACE = "pho_spc_test_space_1";
const msg = (text: string, sender = "pho_usr_alice") => ({
  id: `m-${Math.random()}`,
  platform: "imessage",
  content: { type: "text", format: "plain", text },
  sentBy: { id: sender },
  space: { id: SPACE },
});

async function setup() {
  vi.stubEnv("CONVEX_SITE_URL", "https://test-site.convex.site");
  const t = convexTest(schema, modules);
  rateLimiterTest.register(t, "rateLimiter");
  workflowTest.register(t, "workflow");
  const dogId = await t.run(async (ctx) => {
    const shelterId = await ctx.db.insert("shelters", { name: "Test Rescue", domain: "test.example" });
    const listingId = await ctx.db.insert("listings", {
      url: "https://test.example/dogs/biscuit",
      normalizedUrl: "https://test.example/dogs/biscuit",
      shelterId,
      fetchedAt: 0,
      fetchedVia: "fixture",
      notesText: "Biscuit is a calm dog who loves walks.",
      rawFacts: { name: "Biscuit" },
      attributes: [],
    });
    const dogId = await ctx.db.insert("dogs", {
      slug: "biscuit-10d-abcd",
      listingId,
      shelterId,
      name: "Biscuit",
      facts: { goodWithKids: "unknown", goodWithCats: "unknown", goodWithDogs: "unknown", houseTrained: "unknown", energy: "unknown", sex: "male" },
      availableSince: "2026-01-01",
      status: "waiting",
      hearts: 0,
      fosters: 0,
      featured: true,
      createdAt: 0,
    });
    const jobId = await ctx.db.insert("jobs", {
      url: "https://test.example/dogs/biscuit",
      normalizedUrl: "https://test.example/dogs/biscuit",
      source: "seed",
      step: "ready",
      dogId,
      listingId,
      draftCount: 0,
      createdAt: 0,
      updatedAt: 0,
    });
    await ctx.db.insert("intros", {
      dogId,
      jobId,
      model: "test",
      sentences: [],
      stats: { total: 1, kept: 1, removed: 0 },
      status: "verified",
      fallback: false,
      published: ["I nap like it's my job."],
    });
    return dogId;
  });
  return { t, dogId: dogId as Id<"dogs"> };
}

const turn = (messages: unknown[]) => ({ spaceId: SPACE, turnId: `turn-${Math.random()}`, messages, carried: [] });

describe("inbound handler (Mode B)", () => {
  beforeEach(() => {
    sent.length = 0;
  });

  test("anything else gets one help line", async () => {
    const { t } = await setup();
    await t.mutation(internal.photon.inbound.handle, turn([msg("hello?")]));
    expect(sent).toEqual([{ spaceId: SPACE, text: HELP_TEXT }]);
  });

  test("a new link starts an imessage job and says it's on it", async () => {
    const { t } = await setup();
    await t.mutation(internal.photon.inbound.handle, turn([msg("https://other.example/adopt/rex")]));
    expect(sent.map((s) => s.text)).toEqual([ON_IT_TEXT]);
    const job = await t.run((ctx) =>
      ctx.db
        .query("jobs")
        .withIndex("by_normalizedUrl", (q) => q.eq("normalizedUrl", "https://other.example/adopt/rex"))
        .first(),
    );
    expect(job).toMatchObject({ source: "imessage", photonSpaceId: SPACE, step: "queued" });
  });

  test("a link to a dog we already have gets the card straight away, then ❤️ counts", async () => {
    const { t, dogId } = await setup();
    await t.mutation(internal.photon.inbound.handle, turn([msg("https://test.example/dogs/biscuit")]));
    expect(sent).toHaveLength(1);
    expect(sent[0].text).toMatch(/^🐾 Biscuit has been waiting \d[\d,]* days\.\n“I nap like it's my job\.”\nMeet him/);
    expect(sent[0].text).toContain("https://test-site.convex.site/og/biscuit-10d-abcd");

    await t.mutation(internal.photon.inbound.handle, turn([msg("❤️")]));
    expect(sent[1].text).toBe("❤️ Counted for Biscuit: 1 heart so far.");
    await t.mutation(internal.photon.inbound.handle, turn([msg("❤️", "pho_usr_bob")]));
    expect(sent[2].text).toBe("❤️ Counted for Biscuit: 2 hearts so far.");
    // A second ❤️ from the same person is "more love", not an undo.
    await t.mutation(internal.photon.inbound.handle, turn([msg("heart")]));
    expect(sent[3].text).toBe("❤️ Yours is already counted for Biscuit: 2 hearts so far. Share the card to find more!");
    await t.mutation(internal.photon.inbound.handle, turn([msg("foster")]));
    expect(sent[4].text).toBe("🏠 Counted for Biscuit: 1 foster offer so far.");

    const dog = await t.run((ctx) => ctx.db.get("dogs", dogId));
    expect(dog).toMatchObject({ hearts: 2, fosters: 1 });
    // Privacy: raw space and sender ids never land in shares or reactions.
    const rows = await t.run(async (ctx) => [
      ...(await ctx.db.query("shares").collect()),
      ...(await ctx.db.query("reactions").collect()),
    ]);
    expect(JSON.stringify(rows)).not.toContain(SPACE);
    expect(JSON.stringify(rows)).not.toContain("pho_usr_");
  });

  test("❤️ with no card sent yet asks for a link", async () => {
    const { t } = await setup();
    await t.mutation(internal.photon.inbound.handle, turn([msg("❤️")]));
    expect(sent[0].text).toMatch(/Send me a dog's adoption link first/);
  });

  test("a bad link gets the user-safe error", async () => {
    const { t } = await setup();
    await t.mutation(internal.photon.inbound.handle, turn([msg("http://localhost/dog")]));
    expect(sent[0].text).toMatch(/public adoption page link/);
  });

  test("dog of the day on → the daily job sends the longest-waiting dog, off stops it", async () => {
    const { t, dogId } = await setup();
    await t.mutation(internal.photon.inbound.handle, turn([msg("dog of the day on")]));
    expect(sent[0].text).toMatch(/Dog of the day is on/);
    expect(await t.mutation(internal.photon.dogOfTheDay.sendAll, {})).toBe(1);
    expect(sent[1].text).toMatch(/^🐾 Biscuit/);
    const chat = await t.run((ctx) => ctx.db.query("groupChats").first());
    expect(chat?.lastSentDogId).toBe(dogId);

    await t.mutation(internal.photon.inbound.handle, turn([msg("dog of the day off")]));
    expect(await t.mutation(internal.photon.dogOfTheDay.sendAll, {})).toBe(0);
  });

  test("a burst of chatter gets one help line, not one per message", async () => {
    const { t } = await setup();
    for (let i = 0; i < 3; i++) await t.mutation(internal.photon.inbound.handle, turn([msg("hi")]));
    expect(sent.map((s) => s.text)).toEqual([HELP_TEXT]);
  });

  test("more than 20 messages a minute from one chat are ignored", async () => {
    const { t } = await setup();
    for (let i = 0; i < 22; i++) await t.mutation(internal.photon.inbound.handle, turn([msg("dog of the day on")]));
    expect(sent).toHaveLength(20);
  });

  test("a card sent on publish for an imessage job", async () => {
    const { t, dogId } = await setup();
    const { jobId, listingId } = await t.run(async (ctx) => {
      const dog = (await ctx.db.get("dogs", dogId))!;
      const jobId = await ctx.db.insert("jobs", {
        url: "https://test.example/dogs/biscuit",
        normalizedUrl: "https://test.example/dogs/biscuit",
        source: "imessage",
        step: "checking",
        listingId: dog.listingId,
        photonSpaceId: SPACE,
        draftCount: 0,
        createdAt: 1,
        updatedAt: 1,
      });
      return { jobId, listingId: dog.listingId };
    });
    await t.mutation(internal.dogs.publish, { jobId, listingId });
    expect(sent.at(-1)?.text).toMatch(/Biscuit/);
    expect(sent.at(-1)?.spaceId).toBe(SPACE);
  });
});
