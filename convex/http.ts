// HTTP routes (docs/02 §4).
// POST /photon/webhook — mounted by @photon-ai/convex (README: "photon.registerRoutes(http)"). It
// verifies the Standard Webhooks signature with PHOTON_WEBHOOK_SECRET (401 on a bad signature or a
// timestamp more than 5 minutes off, 500 when the secret is unset), stores the message, answers 200,
// then the scheduler runs photon/inbound.ts.
// GET /og/:slug — a tiny page with OpenGraph tags so a dog's link unfurls with its photo and
// "Brody — 1,397 days waiting" in iMessage and social apps, then sends people on to the card.
// GET /shelter-og/:scanId — the same for a shelter's ranked list: "At Asheville Humane Society,
// Zackie has waited 401 days", with the longest-waiting dog's photo, then on to /shelter/:scanId.
// Docs (config/http.mdx): "http.route({ pathPrefix: "/getMessages/", method: "GET", handler: httpAction(...) })".
import { httpRouter } from "convex/server";
import { internal } from "./_generated/api";
import { env, httpAction } from "./_generated/server";
import { daysWaiting } from "./lib/days";
import { ogTitle, shelterShareText } from "./lib/og";
import { photon } from "./photon/client";

const http = httpRouter();
photon.registerRoutes(http);

const DEV_APP_URL = "http://localhost:5173";

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

http.route({
  pathPrefix: "/og/",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const slug = decodeURIComponent(new URL(request.url).pathname.slice("/og/".length)).trim();
    const appUrl = (env.PUBLIC_APP_URL || DEV_APP_URL).replace(/\/+$/, "");
    const dog = slug ? await ctx.runQuery(internal.dogs.ogBySlug, { slug }) : null;
    if (!dog) return Response.redirect(`${appUrl}/`, 302);

    // Actions may read the clock; the number uses the same day math as the browser.
    const days = dog.status === "waiting" ? daysWaiting(dog.availableSince, Date.now(), dog.timezone ?? undefined) : null;
    const title = ogTitle(dog.name, days, dog.status);
    const description = dog.firstLine
      ? `“${dog.firstLine}” Written from ${dog.shelterName ?? "the shelter"}'s own notes, every sentence checked.`
      : `Meet ${dog.name} from ${dog.shelterName ?? "a shelter"}.`;
    const cardUrl = `${appUrl}/d/${encodeURIComponent(dog.slug)}`;

    return ogPage({ title, description, url: cardUrl, image: dog.photoUrl, linkText: `Meet ${dog.name}` });
  }),
});

http.route({
  pathPrefix: "/shelter-og/",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const scanId = decodeURIComponent(new URL(request.url).pathname.slice("/shelter-og/".length)).trim();
    const appUrl = (env.PUBLIC_APP_URL || DEV_APP_URL).replace(/\/+$/, "");
    const scan = scanId ? await ctx.runQuery(internal.scans.ogById, { scanId }) : null;
    if (!scan) return Response.redirect(`${appUrl}/#shelter`, 302);
    const now = Date.now();
    const ranked = scan.dogs.map((d) => ({ name: d.name, days: daysWaiting(d.intakeDate, now) }));
    const { title, description } = shelterShareText(scan.shelterName, scan.totalDogs, ranked);
    const listUrl = `${appUrl}/shelter/${encodeURIComponent(scanId)}`;
    const image = scan.dogs.find((d) => d.photoUrl)?.photoUrl ?? null;
    return ogPage({ title, description, url: listUrl, image, linkText: "See who has waited longest" });
  }),
});

function ogPage(p: { title: string; description: string; url: string; image: string | null; linkText: string }): Response {
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<title>${esc(p.title)}</title>
<meta name="description" content="${esc(p.description)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Still Waiting">
<meta property="og:title" content="${esc(p.title)}">
<meta property="og:description" content="${esc(p.description)}">
<meta property="og:url" content="${esc(p.url)}">
${p.image ? `<meta property="og:image" content="${esc(p.image)}">` : ""}
<meta name="twitter:card" content="${p.image ? "summary_large_image" : "summary"}">
<link rel="canonical" href="${esc(p.url)}">
<meta http-equiv="refresh" content="0; url=${esc(p.url)}">
</head><body><p><a href="${esc(p.url)}">${esc(p.linkText)}</a></p></body></html>`;
  return new Response(html, {
    status: 200,
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=3600" },
  });
}

// GET /photo/:slug (and /photo/_hero for the home page's featured dog) — a stable URL that
// redirects to the stored photo, so index.html can preload the page's main image before any
// JavaScript runs (Lighthouse LCP, docs/04 §3).
http.route({
  pathPrefix: "/photo/",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    let slug: string | null = decodeURIComponent(new URL(request.url).pathname.slice("/photo/".length)).trim();
    if (slug === "_hero") slug = await ctx.runQuery(internal.dogs.heroSlug, {});
    const dog = slug ? await ctx.runQuery(internal.dogs.ogBySlug, { slug }) : null;
    if (!dog?.photoUrl) return new Response("no photo", { status: 404, headers: { "cache-control": "public, max-age=60" } });
    return new Response(null, {
      status: 302,
      headers: { location: dog.photoUrl, "cache-control": "public, max-age=300" },
    });
  }),
});

export default http;
