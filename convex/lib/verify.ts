// The verifier (docs/03_PARTNERS_SPEC.md §4): decides, with plain code and no LLM, which
// first-person sentences may ship. Pure and synchronous, no I/O.
//
// Rules, in order; the first failure removes the sentence:
//   1. evidence_missing    — the evidence quote is empty or under 12 characters
//   2. evidence_not_found  — the quote is not in the staff notes (after normalization)
//   3. contradicts_<fact>  — a risky topic (kids, cats, dogs, house training, energy,
//                            health, age, weight) that the facts or notes contradict, or that
//                            the facts leave unknown and the quote does not cover
//   4. overclaim           — absolute words ("always", "perfect", "everyone") the quote lacks
//   5. third_party_claim   — promises about the adopter's life ("you'll never be lonely")
//   6. length              — more than 32 words
// Fewer than 2 survivors → a facts-only fallback intro from a code template.
import type { Facts } from "./facts";
import { containsNormalized, normalizeForMatch } from "./normalize";

export type DraftSentence = { text: string; evidence: string };

export type Verdict = { kept: boolean; rule?: string; reason?: string };

export type VerifiedSentence = DraftSentence & Verdict;

export type VerifyContext = { notesText: string; facts: Facts };

export const MIN_EVIDENCE_CHARS = 12;
export const MAX_WORDS = 32;
export const MIN_KEPT = 2;

// ---------------------------------------------------------------------------------------
// Topic families. All patterns run on normalizeForMatch() text: lowercase, no punctuation,
// so "house-trained" is "house trained" and "isn't" is "isn t".

type TriTopic = "goodWithKids" | "goodWithCats" | "goodWithDogs" | "houseTrained";

type TopicSpec = {
  label: string; // for reasons: "kids", "cats", …
  mention: RegExp; // the sentence talks about it
  cover: RegExp; // the evidence talks about it
  strongNo: RegExp; // a notes clause that rules it out
};

const ONLY_PET = String.raw`(?:only|one and only) (?:pet|dog|pup|animal|furry friend)`;

const TOPICS: Record<TriTopic, TopicSpec> = {
  goodWithKids: {
    label: "kids",
    mention: /\b(kids?|child|children|toddlers?|little ones|babies|youngsters|teens?)\b/,
    cover: /\b(kids?|child|children|toddlers?|little ones|babies|youngsters|teens?|adult only|adults only|family|families)\b/,
    strongNo: /\b(no (small |young )?(kids|children)|not (good |great |ok |okay )?(with|around) (small |young )?(kids|children)|adults? only|adult only home|no homes? with (kids|children))\b/,
  },
  goodWithCats: {
    label: "cats",
    mention: new RegExp(String.raw`\b(cats?|kitt(?:y|ies|ens?)|felines?|${ONLY_PET})\b`),
    cover: new RegExp(String.raw`\b(cats?|kitt(?:y|ies|ens?)|felines?|${ONLY_PET})\b`),
    strongNo: new RegExp(
      String.raw`\b(no cats?|not (?:good |great |ok |okay )?(?:with|around) cats?|cat aggressive|chases? cats|(?:must|needs? to|should) be (?:the|your|an) ${ONLY_PET}|${ONLY_PET} (?:home|household))\b`,
    ),
  },
  goodWithDogs: {
    label: "other dogs",
    mention: new RegExp(
      String.raw`\b(other dogs?|another dog|dogs|doggy|doggie|canine (?:pals|friends|siblings|buddies)|playmates?|pup(?:py)? pals|fellow pups|furry (?:friends|siblings)|dog (?:friends|pals|buddies|siblings|park)|dog friendly|${ONLY_PET})\b`,
    ),
    cover: new RegExp(
      String.raw`\b(other dogs?|another dog|dogs|doggy|doggie|canines?|playmates?|pups|dog friendly|dog selective|dog park|${ONLY_PET}|single dog)\b`,
    ),
    strongNo: new RegExp(
      String.raw`\b(no (?:other )?dogs|not (?:good |great |ok |okay )?(?:with|around) (?:other )?dogs|single dog home|dog aggressive|dog reactive|(?:must|needs? to|should) be (?:the|your|an) ${ONLY_PET}|${ONLY_PET} (?:home|household))\b`,
    ),
  },
  houseTrained: {
    label: "house training",
    mention: /\b(house ?(trained|training|broken)|potty|crate|accidents?|housetrained|housebroken|pee|bathroom)\b/,
    cover: /\b(house ?(trained|training|broken)|potty|crate|accidents?|housetrained|housebroken|pee|bathroom)\b/,
    strongNo: /\b(not (yet )?(fully )?(house ?trained|housetrained|housebroken|potty trained)|still (learning|working on) (house ?training|housetraining|potty)|house ?training (may be |is )?needed|needs house ?training|has accidents)\b/,
  },
};

// A clause about a topic is negative when it carries one of these cues.
const NEG_CUE = new RegExp(
  String.raw`\b(no|not|never|nor|without|cannot|hates?|dislikes?|\w+n t|isnt|doesnt|dont|wont|cant|avoid|nervous|scared|afraid|fearful|reactive|selective|aggressive|chases?|intolerant|still learning|working on|accidents?|adults? only|adult only|single dog|${ONLY_PET}|rather be|prefer(?:s)? to be)\b`,
);

const ENERGY_HIGH = /\b(energetic|energy to burn|zoomies|very active|super active|high energy|hyper|bundle of energy|bouncy|tireless|lots of energy|tons of energy|active)\b/;
const ENERGY_LOW = /\b(calm|couch potato|low key|low energy|mellow|laid back|lazy|chill|relaxed|easygoing|easy going|couch)\b/;

const HEALTHY_CLAIM = /\b(healthy|no (health|medical) (issues|problems|concerns|needs)|clean bill of health|perfect health|in great health|no special needs)\b/;
const MEDICAL = /\b(medical|medication|meds|vet care|surgery|heartworm|hw|murmur|heart condition|allerg(y|ies|ic)|diabet\w*|seizures?|epilep\w*|deaf|blind|arthritis|tumou?r|cancer|condition|special needs|hip dysplasia|kidney|thyroid|insulin|chronic|infection|missing (a )?leg|tripod|amputee)\b/;

const ABSOLUTES = /\b(always|never|everyone|everybody|everything|anyone|anybody|perfect(?:ly)?|100|completely|totally|guaranteed?|ideal|flawless|all (?:kids|children|dogs|cats|people|animals)|best (?:dog|boy|girl|pup) ever)\b/g;

const THIRD_PARTY = [
  /\byou ll\b|\byou will\b|\byou won t\b/,
  /\bmakes? you\b/,
  /\b(fix|heal|complete|change|transform|save) your\b/,
  /\byour (life|home|family|heart|world|days|mornings|evenings)\b.{0,40}\b(better|complete|whole|happier|brighter|fuller|perfect)\b/,
  /\bnever be (lonely|alone|bored|sad)\b/,
  /\byou need (me|a dog like me)\b/,
];

const NUMBER_WORDS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, a: 1, an: 1,
};
const NUM = String.raw`(\d+(?:\.\d+)?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen)`;
const AGE_RE = new RegExp(String.raw`\b${NUM} ?(years?|yrs?|months?|mos?) ?(old|young)\b`);
const WEIGHT_RE = new RegExp(String.raw`\b${NUM} ?(pounds?|lbs?)\b`);

// ---------------------------------------------------------------------------------------
// Helpers.

function toNumber(token: string): number {
  return NUMBER_WORDS[token] ?? Number(token);
}

function wordCount(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

/** Splits normalized text into clauses so a cue only applies to its own clause. */
function clauses(normalized: string): string[] {
  return normalized.split(/\b(?:but|however|although|though|yet|while|except)\b/);
}

// Idioms whose negation words are not negations ("can't wait", "no accidents").
const IDIOMS: Array<[RegExp, string]> = [
  [/\b(can t|cannot|can not) wait\b/g, "eager"],
  [/\bcouldn t be happier\b/g, "happy"],
  [/\bno (more )?accidents\b|\bnever had an accident\b/g, "housetrained"],
  [/\bno problem\b/g, "fine"],
  [/\bnever (gets? )?tired of\b/g, "loves"],
];

function rewriteIdioms(normalized: string): string {
  return IDIOMS.reduce((s, [re, rep]) => s.replace(re, rep), normalized);
}

function clauseNegative(text: string, topic: RegExp): boolean {
  return clauses(rewriteIdioms(text)).some((c) => topic.test(c) && NEG_CUE.test(c));
}

// Words that carry no claim: pronouns, auxiliaries, fillers. A sentence must share at least
// one other word with its evidence, so a real quote can't be stapled to an invented line.
const STOPWORDS = new Set(
  (
    "the and but for with that this these those you your yours our ours his her hers him she " +
    "they them their its it's not can could would should will just very really also too have " +
    "has had are was were been being what when where who why how all any some more most much " +
    "here there then than from into onto out off over about like get got make made one ever " +
    "never always still even only well yes now i'm i've i'll i'd let's dog dogs"
  ).split(" "),
);

function contentWords(text: string): string[] {
  return normalizeForMatch(text)
    .split(" ")
    .filter((w) => w.length >= 3 && !STOPWORDS.has(w));
}

/** True when sentence and evidence share a content word (same first 4 letters, or one is a prefix of the other). */
export function sharesContentWord(sentence: string, evidence: string): boolean {
  const ev = contentWords(evidence);
  const stems = new Set(ev.map((w) => w.slice(0, 4)));
  return contentWords(sentence).some(
    (w) => stems.has(w.slice(0, 4)) || ev.some((e) => w.startsWith(e) || e.startsWith(w)),
  );
}

/** Original-text sentences of the notes, for quoting in reasons. */
function noteSentences(notesText: string): string[] {
  return notesText
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

function quote(snippet: string): string {
  const s = snippet.replace(/\s+/g, " ").trim();
  return s.length > 110 ? `${s.slice(0, 107).trimEnd()}…` : s;
}

/** First notes sentence (original text) whose normalized form matches `re`. */
function findNoteSentence(notesText: string, re: RegExp): string | undefined {
  return noteSentences(notesText).find((s) => re.test(normalizeForMatch(s)));
}

/**
 * The evidence plus the few words that precede it in the notes. Catches a quote cut to
 * hide a negation: notes "NOT good with cats", evidence "good with cats".
 */
export function expandEvidence(notesText: string, evidence: string, wordsBefore = 4): string {
  const notes = normalizeForMatch(notesText);
  const ev = normalizeForMatch(evidence);
  const at = notes.indexOf(ev);
  if (at < 0) return ev;
  const before = notes.slice(0, at).trim().split(" ").slice(-wordsBefore).join(" ");
  return `${before} ${ev}`.trim();
}

type Fail = { rule: string; reason: string };

// ---------------------------------------------------------------------------------------
// Rule 3: contradictions.

function checkTriTopic(
  field: TriTopic,
  sentence: string,
  evidenceWide: string,
  ctx: VerifyContext,
): Fail | undefined {
  const spec = TOPICS[field];
  if (!spec.mention.test(sentence)) return undefined;
  const rule = `contradicts_${field}`;
  const fact = ctx.facts[field];
  const sentenceNegative = clauseNegative(sentence, spec.mention);

  if (!sentenceNegative) {
    // The notes rule it out somewhere: quote that sentence.
    const strong = findNoteSentence(ctx.notesText, spec.strongNo);
    if (strong) return { rule, reason: `Removed — shelter notes say "${quote(strong)}"` };
    if (fact === "no") {
      return { rule, reason: `Removed — the shelter's record says no to ${spec.label}.` };
    }
    // The quote itself is negative once its leading words are restored.
    if (clauseNegative(evidenceWide, spec.cover)) {
      return { rule, reason: `Removed — in the notes this reads "…${quote(evidenceWide)}…"` };
    }
  } else if (fact === "yes") {
    return { rule, reason: `Removed — the shelter's record says yes to ${spec.label}.` };
  }

  // Interpretation: the quote must cover the topic even when the record agrees, so a
  // record "yes" for older kids can't carry "I adore toddlers" on an unrelated quote.
  // Whatever counts as mentioning the topic in a sentence also counts as covering it in a quote.
  if (!spec.cover.test(evidenceWide) && !spec.mention.test(evidenceWide)) {
    return {
      rule,
      reason:
        fact === "unknown"
          ? `Removed — the shelter notes don't say anything about ${spec.label}.`
          : `Removed — the quoted notes don't mention ${spec.label}.`,
    };
  }
  return undefined;
}

function energyFamily(text: string): "high" | "low" | undefined {
  for (const c of clauses(text)) {
    const negated = NEG_CUE.test(c);
    if (ENERGY_HIGH.test(c)) return negated ? "low" : "high";
    if (ENERGY_LOW.test(c)) return negated ? "high" : "low";
  }
  return undefined;
}

function checkEnergy(sentence: string, evidenceWide: string, ctx: VerifyContext): Fail | undefined {
  const said = energyFamily(sentence);
  if (!said) return undefined;
  const rule = "contradicts_energy";
  const fact = ctx.facts.energy;
  if ((fact === "high" && said === "low") || (fact === "low" && said === "high")) {
    const opposite = findNoteSentence(ctx.notesText, fact === "high" ? ENERGY_HIGH : ENERGY_LOW);
    return {
      rule,
      reason: opposite
        ? `Removed — shelter notes say "${quote(opposite)}"`
        : `Removed — the shelter's record says ${fact} energy.`,
    };
  }
  const quoted = energyFamily(evidenceWide);
  if (quoted && quoted !== said) {
    return { rule, reason: `Removed — the quoted notes describe ${quoted} energy, not ${said}.` };
  }
  if (quoted !== said) {
    return { rule, reason: "Removed — the quoted notes don't describe this energy level." };
  }
  return undefined;
}

function checkHealth(sentence: string, evidenceWide: string, ctx: VerifyContext): Fail | undefined {
  const rule = "contradicts_specialNeeds";
  if (HEALTHY_CLAIM.test(sentence)) {
    const medical = findNoteSentence(ctx.notesText, MEDICAL);
    if (medical) return { rule, reason: `Removed — shelter notes say "${quote(medical)}"` };
    if (ctx.facts.specialNeeds) {
      return { rule, reason: `Removed — the shelter's record lists: ${quote(ctx.facts.specialNeeds)}.` };
    }
    if (!HEALTHY_CLAIM.test(evidenceWide)) {
      return { rule, reason: "Removed — the shelter notes don't vouch for this dog's health." };
    }
    return undefined;
  }
  if (MEDICAL.test(sentence) && !MEDICAL.test(evidenceWide)) {
    return { rule, reason: "Removed — the quoted notes don't mention this health detail." };
  }
  return undefined;
}

function checkNumbers(sentence: string, ctx: VerifyContext): Fail | undefined {
  const age = AGE_RE.exec(sentence);
  if (age) {
    const n = toNumber(age[1]);
    const isMonths = age[2].startsWith("m");
    const known = ctx.facts.ageYears;
    const ok =
      known !== undefined &&
      (isMonths
        ? Math.abs(n - known * 12) <= 1.5
        : n === Math.floor(known) || n === Math.round(known));
    if (!ok) {
      return {
        rule: "contradicts_age",
        reason:
          known === undefined
            ? "Removed — the shelter's record has no age to check this against."
            : `Removed — the shelter's record says about ${Math.floor(known) || known} years old, not ${n} ${isMonths ? "months" : "years"}.`,
      };
    }
  }
  const weight = WEIGHT_RE.exec(sentence);
  if (weight) {
    const n = toNumber(weight[1]);
    const known = ctx.facts.weightLbs;
    if (known === undefined || Math.abs(n - known) > 1) {
      return {
        rule: "contradicts_weight",
        reason:
          known === undefined
            ? "Removed — the shelter's record has no weight to check this against."
            : `Removed — the shelter's record says ${known} lbs, not ${n}.`,
      };
    }
  }
  return undefined;
}

// ---------------------------------------------------------------------------------------
// Public API.

/** Applies rules 1–6 to one sentence. */
export function verifySentence(draft: DraftSentence, ctx: VerifyContext): Verdict {
  const fail = firstFailure(draft, ctx);
  return fail ? { kept: false, ...fail } : { kept: true };
}

function firstFailure(draft: DraftSentence, ctx: VerifyContext): Fail | undefined {
  const evidence = (draft.evidence ?? "").trim();
  // 1
  if (evidence.length < MIN_EVIDENCE_CHARS) {
    return { rule: "evidence_missing", reason: "Removed — no quote from the shelter notes backs this up." };
  }
  // 2
  if (!containsNormalized(ctx.notesText, evidence)) {
    return { rule: "evidence_not_found", reason: "Removed — the quoted words aren't in the shelter notes." };
  }
  // 3
  const sentence = normalizeForMatch(draft.text);
  const evidenceWide = expandEvidence(ctx.notesText, evidence);
  for (const field of Object.keys(TOPICS) as TriTopic[]) {
    const f = checkTriTopic(field, sentence, evidenceWide, ctx);
    if (f) return f;
  }
  const f3 =
    checkEnergy(sentence, evidenceWide, ctx) ??
    checkHealth(sentence, evidenceWide, ctx) ??
    checkNumbers(sentence, ctx);
  if (f3) return f3;
  // 3b
  if (!sharesContentWord(draft.text, evidence)) {
    return { rule: "evidence_unrelated", reason: "Removed — the quoted notes don't talk about this." };
  }
  // 4
  const evNorm = normalizeForMatch(evidence);
  for (const m of sentence.matchAll(ABSOLUTES)) {
    if (!new RegExp(String.raw`\b${m[0]}\b`).test(evNorm)) {
      return { rule: "overclaim", reason: `Removed — "${m[0]}" goes further than the shelter notes do.` };
    }
  }
  // 5
  if (THIRD_PARTY.some((re) => re.test(sentence))) {
    return {
      rule: "third_party_claim",
      reason: "Removed — promises about your life aren't something the shelter can vouch for.",
    };
  }
  // 6
  if (wordCount(draft.text) > MAX_WORDS) {
    return { rule: "length", reason: `Removed — longer than ${MAX_WORDS} words.` };
  }
  return undefined;
}

/** Facts-only intro from a code template (no LLM). Unknown parts are left out, never guessed. */
export function fallbackIntro(input: { name: string; facts: Facts; days: number | null }): string[] {
  const { name, facts, days } = input;
  const out = [`Hi, I'm ${name}.`];
  const age =
    facts.ageYears === undefined
      ? undefined
      : facts.ageYears >= 1
        ? `${Math.floor(facts.ageYears)}-year-old`
        : `${Math.max(1, Math.round(facts.ageYears * 12))}-month-old`;
  const breed = facts.breed?.trim();
  if (age && breed) out.push(`I'm a ${age} ${breed}.`);
  else if (age) out.push(`I'm ${age}.`);
  else if (breed) out.push(`I'm a ${breed}.`);
  if (days !== null && days >= 0) out.push(`I've been waiting ${days} ${days === 1 ? "day" : "days"}.`);
  return out;
}

export type IntroResult = {
  sentences: VerifiedSentence[]; // every draft with its verdict (removed ones are shown struck through)
  stats: { total: number; kept: number; removed: number };
  fallback: boolean;
  published: string[]; // what the card shows: kept sentences, or the fallback template
};

/** Verifies a whole draft intro and decides what gets published. */
export function verifyIntro(input: {
  sentences: DraftSentence[];
  notesText: string;
  facts: Facts;
  name: string;
  days: number | null;
}): IntroResult {
  const ctx: VerifyContext = { notesText: input.notesText, facts: input.facts };
  const sentences = input.sentences.map((s) => ({ ...s, ...verifySentence(s, ctx) }));
  const kept = sentences.filter((s) => s.kept);
  const fallback = kept.length < MIN_KEPT;
  return {
    sentences,
    stats: { total: sentences.length, kept: kept.length, removed: sentences.length - kept.length },
    fallback,
    published: fallback
      ? fallbackIntro({ name: input.name, facts: input.facts, days: input.days })
      : kept.map((s) => s.text),
  };
}
