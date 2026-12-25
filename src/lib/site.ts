// The deployment's HTTP actions origin (*.convex.site), derived from the client URL.
export const SITE = (import.meta.env.VITE_CONVEX_URL as string | undefined)?.replace(/\.convex\.cloud\/?$/, ".convex.site");

/**
 * Stable photo URL (convex/http.ts GET /photo/:slug, a redirect to the stored file). index.html
 * preloads the same URL before React starts, so the main photo arrives early. Only used when the
 * dog has a stored photo; otherwise the card shows its placeholder.
 */
export function photoSrc(slug: string, storedUrl: string | null): string | null {
  if (!storedUrl || !SITE) return storedUrl;
  return `${SITE}/photo/${encodeURIComponent(slug)}`;
}
