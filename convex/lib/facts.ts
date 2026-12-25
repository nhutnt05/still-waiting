// Raw listing text → typed Facts (docs/01 §3, docs/03 §2b). Pure and deterministic.
//
// Rule of thumb: a field is "yes" or "no" only when the shelter said so in plain words.
// Hedges ("likely", "may", "selective", "slow introductions") and anything we cannot read
// stay "unknown". Shelter attribute tags and extractor text are merged; if they disagree
// the field becomes "unknown" (never pick a side). The verifier uses these facts to reject
// sentences that contradict the shelter.
import type { Infer } from "convex/values";
import type { facts as factsValidator, rawFacts as rawFactsValidator } from "../schema";
import { normalizeText } from "./normalize";

export type Facts = Infer<typeof factsValidator>;
export type RawFacts = Infer<typeof rawFactsValidator>;
export type Tri = "yes" | "no" | "unknown";
export type Energy = Facts["energy"];
type TriField = "goodWithKids" | "goodWithCats" | "goodWithDogs" | "houseTrained";

// ---------------------------------------------------------------------------------------
// Shelter attribute tags (Shelterluv `attributes[]`), matched exactly after normalizeText.

type AttributeEffect =
  | { field: TriField; value: Exclude<Tri, "unknown"> }
  | { field: "energy"; value: Exclude<Energy, "unknown"> }
  | { field: "specialNeeds"; value: string };

const ATTRIBUTE_MAP: Record<string, AttributeEffect[]> = {
  "no cats": [{ field: "goodWithCats", value: "no" }],
  "not good with cats": [{ field: "goodWithCats", value: "no" }],
  "lived with cats": [{ field: "goodWithCats", value: "yes" }],
  "good with cats": [{ field: "goodWithCats", value: "yes" }],
  "no dogs": [{ field: "goodWithDogs", value: "no" }],
  "single dog home": [{ field: "goodWithDogs", value: "no" }],
  "only dog": [{ field: "goodWithDogs", value: "no" }],
  "good with dogs": [{ field: "goodWithDogs", value: "yes" }],
  "plays well with other dogs": [{ field: "goodWithDogs", value: "yes" }],
  "lived with dogs": [{ field: "goodWithDogs", value: "yes" }],
  "no kids": [{ field: "goodWithKids", value: "no" }],
  "no children": [{ field: "goodWithKids", value: "no" }],
  "adult-only home preferred": [{ field: "goodWithKids", value: "no" }],
  "adults only": [{ field: "goodWithKids", value: "no" }],
  "good with kids": [{ field: "goodWithKids", value: "yes" }],
  "good with children": [{ field: "goodWithKids", value: "yes" }],
  "lived with children": [{ field: "goodWithKids", value: "yes" }],
  "lived with kids": [{ field: "goodWithKids", value: "yes" }],
  housetrained: [{ field: "houseTrained", value: "yes" }],
  "house trained": [{ field: "houseTrained", value: "yes" }],
  housebroken: [{ field: "houseTrained", value: "yes" }],
  "house training may be needed": [{ field: "houseTrained", value: "no" }],
  "not housetrained": [{ field: "houseTrained", value: "no" }],
  "high energy": [{ field: "energy", value: "high" }],
  "active/playful": [{ field: "energy", value: "high" }],
  "very active": [{ field: "energy", value: "high" }],
  "low energy": [{ field: "energy", value: "low" }],
  "couch potato": [{ field: "energy", value: "low" }],
  "medium energy": [{ field: "energy", value: "medium" }],
  "hw+": [{ field: "specialNeeds", value: "heartworm positive" }],
  "heartworm positive": [{ field: "specialNeeds", value: "heartworm positive" }],
  deaf: [{ field: "specialNeeds", value: "deaf" }],
  blind: [{ field: "specialNeeds", value: "blind" }],
  "fiv+": [{ field: "specialNeeds", value: "FIV positive" }],
  "fenced yard needed": [{ field: "specialNeeds", value: "needs a fenced yard" }],
};

/** Effects of one attribute tag; unknown or promotional tags → []. */
export function attributeEffects(tag: string): AttributeEffect[] {
  return ATTRIBUTE_MAP[normalizeText(tag)] ?? [];
}

// ---------------------------------------------------------------------------------------
// Free-text tri-state parsing (extractor output such as "No", "Dog Selective", "Yes, with
// older children (10+)").

const HEDGE = /\b(likely|maybe|may|might|possibly|probably|unknown|untested|not sure|selective|slow|guided|introductions?|depends|case[- ]by[- ]case|tbd|n\/a|working on)\b/;
const NEG_START = /^(no|not|never|none)\b/;

const NEG_PHRASES: Record<TriField, RegExp> = {
  goodWithKids: /\b(no (kids|children)|not (good )?with (kids|children)|adults? only|adult-only)\b/,
  goodWithCats: /\b(no cats?|not (good )?with cats?|cat aggressive|chases cats)\b/,
  goodWithDogs: /\b(no (other )?dogs?|not (good )?with (other )?dogs?|single dog home|only dog|dog aggressive)\b/,
  houseTrained: /\b(not (yet )?(house ?trained|housebroken|potty trained)|house training (may be )?needed|needs house ?training)\b/,
};

const POS_PHRASES: Record<TriField, RegExp> = {
  goodWithKids: /\b(good with (kids|children)|lived with (kids|children)|loves (kids|children))\b/,
  goodWithCats: /\b(good with cats?|lived with cats?|loves cats?|cat friendly)\b/,
  goodWithDogs: /\b(good with (other )?dogs?|lived with (other )?dogs?|plays well with (other )?dogs?|dog friendly)\b/,
  houseTrained: /\b(fully )?(house ?trained|housebroken|potty trained)\b/,
};

/** Reads one free-text answer for a tri-state field. Empty / hedged / unclear → "unknown". */
export function parseTri(text: string | undefined, field: TriField): Tri {
  const s = normalizeText(text ?? "");
  if (s.length === 0) return "unknown";
  if (NEG_PHRASES[field].test(s)) return "no";
  if (NEG_START.test(s)) return "no";
  if (HEDGE.test(s)) return "unknown";
  if (/^(yes|y|true)\b/.test(s)) return "yes";
  if (POS_PHRASES[field].test(s)) return "yes";
  return "unknown";
}

/** Reads an energy description. "High energy needs; moderately active home" → "high". */
export function parseEnergy(text: string | undefined): Energy {
  const s = normalizeText(text ?? "");
  if (s.length === 0) return "unknown";
  if (/\b(high|very active|hyper|lots of energy|tons of energy)\b/.test(s)) return "high";
  if (/\b(low|mellow|couch|calm|laid[- ]back|lazy)\b/.test(s)) return "low";
  if (/\b(medium|moderate|average)\b/.test(s)) return "medium";
  return "unknown";
}

// ---------------------------------------------------------------------------------------
// Numbers and enums.

/**
 * Age in years, one decimal. Accepts Shelterluv "7Y/1M/0W", "5 years", "2 yrs 3 mos",
 * "8 months", "10 weeks". Unreadable → undefined.
 */
export function parseAgeYears(text: string | undefined): number | undefined {
  const s = normalizeText(text ?? "");
  if (s.length === 0) return undefined;
  const sl = /^(\d+)y\/(\d+)m(?:\/(\d+)w)?$/.exec(s.replace(/\s+/g, ""));
  let years = 0;
  let months = 0;
  let weeks = 0;
  if (sl) {
    years = Number(sl[1]);
    months = Number(sl[2]);
    weeks = Number(sl[3] ?? 0);
  } else {
    const y = /(\d+(?:\.\d+)?)\s*(?:years?|yrs?|y\b)/.exec(s);
    const m = /(\d+)\s*(?:months?|mos?|m\b)/.exec(s);
    const w = /(\d+)\s*(?:weeks?|wks?|w\b)/.exec(s);
    if (!y && !m && !w) return undefined;
    years = y ? Number(y[1]) : 0;
    months = m ? Number(m[1]) : 0;
    weeks = w ? Number(w[1]) : 0;
  }
  const total = years + months / 12 + weeks / 52;
  if (!Number.isFinite(total) || total <= 0 || total > 30) return undefined;
  return Math.round(total * 10) / 10;
}

/** Weight in pounds, one decimal. "62 lbs", "8.2 lb", "28 kg" (converted). */
export function parseWeightLbs(text: string | undefined): number | undefined {
  const s = normalizeText(text ?? "");
  const m = /(\d+(?:\.\d+)?)\s*(lbs?|pounds?|kgs?|kilograms?)?/.exec(s);
  if (!m) return undefined;
  let n = Number(m[1]);
  if (m[2] && m[2].startsWith("k")) n = n * 2.20462;
  if (!Number.isFinite(n) || n <= 0 || n > 250) return undefined;
  return Math.round(n * 10) / 10;
}

export function parseSex(text: string | undefined): Facts["sex"] {
  const s = normalizeText(text ?? "");
  if (/\b(female|f|girl|spayed)\b/.test(s)) return "female";
  if (/\b(male|m|boy|neutered)\b/.test(s)) return "male";
  return undefined;
}

// ---------------------------------------------------------------------------------------
// Dates → ISO "YYYY-MM-DD".

const MONTHS = [
  "jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec",
];

function toIso(y: number, m: number, d: number): string | undefined {
  if (y < 1990 || y > 2100) return undefined;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) {
    return undefined;
  }
  return dt.toISOString().slice(0, 10);
}

/** Unix seconds (Shelterluv `intake_date`) → ISO date in UTC. */
export function isoFromUnixSeconds(seconds: number): string | undefined {
  if (!Number.isFinite(seconds) || seconds <= 0) return undefined;
  const dt = new Date(seconds * 1000);
  return toIso(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

/**
 * Parses "2023-02-27", "2023-02-27T10:00:00Z", "02/27/2023" (US order), "February 27, 2023",
 * "27 Feb 2023", or a 10-digit unix timestamp. Ambiguous or invalid → undefined.
 */
export function parseDate(text: string | undefined): string | undefined {
  const s = normalizeText(text ?? "");
  if (s.length === 0) return undefined;
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:t.*)?$/.exec(s);
  if (m) return toIso(Number(m[1]), Number(m[2]), Number(m[3]));
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);
  if (m) return toIso(Number(m[3]), Number(m[1]), Number(m[2]));
  m = /^(\d{10})$/.exec(s);
  if (m) return isoFromUnixSeconds(Number(m[1]));
  m = /^([a-z]{3})[a-z]*\.? (\d{1,2})(?:st|nd|rd|th)?,? (\d{4})$/.exec(s);
  if (m && MONTHS.includes(m[1])) return toIso(Number(m[3]), MONTHS.indexOf(m[1]) + 1, Number(m[2]));
  m = /^(\d{1,2})(?:st|nd|rd|th)? ([a-z]{3})[a-z]*\.?,? (\d{4})$/.exec(s);
  if (m && MONTHS.includes(m[2])) return toIso(Number(m[3]), MONTHS.indexOf(m[2]) + 1, Number(m[1]));
  return undefined;
}

// ---------------------------------------------------------------------------------------
// Merge.

function mergeTri(a: Tri, b: Tri): Tri {
  if (a === "unknown") return b;
  if (b === "unknown" || a === b) return a;
  return "unknown"; // the sources disagree: say nothing
}

function mergeEnergy(a: Energy, b: Energy): Energy {
  if (a === "unknown") return b;
  if (b === "unknown" || a === b) return a;
  return "unknown";
}

function cleanText(text: string | undefined): string | undefined {
  const t = (text ?? "").replace(/\s+/g, " ").trim();
  return t.length > 0 ? t : undefined;
}

export type BuiltFacts = { facts: Facts; availableSince: string | undefined };

/**
 * Builds the dog's facts from the extractor output and the shelter's attribute tags.
 * `intakeUnixSeconds` (Shelterluv API) wins over any date text on the page.
 */
export function buildFacts(input: {
  rawFacts: RawFacts;
  attributes: string[];
  intakeUnixSeconds?: number;
}): BuiltFacts {
  const { rawFacts: r, attributes } = input;

  // 1. Extractor text.
  const tri: Record<TriField, Tri> = {
    goodWithKids: parseTri(r.goodWithKids, "goodWithKids"),
    goodWithCats: parseTri(r.goodWithCats, "goodWithCats"),
    goodWithDogs: parseTri(r.goodWithDogs, "goodWithDogs"),
    houseTrained: parseTri(r.houseTrained, "houseTrained"),
  };
  let energy = parseEnergy(r.energy);

  // 2. Shelter tags, plus comma-separated parts of the extractor's specialNeeds text
  //    (extractors often put placement tags like "Single Dog Home" there).
  const needs: string[] = [];
  const tagSources = [...attributes];
  const leftoverNeeds: string[] = [];
  for (const part of (r.specialNeeds ?? "").split(/[,;]/)) {
    const p = cleanText(part);
    if (!p) continue;
    if (attributeEffects(p).length > 0) tagSources.push(p);
    else leftoverNeeds.push(p);
  }
  const tagTri: Partial<Record<TriField, Tri>> = {};
  let tagEnergy: Energy = "unknown";
  for (const tag of tagSources) {
    for (const e of attributeEffects(tag)) {
      if (e.field === "specialNeeds") needs.push(e.value);
      else if (e.field === "energy") tagEnergy = mergeEnergy(tagEnergy, e.value);
      else tagTri[e.field] = mergeTri(tagTri[e.field] ?? "unknown", e.value);
    }
  }
  for (const f of Object.keys(tri) as TriField[]) {
    tri[f] = mergeTri(tri[f], tagTri[f] ?? "unknown");
  }
  energy = mergeEnergy(energy, tagEnergy);

  const specialNeeds = [...new Set([...leftoverNeeds, ...needs])];

  const availableSince =
    (input.intakeUnixSeconds !== undefined
      ? isoFromUnixSeconds(input.intakeUnixSeconds)
      : undefined) ??
    parseDate(r.availableSinceText) ??
    parseDate(r.intakeDateText);

  return {
    facts: {
      ageYears: parseAgeYears(r.ageText),
      sex: parseSex(r.sex),
      weightLbs: parseWeightLbs(r.weightText),
      breed: cleanText(r.breed),
      ...tri,
      energy,
      specialNeeds: specialNeeds.length > 0 ? specialNeeds.join("; ") : undefined,
    },
    availableSince,
  };
}
