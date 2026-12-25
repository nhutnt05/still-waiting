"use node";
// Server error reporting (docs/03 §8). Import only from "use node" files.
// Sentry docs (https://docs.sentry.io/platforms/javascript/guides/node/):
//   "Sentry.init({ dsn: "...", tracesSampleRate: 1.0 })", "Sentry.captureException(err)",
//   "flush(timeout?): Promise<boolean>" — Convex actions end when the handler returns, so we flush
//   before rethrowing.
// Tags are only `step` and `fetchedVia`; no notes, ids, phone numbers or space ids (rule 7).
import { MIN_DATA_COLLECTION, scrubEvent } from "./scrub";

type SentryNode = typeof import("@sentry/node");
let sdk: Promise<SentryNode | null> | null = null;

/** Lazy load + init: off (and nothing imported) when SENTRY_DSN is unset. */
export function sentryReady(): Promise<SentryNode | null> {
  if (sdk) return sdk;
  const dsn = process.env.SENTRY_DSN;
  if (!dsn) return (sdk = Promise.resolve(null));
  if (!looksLikeDsn(dsn)) {
    // Never hand a wrong value to the SDK: it would log it (it may be a token).
    console.warn("sentry off: SENTRY_DSN is not a DSN (expected https://<key>@<org>.ingest.sentry.io/<project>)");
    return (sdk = Promise.resolve(null));
  }
  return (sdk = import("@sentry/node").then((Sentry) => {
    initSentry(Sentry, dsn);
    return Sentry;
  }));
}

/** Sentry DSN shape: https://<public key>@<host>/<project id>. */
export function looksLikeDsn(value: string): boolean {
  return /^https:\/\/[0-9a-f]+@[\w.-]+\/\d+$/i.test(value.trim());
}

function initSentry(Sentry: SentryNode, dsn: string) {
  Sentry.init({
    dsn,
    environment: process.env.CONVEX_CLOUD_URL?.includes("convex.cloud") ? "convex" : "local",
    tracesSampleRate: 0,
    // No auto instrumentation: no request bodies, URLs or breadcrumbs leave the deployment.
    defaultIntegrations: false,
    dataCollection: MIN_DATA_COLLECTION,
    beforeSend: (event) => scrubEvent(event),
  });
}

export type SentryTags = { step: string; fetchedVia?: string };

/** Reports one error with our tags and waits for it to be sent. Never throws. */
export async function reportError(err: unknown, tags: SentryTags): Promise<void> {
  try {
    const Sentry = await sentryReady();
    if (!Sentry) return;
    Sentry.captureException(err, { tags });
    const sent = await Sentry.flush(2000);
    console.log(`sentry: ${sent ? "sent" : "flush timed out"} (step ${tags.step})`);
  } catch {
    // reporting must never break the step
  }
}

/** Runs a network step; on failure reports it to Sentry and rethrows (so retries still happen). */
export async function withSentry<T>(tags: SentryTags, fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    await reportError(e, tags);
    throw e;
  }
}
