// Dogs (docs/02 §2–3): submit a URL, read the wall and a card, publish after verification.
// Queries never call Date.now(): they return availableSince and the browser counts the days.
import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import { env, internalMutation, internalQuery, mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import { hashActor } from "./lib/actor";
import { daysWaiting } from "./lib/days";
import { normalizeUrl, ownCardSlug } from "./lib/normalize";
import { rateLimiter } from "./lib/rateLimits";
import { makeSlug } from "./lib/slug";
import { factsForListing } from "./intros";
import { workflow } from "./ingest/workflow";
import { sendCard } from "./photon/send";

type Source = "web" | "imessage";

/**
 * Shared by the web form and iMessage: validate, dedupe, rate-limit, insert the job, start the
 * ingest workflow. `actorKey` is hashed here; raw ids never reach the database.
 */
export async function startSubmission(
  ctx: MutationCtx,
  input: { url: string; actorKey: string; source: Source; photonSpaceId?: string },
): Promise<{ jobId: Id<"jobs"> | null; slug: string | null; dogId: Id<"dogs"> | null }> {
  // Our own card link (the site's /d/ page or the bot's /og/ link, forwarded or pasted back):
  // the dog already exists, so answer with it instead of scraping our own pages.
  const ownSlug = ownCardSlug(input.url, env.PUBLIC_APP_URL, env.CONVEX_SITE_URL);
  if (ownSlug) {
    const dog = await ctx.db
      .query("dogs")
      .withIndex("by_slug", (q) => q.eq("slug", ownSlug))
      .unique();
    if (!dog) {
      throw new ConvexError("That card isn't on Still Waiting. Paste the shelter's adoption page instead.");
    }
    return { jobId: null, slug: dog.slug, dogId: dog._id };
  }

  const normalizedUrl = normalizeUrl(input.url);
  if (!normalizedUrl) {
    throw new ConvexError("Paste a public adoption page link that starts with http or https.");
  }

  // Dedupe: a dog we already made, or a run already in progress, is returned as is.
  const existing = await ctx.db
    .query("jobs")
    .withIndex("by_normalizedUrl", (q) => q.eq("normalizedUrl", normalizedUrl))
    .order("desc")
    .first();
  if (existing && existing.step !== "failed") {
    const dog = existing.dogId ? await ctx.db.get("dogs", existing.dogId) : null;
    // A run already in progress from the web: also send its card to this iMessage space.
    if (!dog && input.photonSpaceId && !existing.photonSpaceId) {
      await ctx.db.patch("jobs", existing._id, { photonSpaceId: input.photonSpaceId });
    }
    return { jobId: existing._id, slug: dog?.slug ?? null, dogId: dog?._id ?? null };
  }

  const actor = await hashActor(input.actorKey, env.ACTOR_HASH_SECRET);
  const perActor = await rateLimiter.limit(ctx, "submitUrlPerActor", { key: actor });
  const global = await rateLimiter.limit(ctx, "submitUrlGlobal");
  if (!perActor.ok || !global.ok) {
    throw new ConvexError("Lots of dogs are being introduced right now. Please try again in a few minutes.");
  }

  const now = Date.now();
  const url = input.url.trim();
  const jobId = await ctx.db.insert("jobs", {
    url,
    normalizedUrl,
    source: input.source,
    step: "queued",
    draftCount: 0,
    photonSpaceId: input.photonSpaceId,
    createdAt: now,
    updatedAt: now,
  });
  const workflowId = await workflow.start(
    ctx,
    internal.ingest.workflow.ingestDog,
    { jobId, url },
    { onComplete: internal.jobs.onIngestComplete, context: { jobId } },
  );
  await ctx.db.patch("jobs", jobId, { workflowId });
  return { jobId, slug: null, dogId: null };
}

/** Paste a public adoption page: validate, rate-limit, dedupe, start the ingest workflow. */
export const submitUrl = mutation({
  args: { url: v.string(), sessionId: v.optional(v.string()) },
  handler: async (ctx, { url, sessionId }) => {
    const { jobId, slug } = await startSubmission(ctx, {
      url,
      actorKey: `web:${sessionId ?? "anonymous"}`,
      source: "web",
    });
    return { jobId, slug };
  },
});

async function cardSummary(ctx: QueryCtx, dog: Doc<"dogs">) {
  const listing = await ctx.db.get("listings", dog.listingId);
  const shelter = await ctx.db.get("shelters", dog.shelterId);
  const intro = await ctx.db
    .query("intros")
    .withIndex("by_dogId", (q) => q.eq("dogId", dog._id))
    .first();
  const photoUrl = listing?.photoStorageId
    ? await ctx.storage.getUrl(listing.photoStorageId)
    : (listing?.photoUrl ?? null);
  return {
    _id: dog._id,
    slug: dog.slug,
    name: dog.name,
    status: dog.status,
    availableSince: dog.availableSince ?? null,
    timezone: shelter?.timezone ?? null,
    shelterName: shelter?.name ?? null,
    photoUrl,
    firstLine: intro?.published[0] ?? null,
    hearts: dog.hearts,
    fosters: dog.fosters,
  };
}

/** Home wall: featured dogs still waiting (longest wait first), then happy endings. */
export const listFeatured = query({
  args: {},
  handler: async (ctx) => {
    const waiting = await ctx.db
      .query("dogs")
      .withIndex("by_featured_and_status", (q) => q.eq("featured", true).eq("status", "waiting"))
      .take(24);
    waiting.sort((a, b) => (a.availableSince ?? "9999").localeCompare(b.availableSince ?? "9999"));
    const adopted = await ctx.db
      .query("dogs")
      .withIndex("by_featured_and_status", (q) => q.eq("featured", true).eq("status", "adopted"))
      .take(12);
    return {
      waiting: await Promise.all(waiting.map((d) => cardSummary(ctx, d))),
      adopted: await Promise.all(adopted.map((d) => cardSummary(ctx, d))),
    };
  },
});

/** The hero dog on the home page (listFeatured's first waiting dog), for GET /photo/_hero. */
export const heroSlug = internalQuery({
  args: {},
  returns: v.union(v.string(), v.null()),
  handler: async (ctx) => {
    const waiting = await ctx.db
      .query("dogs")
      .withIndex("by_featured_and_status", (q) => q.eq("featured", true).eq("status", "waiting"))
      .take(24);
    waiting.sort((a, b) => (a.availableSince ?? "9999").localeCompare(b.availableSince ?? "9999"));
    return waiting[0]?.slug ?? null;
  },
});

/** What the OpenGraph page (http.ts GET /og/:slug) needs to unfurl a link. */
export const ogBySlug = internalQuery({
  args: { slug: v.string() },
  handler: async (ctx, { slug }) => {
    const dog = await ctx.db
      .query("dogs")
      .withIndex("by_slug", (q) => q.eq("slug", slug))
      .unique();
    return dog ? await cardSummary(ctx, dog) : null;
  },
});

/** Card page: the dog, every sentence with its verdict, the shelter and the source link. */
export const getBySlug = query({
  args: { slug: v.string() },
  handler: async (ctx, { slug }) => {
    const dog = await ctx.db
      .query("dogs")
      .withIndex("by_slug", (q) => q.eq("slug", slug))
      .unique();
    if (!dog) return null;
    const summary = await cardSummary(ctx, dog);
    const listing = await ctx.db.get("listings", dog.listingId);
    const intro = await ctx.db
      .query("intros")
      .withIndex("by_dogId", (q) => q.eq("dogId", dog._id))
      .first();
    return {
      ...summary,
      facts: dog.facts,
      adoptedDetectedAt: dog.adoptedDetectedAt ?? null,
      listingUrl: listing?.url ?? null,
      fetchedAt: listing?.fetchedAt ?? null,
      notesText: listing?.notesText ?? "",
      intro: intro
        ? {
            published: intro.published,
            fallback: intro.fallback,
            sentences: intro.sentences,
            stats: intro.stats,
            model: intro.model,
          }
        : null,
    };
  },
});

/** Last workflow step: create or refresh the dog row, link the intro, mark the job ready. */
export const publish = internalMutation({
  args: { jobId: v.id("jobs"), listingId: v.id("listings") },
  returns: v.id("dogs"),
  handler: async (ctx, { jobId, listingId }) => {
    const job = await ctx.db.get("jobs", jobId);
    const listing = await ctx.db.get("listings", listingId);
    if (!job || !listing) throw new Error("job or listing missing");
    const shelter = await ctx.db.get("shelters", listing.shelterId);
    const { facts, availableSince } = factsForListing(listing);
    const name = listing.rawFacts.name?.trim() || "A shelter dog";
    const now = Date.now();
    const status =
      listing.rawFacts.adoptionStatusText === "not listed" ? ("gone" as const) : ("waiting" as const);

    const existing = await ctx.db
      .query("dogs")
      .withIndex("by_listingId", (q) => q.eq("listingId", listingId))
      .first();
    let dogId;
    if (existing) {
      await ctx.db.patch("dogs", existing._id, {
        name,
        facts,
        availableSince,
        featured: existing.featured || job.source === "seed",
      });
      dogId = existing._id;
    } else {
      const days = daysWaiting(availableSince, now, shelter?.timezone);
      dogId = await ctx.db.insert("dogs", {
        slug: makeSlug(name, days, listing.normalizedUrl),
        listingId,
        shelterId: listing.shelterId,
        name,
        facts,
        availableSince,
        status,
        hearts: 0,
        fosters: 0,
        featured: job.source === "seed",
        createdAt: now,
      });
    }

    // One intro per dog: link this job's intro, unlink older ones.
    const intro = await ctx.db
      .query("intros")
      .withIndex("by_jobId", (q) => q.eq("jobId", jobId))
      .first();
    const previous = await ctx.db
      .query("intros")
      .withIndex("by_dogId", (q) => q.eq("dogId", dogId))
      .take(10);
    for (const old of previous) {
      if (old._id !== intro?._id) await ctx.db.patch("intros", old._id, { dogId: undefined });
    }
    if (intro) await ctx.db.patch("intros", intro._id, { dogId });

    await ctx.db.patch("jobs", jobId, { step: "ready", dogId, updatedAt: now });
    // Asked for over iMessage: text the card back to that space (docs/03 §6).
    if (job.photonSpaceId) await sendCard(ctx, job.photonSpaceId, dogId);
    return dogId;
  },
});
