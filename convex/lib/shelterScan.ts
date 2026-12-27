// Shelter scan (pure): find a shelter's Shelterluv list from whatever page was pasted, then rank
// its dogs by how long they have been waiting. Deterministic: no clock, no network, no LLM.
// The list is the public endpoint the shelter's own embed calls:
// GET https://new.shelterluv.com/api/v3/available-animals/<shelterId>?embedded=1
import { isoFromUnixSeconds } from "./facts";

export type ScanDog = {
  uniqueId: string;
  name: string;
  intakeDate: string; // YYYY-MM-DD (UTC day of the Shelterluv intake timestamp)
  url: string; // the dog's own Shelterluv page, which the ingest pipeline reads
  photoUrl?: string;
  breed?: string;
  sex?: string;
};

export type ShelterluvRefs = { shelterId: number | null; animalUrl: string | null };

const ANIMAL_ID = /[A-Za-z0-9]+-A-\d+/;

/** `new.shelterluv.com/embed/1579` (the shelter's own list embed) → 1579. */
export function shelterIdFromUrl(input: string): number | null {
  let u: URL;
  try {
    u = new URL(input.trim());
  } catch {
    return null;
  }
  if (!/(^|\.)shelterluv\.com$/i.test(u.hostname)) return null;
  const m = /^\/embed\/(\d+)\/?$/.exec(u.pathname);
  return m ? Number(m[1]) : null;
}

/**
 * Shelterluv references in a page's HTML: `window.shelterId = 1579`, the standard embed snippet
 * (`var GID = 1579;` next to shelterluv_embed.js), an embed iframe (`shelterluv.com/embed/1579`)
 * or, failing those, one animal's page, whose HTML names the shelter.
 */
export function findShelterluvRefs(html: string): ShelterluvRefs {
  const snippet = /shelterluv_embed\.js/i.test(html) ? /\bGID\s*=\s*["']?(\d+)/.exec(html) : null;
  const direct =
    /shelterId\s*=\s*["']?(\d+)/.exec(html) ?? snippet ?? /shelterluv\.com\/embed\/(\d+)(?![\d-])/i.exec(html);
  const animal = new RegExp(String.raw`shelterluv\.com/embed/animal/(${ANIMAL_ID.source})`, "i").exec(html);
  return {
    shelterId: direct ? Number(direct[1]) : null,
    animalUrl: animal ? `https://new.shelterluv.com/embed/animal/${animal[1]}` : null,
  };
}

type RawAnimal = {
  uniqueId?: unknown;
  name?: unknown;
  species?: unknown;
  adoptable?: unknown;
  intake_date?: unknown;
  public_url?: unknown;
  photos?: unknown;
  breed?: unknown;
  sex?: unknown;
};

/** The shelter's cover photo if one is marked, otherwise the first in the shelter's own order. */
function firstPhoto(photos: unknown): string | undefined {
  const list = Array.isArray(photos) ? photos : photos && typeof photos === "object" ? Object.values(photos) : [];
  const usable = (list as Array<{ url?: unknown; isCover?: unknown; order_column?: unknown }>)
    .map((p, i) => ({
      url: p?.url,
      cover: p?.isCover === true,
      order: Number.isFinite(Number(p?.order_column)) ? Number(p?.order_column) : Number.MAX_SAFE_INTEGER,
      i,
    }))
    .filter((p): p is { url: string; cover: boolean; order: number; i: number } =>
      typeof p.url === "string" && /^https:\/\//.test(p.url),
    )
    .sort((a, b) => Number(b.cover) - Number(a.cover) || a.order - b.order || a.i - b.i);
  return usable[0]?.url;
}

function text(value: unknown): string | undefined {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : undefined;
}

/**
 * Dogs still listed, longest wait first: species "Dog", not marked unadoptable, with a real intake
 * timestamp. Ties keep the shelter's order. Returns the top `limit` and how many dogs there are.
 */
export function rankDogs(payload: unknown, limit: number): { total: number; dogs: ScanDog[] } {
  const list = (payload as { animals?: unknown })?.animals;
  if (!Array.isArray(list)) return { total: 0, dogs: [] };
  const dogs: Array<ScanDog & { intake: number }> = [];
  for (const raw of list as RawAnimal[]) {
    if (String(raw?.species ?? "").toLowerCase() !== "dog") continue;
    if (raw.adoptable === false || raw.adoptable === 0 || raw.adoptable === "0") continue;
    const uniqueId = text(raw.uniqueId);
    const intake = Number(raw.intake_date);
    const intakeDate = Number.isFinite(intake) && intake > 0 ? isoFromUnixSeconds(intake) : undefined;
    if (!uniqueId || !ANIMAL_ID.test(uniqueId) || !intakeDate) continue;
    const publicUrl = text(raw.public_url);
    dogs.push({
      uniqueId,
      name: text(raw.name) ?? uniqueId,
      intakeDate,
      intake,
      url:
        publicUrl && /^https:\/\/new\.shelterluv\.com\/embed\/animal\//.test(publicUrl)
          ? publicUrl
          : `https://new.shelterluv.com/embed/animal/${uniqueId}`,
      photoUrl: firstPhoto(raw.photos),
      breed: text(raw.breed),
      sex: text(raw.sex),
    });
  }
  const ranked = dogs
    .map((d, i) => ({ d, i }))
    .sort((a, b) => a.d.intake - b.d.intake || a.i - b.i)
    .slice(0, limit)
    .map(({ d: { intake: _intake, ...dog } }) => dog);
  return { total: dogs.length, dogs: ranked };
}
