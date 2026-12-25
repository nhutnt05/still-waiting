// Has a waiting dog left the shelter? (docs/02 §3 `adopted.checkAll`, docs/03 §2b). Pure code.
//
// Honesty (AGENTS.md rule 4): "adopted" is claimed only when the shelter's own page or record
// says so. A listing that simply disappears (404, "no longer available", missing from the
// Shelterluv available list) is "gone": the dog may have been adopted, transferred or returned
// to an owner, and we don't know which. Anything unclear keeps the dog "waiting".

export type Recheck = {
  /** Shelterluv: is the animal still in the shelter's public available list? */
  listed?: boolean | null;
  /** HTTP status of the adoption page, when it was fetched. */
  httpStatus?: number | null;
  /** Readable page text or status text, when it was fetched. */
  pageText?: string | null;
};

export type Decision = "waiting" | "adopted" | "gone";

const ADOPTED_RE =
  /\b(?:has been adopted|was adopted|got adopted|i(?:'m| am) adopted|found (?:a|my|his|her|their) (?:forever |new )?home|status:?\s*adopted|adoption (?:is )?(?:complete|finali[sz]ed))\b/i;
const GONE_RE =
  /\b(?:no longer available|not available for adoption|is no longer listed|listing (?:has been )?removed|animal (?:was )?not found|page not found)\b/i;

export function decideStatus(r: Recheck): Decision {
  const text = r.pageText ?? "";
  if (ADOPTED_RE.test(text)) return "adopted";
  if (r.httpStatus === 404 || r.httpStatus === 410) return "gone";
  if (GONE_RE.test(text)) return "gone";
  if (r.listed === false) return "gone";
  return "waiting";
}

export type RecheckTarget = {
  url: string;
  shelterluv?: { shelterId: number; uniqueId: string } | null;
};

export type RecheckDeps = {
  /** Shelterluv available list: true = still listed, false = not in the list. Throws on HTTP errors. */
  shelterluvListed: (shelterId: number, uniqueId: string) => Promise<boolean>;
  /** Firecrawl read of the page. Throws when the scrape fails. */
  firecrawl: (url: string) => Promise<{ httpStatus: number | null; text: string }>;
  /** Anchor Browser read, used when Firecrawl fails. Throws when it fails too. */
  anchor: (url: string) => Promise<{ text: string }>;
};

export type RecheckResult = {
  decision: Decision;
  fetchedVia: "shelterluv" | "firecrawl" | "anchorbrowser";
};

/**
 * One listing's re-check. Shelterluv dogs use the shelter's own available list (deterministic,
 * no key); other pages are read with Firecrawl, then Anchor. Throws only when every read failed,
 * so the caller keeps the dog "waiting" and tries again tomorrow.
 */
export async function recheckListing(t: RecheckTarget, deps: RecheckDeps): Promise<RecheckResult> {
  if (t.shelterluv) {
    const listed = await deps.shelterluvListed(t.shelterluv.shelterId, t.shelterluv.uniqueId);
    return { decision: decideStatus({ listed }), fetchedVia: "shelterluv" };
  }
  try {
    const page = await deps.firecrawl(t.url);
    return { decision: decideStatus({ httpStatus: page.httpStatus, pageText: page.text }), fetchedVia: "firecrawl" };
  } catch {
    const page = await deps.anchor(t.url);
    return { decision: decideStatus({ pageText: page.text }), fetchedVia: "anchorbrowser" };
  }
}
