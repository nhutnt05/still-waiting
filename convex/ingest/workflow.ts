// The ingest pipeline (docs/01 §2) as a durable @convex-dev/workflow run.
// README: "workflow.define({ args, returns }).handler(async (step, args) => ...)" and
// "await step.runAction(internal.example.myAction, args, { retry: { maxAttempts: 2, ... } })".
//
// fetch (cached) → save listing + facts → write (LLM) → verify (pure code) → photo → publish.
// Every step patches our own `jobs` row, which the UI subscribes to. Network steps retry at most
// twice with backoff; pure steps don't retry. Seeded fixtures pass `listingId` and skip the fetch.
import { WorkflowManager } from "@convex-dev/workflow";
import { v } from "convex/values";
import { components, internal } from "../_generated/api";

export const workflow = new WorkflowManager(components.workflow);

const NETWORK_RETRY = { maxAttempts: 3, initialBackoffMs: 2_000, base: 2 }; // 1 try + ≤ 2 retries

export const ingestDog = workflow
  .define({
    args: {
      jobId: v.id("jobs"),
      url: v.string(),
      listingId: v.optional(v.id("listings")),
    },
  })
  .handler(async (step, args): Promise<void> => {
    let listingId = args.listingId;
    if (!listingId) {
      await step.runMutation(internal.jobs.setStep, { jobId: args.jobId, step: "fetching" });
      const fetched = await step.runAction(
        internal.ingest.fetch.fetchListing,
        { jobId: args.jobId, url: args.url },
        { retry: NETWORK_RETRY },
      );
      listingId = await step.runMutation(internal.ingest.store.saveListing, {
        jobId: args.jobId,
        url: args.url,
        fetched,
      });
    }
    await step.runMutation(internal.jobs.setStep, { jobId: args.jobId, step: "writing", listingId });
    await step.runAction(
      internal.writer.intro.write,
      { jobId: args.jobId, listingId },
      { retry: NETWORK_RETRY },
    );
    await step.runMutation(internal.intros.applyVerification, { jobId: args.jobId, listingId });
    await step.runAction(internal.media.storePhoto, { listingId }, { retry: NETWORK_RETRY });
    await step.runMutation(internal.dogs.publish, { jobId: args.jobId, listingId });
  });
