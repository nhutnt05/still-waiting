// Rate limits (docs/02 §6) on the @convex-dev/rate-limiter component.
// README: "const rateLimiter = new RateLimiter(components.rateLimiter, { ... })" and
// "await rateLimiter.limit(ctx, "sendMessage", { key: userId })". Periods are milliseconds.
import { DAY, HOUR, MINUTE, RateLimiter } from "@convex-dev/rate-limiter";
import { components } from "../_generated/api";

export const rateLimiter = new RateLimiter(components.rateLimiter, {
  // New URLs: 5 per hour per actor (salted session hash), 60 per hour across everyone.
  submitUrlPerActor: { kind: "token bucket", rate: 5, period: HOUR, capacity: 5 },
  submitUrlGlobal: { kind: "fixed window", rate: 60, period: HOUR },
  // Whole-shelter scans: 3 per hour per actor, 30 per hour across everyone.
  scanPerActor: { kind: "token bucket", rate: 3, period: HOUR, capacity: 3 },
  scanGlobal: { kind: "fixed window", rate: 30, period: HOUR },
  // LLM cost cap: 120 intros per day for the whole app.
  llmWrite: { kind: "fixed window", rate: 120, period: DAY },
  // Hearts / "I'd foster" taps: 30 per minute per actor.
  react: { kind: "token bucket", rate: 30, period: MINUTE, capacity: 30 },
  // Inbound iMessages: 20 per minute per Photon space.
  photonInbound: { kind: "token bucket", rate: 20, period: MINUTE, capacity: 20 },
  // The iMessage help line: once per 2 minutes per chat, so a burst of messages gets one answer.
  photonHelp: { kind: "token bucket", rate: 1, period: 2 * MINUTE, capacity: 1 },
});
