// Browser error reporting (docs/03 §8). Off when VITE_SENTRY_DSN is unset.
// Sentry React docs: "Sentry.init({ dsn, tracesSampleRate })". The SDK is loaded after the first
// paint (Lighthouse, docs/04 §3), so it never delays the page; errors thrown before it loads are
// queued here and sent once it's ready.
// Privacy (AGENTS.md rule 7): dataCollection all off (sendDefaultPii is deprecated in v11), and
// beforeSend drops user/request/breadcrumbs and masks phone- or email-shaped text.
import { MIN_DATA_COLLECTION, scrubEvent } from "../convex/lib/scrub";

// vite.config.ts lets only a real DSN through; anything else arrives as "".
const dsn = (import.meta.env.VITE_SENTRY_DSN as string | undefined) || undefined;

export const sentryOn = Boolean(dsn);

type SentryReact = typeof import("@sentry/react");
let sdk: Promise<SentryReact> | null = null;
const early: unknown[] = [];

function load(): Promise<SentryReact> {
  sdk ??= import("@sentry/react").then((Sentry) => {
    Sentry.init({
      dsn,
      environment: import.meta.env.MODE,
      integrations: [Sentry.browserTracingIntegration()],
      tracesSampleRate: 0.1,
      dataCollection: MIN_DATA_COLLECTION,
      beforeSend: (event) => scrubEvent(event),
    });
    window.removeEventListener("error", onEarlyError);
    window.removeEventListener("unhandledrejection", onEarlyRejection);
    for (const e of early.splice(0)) Sentry.captureException(e);
    return Sentry;
  });
  return sdk;
}

function onEarlyError(e: ErrorEvent) {
  early.push(e.error ?? new Error(e.message));
}
function onEarlyRejection(e: PromiseRejectionEvent) {
  early.push(e.reason);
}

/** Reports one error (used by the app's error boundary). */
export function reportError(error: unknown): void {
  if (!dsn) return;
  void load().then((Sentry) => Sentry.captureException(error));
}

if (dsn) {
  window.addEventListener("error", onEarlyError);
  window.addEventListener("unhandledrejection", onEarlyRejection);
  // A few seconds after load, when the browser is idle: the SDK (~160 KB gzipped with tracing)
  // never competes with the first render or the card's data.
  const start = () =>
    setTimeout(() => {
      if ("requestIdleCallback" in window) window.requestIdleCallback(() => void load(), { timeout: 5000 });
      else void load();
    }, 3000);
  if (document.readyState === "complete") start();
  else window.addEventListener("load", start, { once: true });
}
