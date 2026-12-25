// Anonymous actor keys (docs/02 §7, AGENTS.md rule 7): never store or rate-limit on raw ids.
// sha256(id | ACTOR_HASH_SECRET) via Web Crypto, available in the Convex runtime.

export async function hashActor(id: string, secret: string | undefined): Promise<string> {
  const data = new TextEncoder().encode(`${id}|${secret ?? "still-waiting-dev"}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0"))
    .join("")
    .slice(0, 32);
}
