import { convexTest } from "convex-test";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import workflowTest from "@convex-dev/workflow/test";
import actionCacheTest from "@convex-dev/action-cache/test";
import rateLimiterTest from "@convex-dev/rate-limiter/test";
import schema from "../convex/schema";
import { modules } from "../convex/test.setup";
import { api } from "../convex/_generated/api";
import { findShelterluvRefs, rankDogs, shelterIdFromUrl } from "../convex/lib/shelterScan";
import { shelterShareText } from "../convex/lib/og";

const mocks = vi.hoisted(() => ({ rawHtml: vi.fn(), scrape: vi.fn(), writeDraft: vi.fn() }));

vi.mock("../convex/ingest/firecrawl", async (orig) => ({
  ...(await orig<typeof import("../convex/ingest/firecrawl")>()),
  scrapeRawHtml: mocks.rawHtml,
  scrapeWithFirecrawl: mocks.scrape,
}));
vi.mock("../convex/writer/llm", async (orig) => ({
  ...(await orig<typeof import("../convex/writer/llm")>()),
  writeDraft: mocks.writeDraft,
}));
vi.mock("firecrawl", () => ({ Firecrawl: vi.fn() }));
vi.mock("anchorbrowser", () => ({ client: { setConfig: vi.fn() }, Tools: { fetchWebpage: vi.fn() } }));

const day = (iso: string) => String(Date.parse(`${iso}T15:00:00Z`) / 1000);

const LIST = {
  animals: [
    { uniqueId: "TEST-A-3", name: "Pip", species: "Dog", intake_date: day("2025-06-01"), photos: [{ url: "https://p.example/pip.jpg" }] },
    { uniqueId: "TEST-A-1", name: "Old Gus", species: "Dog", intake_date: day("2023-01-10"), breed: "Hound", photos: { "2": { url: "https://p.example/gus.jpg" } } },
    { uniqueId: "TEST-A-9", name: "Whiskers", species: "Cat", intake_date: day("2020-01-01") },
    { uniqueId: "TEST-A-4", name: "Hold", species: "Dog", intake_date: day("2022-01-01"), adoptable: 0 },
    { uniqueId: "TEST-A-5", name: "No Date", species: "Dog" },
    { uniqueId: "TEST-A-2", name: "Juniper", species: "dog", intake_date: day("2024-03-05"), sex: "Female" },
    { uniqueId: "TEST-A-6", name: "Moss", species: "Dog", intake_date: day("2026-01-02") },
  ],
};

describe("shelterScan lib", () => {
  test("reads the shelter id from a Shelterluv list embed URL only", () => {
    expect(shelterIdFromUrl("https://new.shelterluv.com/embed/1579")).toBe(1579);
    expect(shelterIdFromUrl("https://new.shelterluv.com/embed/1579/")).toBe(1579);
    expect(shelterIdFromUrl("https://new.shelterluv.com/embed/animal/AHS-A-1")).toBeNull();
    expect(shelterIdFromUrl("https://example.org/embed/1579")).toBeNull();
    expect(shelterIdFromUrl("nope")).toBeNull();
  });

  test("finds a Shelterluv embed, a shelterId or an animal link in page HTML", () => {
    expect(findShelterluvRefs('<iframe src="https://www.shelterluv.com/embed/7788?species=Dog">')).toEqual({
      shelterId: 7788,
      animalUrl: null,
    });
    expect(findShelterluvRefs("<script>window.shelterId = 42542;</script>").shelterId).toBe(42542);
    const snippet = '<script src="https://www.shelterluv.com/misc/shelterluv_embed.js"></script><script>var GID = 1579;</script>';
    expect(findShelterluvRefs(snippet).shelterId).toBe(1579);
    expect(findShelterluvRefs("<script>var GID = 99;</script>").shelterId).toBeNull();
    expect(findShelterluvRefs('<a href="https://new.shelterluv.com/embed/animal/AHS-A-77">Rex</a>')).toEqual({
      shelterId: null,
      animalUrl: "https://new.shelterluv.com/embed/animal/AHS-A-77",
    });
    expect(findShelterluvRefs("<p>No embed here</p>")).toEqual({ shelterId: null, animalUrl: null });
  });

  test("ranks listed dogs by intake, longest wait first, and skips cats, holds and missing dates", () => {
    const { total, dogs } = rankDogs(LIST, 3);
    expect(total).toBe(4);
    expect(dogs.map((d) => d.name)).toEqual(["Old Gus", "Juniper", "Pip"]);
    expect(dogs[0]).toMatchObject({
      intakeDate: "2023-01-10",
      url: "https://new.shelterluv.com/embed/animal/TEST-A-1",
      photoUrl: "https://p.example/gus.jpg",
      breed: "Hound",
    });
    expect(rankDogs({}, 3)).toEqual({ total: 0, dogs: [] });
    const photos = rankDogs(
      {
        animals: [
          {
            uniqueId: "TEST-A-7",
            name: "Cover",
            species: "Dog",
            intake_date: day("2024-01-01"),
            photos: { a: { url: "https://p.example/late.jpg", order_column: 9 }, b: { url: "https://p.example/cover.jpg", isCover: true, order_column: 5 }, c: { url: "https://p.example/early.jpg", order_column: 1 } },
          },
          {
            uniqueId: "TEST-A-8",
            name: "Order",
            species: "Dog",
            intake_date: day("2024-02-01"),
            photos: [{ url: "https://p.example/b.jpg", order_column: 4 }, { url: "https://p.example/a.jpg", order_column: 2 }],
          },
        ],
      },
      2,
    );
    expect(photos.dogs.map((d) => d.photoUrl)).toEqual(["https://p.example/cover.jpg", "https://p.example/a.jpg"]);
  });
});

function setup() {
  const t = convexTest(schema, modules);
  workflowTest.register(t, "workflow");
  actionCacheTest.register(t, "actionCache");
  rateLimiterTest.register(t, "rateLimiter");
  return t;
}

const NOTES =
  "Meet this sweet dog, who walks calmly on a loose leash and loves plush toys and long naps. " +
  "This dog is fully housebroken and crate trained and would love a quiet home.";

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubEnv("FIRECRAWL_API_KEY", "test-firecrawl");
  vi.stubEnv("ANTHROPIC_API_KEY", "test-llm");
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string | URL) => {
      const url = String(input);
      if (url.includes("/api/v3/available-animals/555")) return Response.json(LIST);
      if (url.includes("/matchme/adopt/TEST/Dog")) return new Response("<title>Test Shelter | Apply</title>");
      if (url === "https://shelter.example/adopt") return new Response("<html><div id=app></div></html>");
      if (url.includes("/embed/animal/")) return new Response("<script>window.shelterId = 555;</script>");
      return new Response("not found", { status: 404 });
    }),
  );
  mocks.rawHtml.mockResolvedValue('<iframe src="https://new.shelterluv.com/embed/555"></iframe>');
  mocks.scrape.mockImplementation(async (url: string) => ({
    markdown: `# Dog\n\n${NOTES}`,
    rawHtml: "<script>window.shelterId = 555;</script>",
    extracted: { name: url.split("/").pop(), staffNotes: NOTES, sex: "Male" },
    httpStatus: 200,
  }));
  mocks.writeDraft.mockResolvedValue([
    { text: "I walk calmly on a loose leash.", evidence: "walks calmly on a loose leash" },
    { text: "Plush toys and long naps are my favorite things.", evidence: "loves plush toys and long naps" },
  ]);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("shelter share text", () => {
  test("leads with the longest wait and totals only real day counts", () => {
    const out = shelterShareText("Asheville Humane Society", 48, [
      { name: "Zackie", days: 401 },
      { name: "Bella", days: 263 },
      { name: "Nodate", days: null },
    ]);
    expect(out.title).toBe("At Asheville Humane Society, Zackie has waited 401 days · Still Waiting");
    expect(out.description).toBe(
      "48 dogs are listed. Together, the 2 who've waited longest have waited 664 days. Meet them, in their own words, checked against the shelter's notes.",
    );
  });

  test("never invents a number when no dog has a date", () => {
    const out = shelterShareText(null, null, [{ name: "Pip", days: null }]);
    expect(out.title).toBe("The dogs who've waited longest at this shelter · Still Waiting");
    expect(out.description).not.toMatch(/\d/);
  });
});

describe("scans", () => {
  test("a shelter's own site is read with Firecrawl, ranked, and the top three get intros", async () => {
    const t = setup();
    const { scanId } = await t.mutation(api.scans.start, { url: "https://shelter.example/adopt" });
    await t.finishAllScheduledFunctions(vi.runAllTimers);

    const scan = await t.query(api.scans.get, { scanId });
    expect(scan?.status).toBe("ready");
    expect(scan?.via).toBe("firecrawl");
    expect(scan?.shelterName).toBe("Test Shelter");
    expect(scan?.totalDogs).toBe(4);
    expect(scan?.dogs.map((d) => d.name)).toEqual(["Old Gus", "Juniper", "Pip", "Moss"]);
    expect(scan?.dogs.slice(0, 3).every((d) => d.step === "ready" && d.slug)).toBe(true);
    expect(scan?.dogs[3].jobId).toBeNull();
    expect(mocks.rawHtml).toHaveBeenCalledTimes(1);

    // The share link unfurls with the longest wait and sends people on to the list.
    const og = await t.fetch(`/shelter-og/${scanId}`, { method: "GET" });
    expect(og.status).toBe(200);
    const html = await og.text();
    expect(html).toMatch(/og:title" content="At Test Shelter, Old Gus has waited [\d,]+ days/);
    expect(html).toContain(`/shelter/${scanId}`);
    expect((await t.fetch("/shelter-og/not-a-scan", { method: "GET", redirect: "manual" })).status).toBe(302);

    // The same page again within hours reuses the scan.
    expect((await t.mutation(api.scans.start, { url: "https://shelter.example/adopt/" })).scanId).toBe(scanId);
  });

  test("a Shelterluv embed URL needs no Firecrawl, and a fourth dog can be introduced on request", async () => {
    const t = setup();
    const { scanId } = await t.mutation(api.scans.start, { url: "https://new.shelterluv.com/embed/555" });
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    expect((await t.query(api.scans.get, { scanId }))?.via).toBe("url");
    expect(mocks.rawHtml).not.toHaveBeenCalled();

    const { jobId } = await t.mutation(api.scans.introduceDog, { scanId, uniqueId: "TEST-A-6", sessionId: "s1" });
    expect(jobId).not.toBeNull();
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    const moss = (await t.query(api.scans.get, { scanId }))?.dogs.find((d) => d.name === "Moss");
    expect(moss?.step).toBe("ready");
  });

  test("a page with no Shelterluv list fails with a clear message", async () => {
    mocks.rawHtml.mockResolvedValue("<p>Call us to adopt</p>");
    const t = setup();
    const { scanId } = await t.mutation(api.scans.start, { url: "https://shelter.example/adopt" });
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    const scan = await t.query(api.scans.get, { scanId });
    expect(scan?.status).toBe("failed");
    expect(scan?.error).toMatch(/couldn't find a Shelterluv adoption list/);
  });
});
