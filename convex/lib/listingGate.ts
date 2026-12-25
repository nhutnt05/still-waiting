// Is this page a dog's adoption listing at all? Plain code, no LLM (AGENTS.md rule 3).
// A page with no dog words (a docs page, a news article, a parked domain) is refused before
// anything is written, so the app never invents a dog from unrelated text.
import { normalizeForMatch } from "./normalize";

const DOG_WORDS = new RegExp(
  String.raw`\b(dogs?|pupp(y|ies)|pups?|canine|pooch|doggy|doggie|leash|walks?|bark\w*|fetch|treats?|` +
    String.raw`kennel|shelter|rescue|adopt\w*|foster\w*|spay\w*|neuter\w*|vaccin\w*|house ?train\w*|` +
    String.raw`crate\w*|tail|paws?|breed|terrier|retriever|shepherd|hound|pit ?bull|labrador|lab|` +
    String.raw`chihuahua|poodle|husky|boxer|beagle|mix|heartworm|microchip\w*|good boy|good girl)\b`,
  "g",
);

export const MIN_DOG_WORDS = 2;

/** Distinct dog-related words found in the text. */
export function dogWords(text: string): string[] {
  return [...new Set(normalizeForMatch(text).match(DOG_WORDS) ?? [])];
}

/** True when the listing text (notes + breed + shelter tags) has at least two distinct dog words. */
export function looksLikeDogListing(notesText: string): boolean {
  return dogWords(notesText).length >= MIN_DOG_WORDS;
}
