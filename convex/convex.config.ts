// App config: components + typed environment (docs/02 §6, docs/01 §4).
//
// Components (each README read in node_modules/@convex-dev/<name>/README.md):
// - workflow     — durable ingest pipeline: fetch → facts → write → verify → photo → publish.
// - actionCache  — caches Firecrawl / Anchor / Shelterluv fetches per normalized URL (24 h).
// - rateLimiter  — submitUrl, llmWrite, react, photonInbound limits (convex/lib/rateLimits.ts).
// - photon       — @photon-ai/convex: verifies + stores iMessage webhooks before the 200, and sends
//                  replies through an outbox with retries (README "How the pipeline behaves").
//
// Env: every variable is optional so a missing key turns that feature off with a clear
// message instead of failing the deploy. Read only via `import { env } from "./_generated/server"`.
// docs/config/convex-config.mdx: "const app = defineApp({ env: { RESEND_API_KEY: v.string(), ... } })"
import { defineApp } from "convex/server";
import { v } from "convex/values";
import workflow from "@convex-dev/workflow/convex.config.js";
import actionCache from "@convex-dev/action-cache/convex.config.js";
import rateLimiter from "@convex-dev/rate-limiter/convex.config.js";
import photon from "@photon-ai/convex/convex.config";

const optional = v.optional(v.string());

const app = defineApp({
  env: {
    // Ingest
    FIRECRAWL_API_KEY: optional,
    ANCHORBROWSER_API_KEY: optional,
    // Writer (LLM) through the relay: key + base URL, model defaults to claude-opus-5-5
    ANTHROPIC_API_KEY: optional,
    ANTHROPIC_BASE_URL: optional,
    LLM_MODEL: optional,
    // Photon iMessage (@photon-ai/convex README: "PHOTON_PROJECT_ID | PHOTON_API_KEY | PHOTON_WEBHOOK_SECRET")
    PHOTON_PROJECT_ID: optional,
    PHOTON_API_KEY: optional,
    PHOTON_WEBHOOK_SECRET: optional,
    PHOTON_BASE_URL: optional,
    PHOTON_BOT_HANDLE: optional, // the bot's iMessage number/email, shown on the card ("Text the link to …")
    PUBLIC_APP_URL: optional,
    // Privacy: salt for actor / space hashes
    ACTOR_HASH_SECRET: optional,
    // Observability
    SENTRY_DSN: optional,
    // Optional video (off)
    HEDRA_API_KEY: optional,
  },
});

app.use(workflow);
app.use(actionCache);
app.use(rateLimiter);
app.use(photon);

export default app;
