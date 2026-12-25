// Card slugs (docs/01 §3): "brody-1397d-x7k2". Deterministic given its inputs, so a
// re-run of the same listing gets the same slug. The suffix comes from a hash of `seed`
// (e.g. the normalized URL), which keeps two dogs named "Max" apart.
import { normalizeForMatch } from "./normalize";

const ALPHABET = "abcdefghijkmnpqrstuvwxyz23456789"; // no l/o/0/1 look-alikes

/** "Stella 1" → "stella-1"; empty or non-latin names → "dog". Max 32 chars. */
export function slugifyName(name: string): string {
  const base = normalizeForMatch(name.normalize("NFKD").replace(/[\u0300-\u036f]/g, ""))
    .replace(/[^a-z0-9 ]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 32)
    .replace(/-+$/, "");
  return base.length > 0 ? base : "dog";
}

/** FNV-1a 32-bit → 4 chars from ALPHABET. */
export function shortHash(seed: string, length = 4): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  let out = "";
  for (let i = 0; i < length; i++) {
    out += ALPHABET[h % ALPHABET.length];
    h = Math.floor(h / ALPHABET.length) ^ Math.imul(h, 31);
    h >>>= 0;
  }
  return out;
}

/** Builds the card slug. `days` null (no known date) → no day segment. */
export function makeSlug(name: string, days: number | null, seed: string): string {
  const parts = [slugifyName(name)];
  if (days !== null && Number.isInteger(days) && days >= 0) parts.push(`${days}d`);
  parts.push(shortHash(seed));
  return parts.join("-");
}
