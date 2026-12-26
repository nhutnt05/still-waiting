// Text + URL normalization (docs/01 §3). Pure, no I/O. Shared by facts.ts and the verifier,
// so "the evidence appears in the notes" means the same thing everywhere.

const QUOTES: Array<[RegExp, string]> = [
  [/[\u2018\u2019\u201A\u201B\u2032]/g, "'"],
  [/[\u201C\u201D\u201E\u201F\u2033]/g, '"'],
  [/[\u2010-\u2015\u2212]/g, "-"],
  [/\u2026/g, "..."],
];

// Emoji, pictographs, variation selectors, ZWJ and bullet glyphs.
const EMOJI = /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{FE0E}\u{FE0F}\u{200D}\u{20E3}]/gu;
const BULLETS = /[\u2022\u2023\u2043\u2219\u25AA\u25CF\u25E6\u2027]/g;

/**
 * Canonical form for comparing text: NFKC, straight quotes, ASCII dashes, no emoji or
 * bullets, lowercase, single spaces, trimmed.
 */
export function normalizeText(input: string): string {
  let s = input.normalize("NFKC");
  for (const [re, rep] of QUOTES) s = s.replace(re, rep);
  s = s.replace(EMOJI, " ").replace(BULLETS, " ");
  return s.toLowerCase().replace(/\s+/g, " ").trim();
}

/**
 * Looser form for evidence matching: normalizeText, then drop punctuation so
 * "housebroken, and crate-trained" matches "housebroken and crate trained". A decimal point
 * between digits stays, so "9.5-pound" reads as 9.5 and not as a separate 5.
 */
export function normalizeForMatch(input: string): string {
  return normalizeText(input)
    .replace(/[^\p{L}\p{N}\s.]/gu, " ")
    .replace(/(?<!\d)\.|\.(?!\d)/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** True when `needle` (after normalizeForMatch) occurs inside `haystack`. Empty needle → false. */
export function containsNormalized(haystack: string, needle: string): boolean {
  const n = normalizeForMatch(needle);
  if (n.length === 0) return false;
  return normalizeForMatch(haystack).includes(n);
}

/**
 * Dedupe key for an adoption URL: http(s) only, lowercase host without "www.", no query,
 * no hash, no trailing slash. Returns null for anything that is not a public http(s) URL.
 */
export function normalizeUrl(input: string): string | null {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  if (!isPublicHost(host)) return null;
  const path = url.pathname.replace(/\/+$/, "");
  return `https://${host}${path}`;
}

/** Rejects localhost, bare IPs and single-label hosts (basic SSRF guard for submitUrl). */
export function isPublicHost(host: string): boolean {
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local")) return false;
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) return false;
  if (host.includes(":") || host.startsWith("[")) return false; // IPv6 literal
  return host.includes(".");
}

/**
 * A link to one of our own cards names a dog we already made: the site's `<app>/d/<slug>` or the
 * unfurl page the bot sends, `<convex site>/og/<slug>`. Return its slug so the caller can look it
 * up instead of scraping our own pages. Any other link returns null.
 */
export function ownCardSlug(input: string, appUrl: string | undefined, siteUrl?: string): string | null {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    return null;
  }
  const host = (h: string) => h.toLowerCase().replace(/^www\./, "");
  const sameHost = (base: string | undefined) => {
    if (!base) return false;
    try {
      return host(new URL(base).host) === host(url.host);
    } catch {
      return false;
    }
  };
  const prefix = sameHost(appUrl) ? "d" : sameHost(siteUrl) ? "og" : null;
  if (!prefix) return null;
  const match = new RegExp(`^/${prefix}/([a-z0-9-]+)/?$`).exec(url.pathname);
  return match ? match[1] : null;
}
