// Shelterluv enrichment (docs/03 §2b). Deterministic: plain fetch, no key, no LLM.
// Date + tags + availability come from the public listing endpoint the shelter's own embed calls:
// GET https://new.shelterluv.com/api/v3/available-animals/<shelterId>?embedded=1, matched by uniqueId.

export type ShelterluvAnimal = {
  uniqueId: string;
  name?: string;
  intakeUnixSeconds?: number;
  attributes: string[];
};

/** "https://new.shelterluv.com/embed/animal/DDAR-A-31" → { uniqueId: "DDAR-A-31", prefix: "DDAR" }. */
export function parseShelterluvUrl(url: string): { uniqueId: string; prefix: string } | null {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  if (!/(^|\.)shelterluv\.com$/.test(u.hostname)) return null;
  const last = u.pathname.replace(/\/+$/, "").split("/").pop() ?? "";
  const m = /^([A-Za-z0-9]+)-A-\d+$/.exec(last);
  return m ? { uniqueId: last, prefix: m[1] } : null;
}

/** `window.shelterId = 42542` in the rendered page HTML. */
export function parseShelterId(html: string): number | null {
  const m = /shelterId\s*=\s*["']?(\d+)/.exec(html);
  return m ? Number(m[1]) : null;
}

type RawAnimal = {
  uniqueId?: unknown;
  name?: unknown;
  intake_date?: unknown;
  attributes?: unknown;
};

/** Finds one animal in the endpoint's JSON. Missing → null (adopted or gone). */
export function findAnimal(payload: unknown, uniqueId: string): ShelterluvAnimal | null {
  const list = (payload as { animals?: unknown })?.animals;
  if (!Array.isArray(list)) return null;
  const raw = (list as RawAnimal[]).find((a) => a?.uniqueId === uniqueId);
  if (!raw) return null;
  const intake = Number(raw.intake_date);
  const attributes = Array.isArray(raw.attributes)
    ? raw.attributes
        .map((a: unknown) =>
          typeof a === "string" ? a : (a as { AttributeName?: unknown })?.AttributeName,
        )
        .filter((a): a is string => typeof a === "string" && a.trim().length > 0)
    : [];
  return {
    uniqueId,
    name: typeof raw.name === "string" ? raw.name : undefined,
    intakeUnixSeconds: Number.isFinite(intake) && intake > 0 ? intake : undefined,
    attributes,
  };
}

/** Fetches the shelter's available-animals list and returns our animal (null = not listed). */
export async function fetchShelterluvAnimal(
  shelterId: number,
  uniqueId: string,
): Promise<ShelterluvAnimal | null> {
  const res = await fetch(
    `https://new.shelterluv.com/api/v3/available-animals/${shelterId}?embedded=1`,
    { headers: { accept: "application/json" } },
  );
  if (!res.ok) throw new Error(`shelterluv list HTTP ${res.status}`);
  return findAnimal(await res.json(), uniqueId);
}

/** Shelter name from the <title> of its adopt page; null when unreadable. */
export async function fetchShelterluvName(prefix: string): Promise<string | null> {
  const res = await fetch(`https://new.shelterluv.com/matchme/adopt/${prefix}/Dog`);
  if (!res.ok) return null;
  const m = /<title>([^<]+)<\/title>/i.exec(await res.text());
  return m ? shelterNameFromTitle(m[1]) : null;
}

/** "Humane Society of Tampa Bay, Inc. | Apply for Adoption: Dog" → "Humane Society of Tampa Bay, Inc." */
export function shelterNameFromTitle(title: string): string | null {
  const name = title.replace(/\s+/g, " ").split(/\s+[|–—-]\s+/)[0].trim();
  return name.length > 0 && !/^shelterluv$/i.test(name) ? name : null;
}
