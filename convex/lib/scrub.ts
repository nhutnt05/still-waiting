// Privacy scrub for anything sent to Sentry (AGENTS.md rule 7, docs/03 §8): no phone numbers,
// emails, space ids or notes text. Pure; shared by the browser and the server.

const EMAIL_RE = /[\w.+-]+@[\w-]+\.[\w.-]+/g;
const PHONE_RE = /\+?\d[\d\s().-]{7,}\d/g;
const SPACE_RE = /\b(?:space|chat|conversation)[_-]?id[=:\s]+\S+/gi;

export function scrubText(s: string): string {
  return s
    .replace(EMAIL_RE, "[email]")
    .replace(SPACE_RE, "[space]")
    .replace(PHONE_RE, "[number]")
    .slice(0, 300);
}

type ScrubbableEvent = {
  message?: string;
  user?: unknown;
  request?: unknown;
  breadcrumbs?: unknown;
  extra?: unknown;
  contexts?: Record<string, unknown>;
  exception?: { values?: Array<{ value?: string }> };
};

/** beforeSend: keeps the error type, our scrubbed message, stack and tags; drops the rest. */
export function scrubEvent<E extends ScrubbableEvent>(event: E): E {
  delete event.user;
  delete event.request;
  delete event.breadcrumbs;
  delete event.extra;
  if (event.message) event.message = scrubText(event.message);
  for (const ex of event.exception?.values ?? []) {
    if (ex.value) ex.value = scrubText(ex.value);
  }
  return event;
}

/**
 * Sentry v11 `dataCollection` (replaces the deprecated `sendDefaultPii`). Its defaults collect user
 * info, headers, bodies and *local variables in stack frames* — which could carry notes text — so
 * everything is off. (@sentry/core types/datacollection.d.ts: "stackFrameVariables ... @default true".)
 */
export const MIN_DATA_COLLECTION = {
  userInfo: false,
  cookies: false,
  httpHeaders: false,
  httpBodies: [] as never[],
  urlQueryParams: false,
  graphQL: { document: false, variables: false },
  genAI: { inputs: false, outputs: false },
  mcp: { inputs: false, outputs: false },
  databaseQueryData: false,
  queues: false,
  stackFrameVariables: false,
};

/** Sentry DSN shape: https://<public key>@<host>/<project id>. Auth tokens and handoff codes fail. */
export function looksLikeDsn(value: string): boolean {
  return /^https:\/\/[0-9a-f]+@[\w.-]+\/\d+$/i.test(value.trim());
}
