// End-to-end ingest workflow in convex-test (docs/testing/convex-test.mdx), with the network and
// the LLM mocked: Firecrawl, Anchor, the LLM adapter and global fetch (Shelterluv + photo).
import { convexTest } from "convex-test";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import workflowTest from "@convex-dev/workflow/test";
import actionCacheTest from "@convex-dev/action-cache/test";
import rateLimiterTest from "@convex-dev/rate-limiter/test";
import schema from "../convex/schema";
import { modules } from "../convex/test.setup";
import { api, internal } from "../convex/_generated/api";

const mocks = vi.hoisted(() => ({
  scrape: vi.fn(),
  anchor: vi.fn(),
  writeDraft: vi.fn(),
  extract: vi.fn(),
}));

vi.mock("../convex/ingest/firecrawl", async (orig) => ({
  ...(await orig<typeof import("../convex/ingest/firecrawl")>()),
  scrapeWithFirecrawl: mocks.scrape,
}));
vi.mock("../convex/ingest/anchor", async (orig) => ({
  ...(await orig<typeof import("../convex/ingest/anchor")>()),
  fetchWithAnchor: mocks.anchor,
}));
vi.mock("../convex/writer/llm", async (orig) => ({
  ...(await orig<typeof import("../convex/writer/llm")>()),
  writeDraft: mocks.writeDraft,
  extractListing: mocks.extract,
}));
vi.mock("firecrawl", () => ({ Firecrawl: vi.fn() }));
vi.mock("anchorbrowser", () => ({ client: { setConfig: vi.fn() }, Tools: { fetchWebpage: vi.fn() } }));

const BRODY_URL = "https://new.shelterluv.com/embed/animal/DDAR-A-31";
const BRODY_NOTES =
  "Meet Brody, a happy boy who walks calmly on a loose leash and loves his plush toys. " +
  "No cats for Brody, please, as he is not quite sure how to share space with feline friends. " +
  "He is fully housebroken and crate trained.";

const DRAFT = [
  { text: "I walk calmly on a loose leash, like a total gentleman.", evidence: "walks calmly on a loose leash" },
  { text: "My plush toys are my favorite thing in the world.", evidence: "loves his plush toys" },
  { text: "I'd love a kitty to cuddle with.", evidence: "loves his plush toys" },
  { text: "I'm fully housebroken and crate trained.", evidence: "He is fully housebroken and crate trained" },
];

function setup() {
  const t = convexTest(schema, modules);
  workflowTest.register(t, "workflow");
  actionCacheTest.register(t, "actionCache");
  rateLimiterTest.register(t, "rateLimiter");
  return t;
}

type T = ReturnType<typeof setup>;

async function drain(t: T) {
  await t.finishAllScheduledFunctions(vi.runAllTimers);
}

function fakeFetch() {
  return vi.fn(async (input: string | URL) => {
    const url = String(input);
    if (url.includes("/api/v3/available-animals/42542")) {
      return Response.json({
        animals: [{ uniqueId: "DDAR-A-31", name: "Brody", intake_date: "1677461645", attributes: ["Housetrained"] }],
      });
    }
    if (url.includes("/matchme/adopt/DDAR/Dog")) {
      return new Response("<html><title>Dizzy Dog Animal Rescue</title></html>");
    }
    if (url.startsWith("https://photos.example/")) {
      return new Response(new Uint8Array([137, 80, 78, 71]), { headers: { "content-type": "image/png" } });
    }
    return new Response("not found", { status: 404 });
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubEnv("FIRECRAWL_API_KEY", "test-firecrawl");
  vi.stubEnv("ANCHORBROWSER_API_KEY", "test-anchor");
  vi.stubEnv("ANTHROPIC_API_KEY", "test-llm");
  vi.stubGlobal("fetch", fakeFetch());
  mocks.writeDraft.mockResolvedValue(DRAFT);
  mocks.scrape.mockResolvedValue({
    markdown: `# Brody\n\n${BRODY_NOTES}\n\nAdopt me`,
    rawHtml: "<script>window.shelterId = 42542;</script>",
    extracted: {
      name: "Brody",
      staffNotes: BRODY_NOTES,
      goodWithCats: "No",
      sex: "Male",
      photoUrl: "https://photos.example/brody.png",
    },
    httpStatus: 200,
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("submitUrl → ingest workflow", () => {
  test("a Shelterluv page becomes a verified dog card", async () => {
    const t = setup();
    const { jobId: maybeJob, slug } = await t.mutation(api.dogs.submitUrl, { url: `${BRODY_URL}?utm=x` });
    const jobId = maybeJob!;
    expect(slug).toBeNull();
    await drain(t);

    const job = await t.query(api.jobs.get, { jobId });
    expect(job?.step).toBe("ready");
    expect(job?.via).toBe("firecrawl");
    expect(job?.slug).toMatch(/^brody-\d+d-[a-z2-9]{4}$/);
    expect(job?.stats).toEqual({ total: 4, kept: 3, removed: 1 });

    const card = await t.query(api.dogs.getBySlug, { slug: job!.slug! });
    expect(card?.availableSince).toBe("2023-02-27"); // from the Shelterluv intake timestamp
    expect(card?.shelterName).toBe("Dizzy Dog Animal Rescue");
    expect(card?.facts.goodWithCats).toBe("no");
    expect(card?.facts.houseTrained).toBe("yes");
    expect(card?.intro?.fallback).toBe(false);
    const removed = card!.intro!.sentences.find((s) => !s.kept)!;
    expect(removed.text).toContain("kitty");
    expect(removed.rule).toBe("contradicts_goodWithCats");
    expect(removed.reason).toContain("No cats for Brody");
    expect(card?.photoUrl).toBeTruthy(); // stored in Convex storage
    expect(mocks.anchor).not.toHaveBeenCalled();
  });

  test("reverify re-runs the current check on the stored draft and changes nothing when it agrees", async () => {
    const t = setup();
    await t.mutation(api.dogs.submitUrl, { url: BRODY_URL });
    await drain(t);
    const { slug } = await t.mutation(api.dogs.submitUrl, { url: BRODY_URL });
    const before = await t.query(api.dogs.getBySlug, { slug: slug! });
    expect(await t.mutation(internal.intros.reverify, { slug: slug! })).toEqual({ before: 1, after: 1 });
    const after = await t.query(api.dogs.getBySlug, { slug: slug! });
    expect(after?.intro).toEqual(before?.intro);
    expect(mocks.scrape).toHaveBeenCalledTimes(1);
  });

  test("the same URL is deduped to the same job and slug", async () => {
    const t = setup();
    const first = await t.mutation(api.dogs.submitUrl, { url: BRODY_URL });
    await drain(t);
    const second = await t.mutation(api.dogs.submitUrl, { url: `${BRODY_URL}/` });
    expect(second.jobId).toBe(first.jobId);
    expect(second.slug).toMatch(/^brody-/);
    expect(mocks.scrape).toHaveBeenCalledTimes(1);
  });

  test("our own card link points at the existing dog instead of scraping our site", async () => {
    vi.stubEnv("PUBLIC_APP_URL", "https://still-waiting.example");
    const t = setup();
    await t.mutation(api.dogs.submitUrl, { url: BRODY_URL });
    await drain(t);
    const { slug } = await t.mutation(api.dogs.submitUrl, { url: BRODY_URL });
    const own = await t.mutation(api.dogs.submitUrl, { url: `https://www.still-waiting.example/d/${slug}/` });
    expect(own).toEqual({ jobId: null, slug });
    vi.stubEnv("CONVEX_SITE_URL", "https://test-site.convex.site");
    const unfurl = await t.mutation(api.dogs.submitUrl, { url: `https://test-site.convex.site/og/${slug}` });
    expect(unfurl).toEqual({ jobId: null, slug });
    expect(mocks.scrape).toHaveBeenCalledTimes(1);
    await expect(
      t.mutation(api.dogs.submitUrl, { url: "https://still-waiting.example/d/nobody-1d-zzzz" }),
    ).rejects.toThrow(/isn't on Still Waiting/);
  });

  test("Firecrawl failure falls back to Anchor Browser + LLM extraction", async () => {
    mocks.scrape.mockRejectedValue(new Error("403 bot wall"));
    mocks.anchor.mockResolvedValue({
      html: "<script>window.shelterId = 42542;</script>",
      text: `Brody\n${BRODY_NOTES}\nAdopt`,
    });
    mocks.extract.mockResolvedValue({ name: "Brody", staffNotes: BRODY_NOTES, goodWithCats: "No" });
    const t = setup();
    const jobId = (await t.mutation(api.dogs.submitUrl, { url: BRODY_URL })).jobId!;
    await drain(t);
    const job = await t.query(api.jobs.get, { jobId });
    expect(job?.step).toBe("ready");
    expect(job?.via).toBe("anchorbrowser");
    expect(mocks.anchor).toHaveBeenCalledTimes(1);
  });

  test("an unparseable LLM reply publishes the facts-only intro", async () => {
    mocks.writeDraft.mockResolvedValue(null);
    const t = setup();
    const jobId = (await t.mutation(api.dogs.submitUrl, { url: BRODY_URL })).jobId!;
    await drain(t);
    const job = await t.query(api.jobs.get, { jobId });
    const card = await t.query(api.dogs.getBySlug, { slug: job!.slug! });
    expect(card?.intro?.fallback).toBe(true);
    expect(card?.intro?.model).toBe("facts-only");
    expect(card?.intro?.published[0]).toBe("Hi, I'm Brody.");
  });

  test("a page with no readable notes fails with a user-safe message, and can be retried", async () => {
    mocks.scrape.mockRejectedValue(new Error("boom"));
    mocks.anchor.mockRejectedValue(new Error("boom"));
    const t = setup();
    const jobId = (await t.mutation(api.dogs.submitUrl, { url: BRODY_URL })).jobId!;
    await drain(t);
    const failed = await t.query(api.jobs.get, { jobId });
    expect(failed?.step).toBe("failed");
    expect(failed?.error).toMatch(/couldn't read that page/);
    expect(failed?.error).not.toMatch(/boom/);

    mocks.scrape.mockResolvedValue({
      markdown: BRODY_NOTES,
      rawHtml: "window.shelterId = 42542",
      extracted: { name: "Brody", staffNotes: BRODY_NOTES },
    });
    await t.mutation(api.jobs.retry, { jobId });
    await drain(t);
    expect((await t.query(api.jobs.get, { jobId }))?.step).toBe("ready");
  });

  test("bad URLs are rejected before any work", async () => {
    const t = setup();
    await expect(t.mutation(api.dogs.submitUrl, { url: "http://localhost:3000/x" })).rejects.toThrow(/public adoption page/);
    await expect(t.mutation(api.dogs.submitUrl, { url: "ftp://shelter.org/dog" })).rejects.toThrow();
    expect(mocks.scrape).not.toHaveBeenCalled();
  });
});

describe("seed", () => {
  test("loads 6 featured fixtures without fetching, runs the writer + verifier, and is idempotent", async () => {
    const t = setup();
    const first = await t.mutation(internal.seed.run, {});
    expect(first).toEqual({ started: 6, skipped: 0 });
    await drain(t);

    const wall = await t.query(api.dogs.listFeatured, {});
    expect(wall.waiting).toHaveLength(6);
    // Longest wait first: Brody (2023-02-27) leads the wall.
    expect(wall.waiting[0].name).toBe("Brody");
    expect(mocks.scrape).not.toHaveBeenCalled();
    expect(mocks.writeDraft).toHaveBeenCalledTimes(6);

    const again = await t.mutation(internal.seed.run, {});
    expect(again).toEqual({ started: 0, skipped: 6 });
  });
});
