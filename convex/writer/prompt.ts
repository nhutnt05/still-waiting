// Writer prompt (docs/03 §5). The LLM writes sentences + verbatim evidence only; the code in
// convex/lib/verify.ts decides what ships. Pure strings, no I/O.
import type { Facts } from "../lib/facts";

export const WRITER_SYSTEM = `You write a short introduction for a shelter dog, in the dog's own voice.

Rules:
- First person, warm and a little funny. Never sad or guilt-tripping.
- 4 to 6 sentences. Each sentence 8 to 28 words.
- Every sentence must be supported by a quote copied EXACTLY, word for word, from STAFF NOTES into "evidence". At least 12 characters. Do not paraphrase the evidence.
- Do not mention kids, cats, other dogs, house training, health, energy, age or weight unless the quoted notes say it.
- No promises about the reader's life ("you'll never be lonely"). No "perfect", "always", "never", "everyone" unless those words are in your quote.
- Do not mention how many days you have waited; the card shows that.

Reply with only one JSON object, no markdown, no commentary:
{"sentences":[{"text":"...","evidence":"..."}]}`;

export function writerUserMessage(input: {
  name: string;
  facts: Facts;
  notesText: string;
  days: number | null;
}): string {
  return [
    `NAME: ${input.name}`,
    `FACTS (JSON): ${JSON.stringify(input.facts)}`,
    `DAYS WAITING: ${input.days ?? "unknown"}`,
    "STAFF NOTES (verbatim):",
    input.notesText,
  ].join("\n");
}

export const RETRY_NUDGE =
  'Your last reply was not valid JSON in the required shape. Reply again with only {"sentences":[{"text":"...","evidence":"..."}]}.';

/** Fallback extraction (Anchor path): page text → the same fields Firecrawl's JSON format returns. */
export const EXTRACT_SYSTEM = `You read the text of a shelter adoption page and extract facts about ONE dog.
Copy values as written on the page. Use "" when the page does not say. Never guess.
"staffNotes" is the full free-text description written by the shelter, copied verbatim.
Reply with only one JSON object, no markdown:
{"name":"","shelterName":"","photoUrl":"","ageText":"","sex":"","weightText":"","breed":"","goodWithKids":"","goodWithCats":"","goodWithDogs":"","houseTrained":"","energy":"","specialNeeds":"","availableSinceText":"","intakeDateText":"","staffNotes":"","adoptionStatusText":""}`;
