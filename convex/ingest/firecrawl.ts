"use node";
// Firecrawl fetch (docs/03 §2), package `firecrawl`.
// Docs (https://docs.firecrawl.dev/features/llm-extract.md): "In v2, the schema is embedded
// directly inside the format object as formats: [{type: "json", schema: {...}}]."
import { Firecrawl } from "firecrawl";
import type { RawFacts } from "../lib/facts";
import { normalizeForMatch } from "../lib/normalize";

export const LISTING_SCHEMA = {
  type: "object",
  properties: {
    name: { type: "string" },
    shelterName: { type: "string" },
    photoUrl: { type: "string", description: "absolute URL of the main photo of this animal" },
    ageText: { type: "string" },
    sex: { type: "string" },
    weightText: { type: "string" },
    breed: { type: "string" },
    goodWithKids: { type: "string" },
    goodWithCats: { type: "string" },
    goodWithDogs: { type: "string" },
    houseTrained: { type: "string" },
    energy: { type: "string" },
    specialNeeds: { type: "string" },
    availableSinceText: { type: "string", description: "date the animal became available, as written" },
    intakeDateText: { type: "string", description: "intake / arrival date, as written" },
    staffNotes: {
      type: "string",
      description: "the full free-text description written by the shelter, copied verbatim",
    },
    adoptionStatusText: { type: "string" },
  },
  required: ["name", "staffNotes"],
} as const;

export type Extracted = RawFacts & { staffNotes?: string };

export type FirecrawlResult = {
  markdown: string;
  rawHtml: string;
  extracted: Extracted;
  httpStatus?: number;
};

/** Keeps only string fields from the extractor's JSON (it is untyped `unknown`). */
export function toExtracted(json: unknown): Extracted {
  const out: Record<string, string> = {};
  if (json && typeof json === "object") {
    for (const key of Object.keys(LISTING_SCHEMA.properties)) {
      const value = (json as Record<string, unknown>)[key];
      if (typeof value === "string" && value.trim().length > 0) out[key] = value.trim();
    }
  }
  return out as Extracted;
}

/**
 * The notes the verifier will trust: the extractor's staffNotes only if they really appear on
 * the page (normalized), otherwise null so the caller can fall back. Never a paraphrase.
 */
export function notesFromPage(staffNotes: string | undefined, pageText: string): string | null {
  const notes = (staffNotes ?? "").replace(/\s+/g, " ").trim();
  if (notes.length < 80) return null;
  const page = normalizeForMatch(pageText);
  const probe = normalizeForMatch(notes).slice(0, 120);
  return page.includes(probe) ? notes : null;
}

export async function scrapeWithFirecrawl(url: string, apiKey: string): Promise<FirecrawlResult> {
  const fc = new Firecrawl({ apiKey });
  const doc = await fc.scrape(url, {
    formats: ["markdown", "rawHtml", { type: "json", schema: LISTING_SCHEMA }],
    timeout: 30_000,
  });
  return {
    markdown: doc.markdown ?? "",
    rawHtml: doc.rawHtml ?? "",
    extracted: toExtracted(doc.json),
    httpStatus: doc.metadata?.statusCode,
  };
}

/**
 * Rendered HTML only, no JSON extraction: enough to find the Shelterluv embed on a shelter's own
 * website. Same v2 `scrape` call as above with `formats: ["rawHtml"]`.
 */
export async function scrapeRawHtml(url: string, apiKey: string): Promise<string> {
  const fc = new Firecrawl({ apiKey });
  const doc = await fc.scrape(url, { formats: ["rawHtml"], timeout: 30_000 });
  return doc.rawHtml ?? "";
}
