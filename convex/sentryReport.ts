"use node";
// Sentry from the default runtime (docs/03 §8): mutations can't load @sentry/node, so they
// schedule this action with an already-scrubbed error name + message (no notes, no ids).
import { v } from "convex/values";
import { internalAction } from "./_generated/server";
import { reportError } from "./lib/sentry";

export const report = internalAction({
  args: { step: v.string(), name: v.string(), message: v.string(), fetchedVia: v.optional(v.string()) },
  returns: v.null(),
  handler: async (_ctx, { step, name, message, fetchedVia }) => {
    const err = new Error(message);
    err.name = name;
    await reportError(err, { step, fetchedVia });
    return null;
  },
});
