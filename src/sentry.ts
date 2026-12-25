// Browser error reporting (docs/03 §8). Imported first in main.tsx, as the Sentry React docs say:
// "Initialize Sentry as early as possible in your application ... import "./instrument"" and
// "Sentry.init({ dsn, tracesSampleRate })". Off when VITE_SENTRY_DSN is unset.
// Privacy (AGENTS.md rule 7): dataCollection all off (sendDefaultPii is deprecated in v11), and
// beforeSend drops user/request/breadcrumbs and masks phone- or email-shaped text.
import * as Sentry from "@sentry/react";
import { MIN_DATA_COLLECTION, scrubEvent } from "../convex/lib/scrub";

const dsn = import.meta.env.VITE_SENTRY_DSN as string | undefined;

export const sentryOn = Boolean(dsn);

if (dsn) {
  Sentry.init({
    dsn,
    environment: import.meta.env.MODE,
    integrations: [Sentry.browserTracingIntegration()],
    tracesSampleRate: 0.1,
    dataCollection: MIN_DATA_COLLECTION,
    beforeSend: (event) => scrubEvent(event),
  });
}
