// Days-waiting math (docs/01 §3). Pure: `now` is always passed in (queries never call
// Date.now(); the client computes the live counter). No date → null, never a guess.

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Parses "YYYY-MM-DD" into a UTC day number, or null if it is not a real calendar date. */
export function isoToDayNumber(iso: string): number | null {
  const m = ISO_DATE.exec(iso);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const ms = Date.UTC(y, mo - 1, d);
  const back = new Date(ms);
  if (back.getUTCFullYear() !== y || back.getUTCMonth() !== mo - 1 || back.getUTCDate() !== d) {
    return null;
  }
  return Math.floor(ms / 86_400_000);
}

/** Today's calendar date as "YYYY-MM-DD" in an IANA time zone (UTC when absent/invalid). */
export function localIsoDate(now: number, timeZone?: string): string {
  const fmt = (tz: string) =>
    new Intl.DateTimeFormat("en-CA", {
      timeZone: tz,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date(now));
  try {
    return fmt(timeZone ?? "UTC");
  } catch {
    return fmt("UTC");
  }
}

/**
 * Whole days between `availableSince` and today in the shelter's time zone.
 * Returns null when the date is missing, malformed, or in the future.
 */
export function daysWaiting(
  availableSince: string | undefined | null,
  now: number,
  timeZone?: string,
): number | null {
  if (!availableSince) return null;
  const start = isoToDayNumber(availableSince);
  if (start === null) return null;
  const today = isoToDayNumber(localIsoDate(now, timeZone));
  if (today === null) return null;
  const days = today - start;
  return days < 0 ? null : days;
}
