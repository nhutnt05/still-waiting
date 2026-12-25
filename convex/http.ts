// HTTP routes (docs/02 §4).
// POST /photon/webhook — mounted by @photon-ai/convex (README: "photon.registerRoutes(http)"). It
// verifies the Standard Webhooks signature with PHOTON_WEBHOOK_SECRET (401 on a bad signature or a
// timestamp more than 5 minutes off, 500 when the secret is unset), stores the message, answers 200,
// then the scheduler runs photon/inbound.ts.
// GET /og/:slug — a tiny page with OpenGraph tags so a dog's link unfurls with its photo and
// "Brody — 1,397 days waiting" in iMessage and social apps, then sends people on to the card.
// Docs (config/http.mdx): "http.route({ pathPrefix: "/getMessages/", method: "GET", handler: httpAction(...) })".
import { httpRouter } from "convex/server";
import { internal } from "./_generated/api";
import { env, httpAction } from "./_generated/server";
import { daysWaiting } from "./lib/days";
import { ogTitle } from "./lib/og";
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

    const html = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Still Waiting">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(cardUrl)}">
${dog.photoUrl ? `<meta property="og:image" content="${esc(dog.photoUrl)}">` : ""}
<meta name="twitter:card" content="${dog.photoUrl ? "summary_large_image" : "summary"}">
<link rel="canonical" href="${esc(cardUrl)}">
<meta http-equiv="refresh" content="0; url=${esc(cardUrl)}">
</head><body><p><a href="${esc(cardUrl)}">Meet ${esc(dog.name)}</a></p></body></html>`;
    return new Response(html, {
      status: 200,
      headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=3600" },
    });
  }),
});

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
