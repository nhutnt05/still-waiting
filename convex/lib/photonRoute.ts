// What an inbound iMessage asks for, and the card text we send back (docs/03 §6). Pure code.
//
// Photon content (@photon-ai/api 2026-07-01 types): text is `{ type: "text", text }`, a tapback
// or emoji reaction is `{ type: "reaction", reaction }` ("The emoji, or the platform's name for a
// native reaction"). Anything else gets the help line.

export type Command =
  | { kind: "url"; url: string }
  | { kind: "react"; reaction: "heart" | "foster" }
  | { kind: "dogOfTheDay"; on: boolean }
  | { kind: "help" }
  | { kind: "ignore" };

type Content = { type?: unknown; text?: unknown; reaction?: unknown };

const URL_RE = /https?:\/\/[^\s<>"'“”]+/i;
const HEART_RE = /^(?:❤️|❤|♥️|♥|💗|💖|💕|😍|<3|heart|love(?: (?:him|her|them|it))?)[\s!.]*$/i;
const FOSTER_RE = /^(?:🏠|🏡|foster|i could foster|i'?d foster|i can foster)[\s!.]*$/i;
const DOTD_RE = /^dog of the day\s+(on|off)[\s!.]*$/i;
const HEART_REACTIONS = new Set(["❤", "❤️", "♥️", "love", "heart"]);

/** The first http(s) link in a message, without trailing punctuation. */
export function firstUrl(text: string): string | null {
  const m = URL_RE.exec(text);
  return m ? m[0].replace(/[.,;:!?)\]]+$/, "") : null;
}

export function routeContent(content: Content | null | undefined): Command {
  if (!content || typeof content !== "object") return { kind: "help" };
  if (content.type === "reaction") {
    const r = typeof content.reaction === "string" ? content.reaction.trim().toLowerCase() : "";
    return HEART_REACTIONS.has(r) ? { kind: "react", reaction: "heart" } : { kind: "ignore" };
  }
  if (content.type !== "text" || typeof content.text !== "string") return { kind: "help" };
  const text = content.text.trim();
  const url = firstUrl(text);
  if (url) return { kind: "url", url };
  if (HEART_RE.test(text)) return { kind: "react", reaction: "heart" };
  if (FOSTER_RE.test(text)) return { kind: "react", reaction: "foster" };
  const d = DOTD_RE.exec(text);
  if (d) return { kind: "dogOfTheDay", on: d[1].toLowerCase() === "on" };
  return { kind: "help" };
}

export const HELP_TEXT =
  "🐾 Send me a shelter dog's adoption link and I'll introduce them, every word checked against " +
  'the shelter\'s own notes. Reply ❤️ or "foster" to cheer for the last dog I sent.';

export const ON_IT_TEXT = "On it — visiting the shelter page 🐾 I'll send the card here in about a minute.";

/** Card message: at most 3 lines plus the link (docs/03 §6 "Outbound card text"). */
export function cardText(input: {
  name: string;
  days: number | null;
  firstLine: string | null;
  sex?: "male" | "female";
  url: string;
}): string {
  const { name, days, firstLine, sex, url } = input;
  const head =
    days !== null && days >= 0
      ? `🐾 ${name} has been waiting ${days.toLocaleString("en-US")} ${days === 1 ? "day" : "days"}.`
      : `🐾 ${name} has been waiting a long time (per the shelter).`;
  const pronoun = sex === "male" ? "him" : sex === "female" ? "her" : "them";
  const lines = [head];
  if (firstLine) lines.push(`“${firstLine}”`);
  lines.push(`Meet ${pronoun} (every word checked against the shelter's notes): ${url}`);
  return lines.join("\n");
}
