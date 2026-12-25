import { ConvexError } from "convex/values";

/** User-facing text from a failed mutation. Server ConvexErrors carry safe text; anything else is generic. */
export function errorText(e: unknown): string {
  if (e instanceof ConvexError) {
    const data = e.data as unknown;
    if (typeof data === "string") return data;
    if (data && typeof data === "object" && "kind" in data && (data as { kind: string }).kind === "RateLimited") {
      return "Lots of dogs are being introduced right now. Please try again in a few minutes.";
    }
  }
  return "Something went wrong on our side. Please try again.";
}
