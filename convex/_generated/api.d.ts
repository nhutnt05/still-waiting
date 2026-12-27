/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as adopted from "../adopted.js";
import type * as adoptedDb from "../adoptedDb.js";
import type * as crons from "../crons.js";
import type * as dogs from "../dogs.js";
import type * as eval from "../eval.js";
import type * as evalData from "../evalData.js";
import type * as fixtures from "../fixtures.js";
import type * as http from "../http.js";
import type * as ingest_anchor from "../ingest/anchor.js";
import type * as ingest_fetch from "../ingest/fetch.js";
import type * as ingest_fetchedListing from "../ingest/fetchedListing.js";
import type * as ingest_firecrawl from "../ingest/firecrawl.js";
import type * as ingest_shelterScan from "../ingest/shelterScan.js";
import type * as ingest_shelterluv from "../ingest/shelterluv.js";
import type * as ingest_store from "../ingest/store.js";
import type * as ingest_workflow from "../ingest/workflow.js";
import type * as intros from "../intros.js";
import type * as jobs from "../jobs.js";
import type * as lib_actor from "../lib/actor.js";
import type * as lib_adoption from "../lib/adoption.js";
import type * as lib_contacts from "../lib/contacts.js";
import type * as lib_days from "../lib/days.js";
import type * as lib_evalSummary from "../lib/evalSummary.js";
import type * as lib_facts from "../lib/facts.js";
import type * as lib_imageType from "../lib/imageType.js";
import type * as lib_json from "../lib/json.js";
import type * as lib_listingGate from "../lib/listingGate.js";
import type * as lib_normalize from "../lib/normalize.js";
import type * as lib_og from "../lib/og.js";
import type * as lib_photonRoute from "../lib/photonRoute.js";
import type * as lib_rateLimits from "../lib/rateLimits.js";
import type * as lib_scrub from "../lib/scrub.js";
import type * as lib_sentry from "../lib/sentry.js";
import type * as lib_shelterScan from "../lib/shelterScan.js";
import type * as lib_slug from "../lib/slug.js";
import type * as lib_verify from "../lib/verify.js";
import type * as media from "../media.js";
import type * as photon_client from "../photon/client.js";
import type * as photon_dogOfTheDay from "../photon/dogOfTheDay.js";
import type * as photon_inbound from "../photon/inbound.js";
import type * as photon_send from "../photon/send.js";
import type * as photon_status from "../photon/status.js";
import type * as photos from "../photos.js";
import type * as proof from "../proof.js";
import type * as reactions from "../reactions.js";
import type * as samples from "../samples.js";
import type * as scans from "../scans.js";
import type * as seed from "../seed.js";
import type * as sentryReport from "../sentryReport.js";
import type * as writer_intro from "../writer/intro.js";
import type * as writer_llm from "../writer/llm.js";
import type * as writer_prompt from "../writer/prompt.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  adopted: typeof adopted;
  adoptedDb: typeof adoptedDb;
  crons: typeof crons;
  dogs: typeof dogs;
  eval: typeof eval;
  evalData: typeof evalData;
  fixtures: typeof fixtures;
  http: typeof http;
  "ingest/anchor": typeof ingest_anchor;
  "ingest/fetch": typeof ingest_fetch;
  "ingest/fetchedListing": typeof ingest_fetchedListing;
  "ingest/firecrawl": typeof ingest_firecrawl;
  "ingest/shelterScan": typeof ingest_shelterScan;
  "ingest/shelterluv": typeof ingest_shelterluv;
  "ingest/store": typeof ingest_store;
  "ingest/workflow": typeof ingest_workflow;
  intros: typeof intros;
  jobs: typeof jobs;
  "lib/actor": typeof lib_actor;
  "lib/adoption": typeof lib_adoption;
  "lib/contacts": typeof lib_contacts;
  "lib/days": typeof lib_days;
  "lib/evalSummary": typeof lib_evalSummary;
  "lib/facts": typeof lib_facts;
  "lib/imageType": typeof lib_imageType;
  "lib/json": typeof lib_json;
  "lib/listingGate": typeof lib_listingGate;
  "lib/normalize": typeof lib_normalize;
  "lib/og": typeof lib_og;
  "lib/photonRoute": typeof lib_photonRoute;
  "lib/rateLimits": typeof lib_rateLimits;
  "lib/scrub": typeof lib_scrub;
  "lib/sentry": typeof lib_sentry;
  "lib/shelterScan": typeof lib_shelterScan;
  "lib/slug": typeof lib_slug;
  "lib/verify": typeof lib_verify;
  media: typeof media;
  "photon/client": typeof photon_client;
  "photon/dogOfTheDay": typeof photon_dogOfTheDay;
  "photon/inbound": typeof photon_inbound;
  "photon/send": typeof photon_send;
  "photon/status": typeof photon_status;
  photos: typeof photos;
  proof: typeof proof;
  reactions: typeof reactions;
  samples: typeof samples;
  scans: typeof scans;
  seed: typeof seed;
  sentryReport: typeof sentryReport;
  "writer/intro": typeof writer_intro;
  "writer/llm": typeof writer_llm;
  "writer/prompt": typeof writer_prompt;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  workflow: import("@convex-dev/workflow/_generated/component.js").ComponentApi<"workflow">;
  actionCache: import("@convex-dev/action-cache/_generated/component.js").ComponentApi<"actionCache">;
  rateLimiter: import("@convex-dev/rate-limiter/_generated/component.js").ComponentApi<"rateLimiter">;
  photon: import("@photon-ai/convex/_generated/component.js").ComponentApi<"photon">;
};
