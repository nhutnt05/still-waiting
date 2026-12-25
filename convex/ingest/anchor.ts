"use node";
// Anchor Browser fallback (docs/03 §3): Web Unlocker returns rendered HTML, solves bot walls,
// needs no session to clean up, and bills only successful fetches.
// Docs (https://docs.anchorbrowser.io/advanced/web-unlocker.md):
//   "client.setConfig({ auth: () => process.env.ANCHORBROWSER_API_KEY });
//    const html = await Tools.fetchWebpage({ body: { url } })"
import { client, Tools } from "anchorbrowser";

/** Rendered HTML → readable text with paragraph breaks. Pure. */
export function htmlToText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<\/(p|div|li|h\d|section|article)>|<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#39;|&#039;|&rsquo;|&lsquo;/g, "'")
    .replace(/&quot;|&ldquo;|&rdquo;/g, '"')
    .replace(/[ \t]+/g, " ")
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .join("\n");
}

export async function fetchWithAnchor(url: string, apiKey: string): Promise<{ html: string; text: string }> {
  client.setConfig({ auth: () => apiKey });
  // Typed as RequestResult<..., "data">: resolves to the HTML string (200 response).
  const res: unknown = await Tools.fetchWebpage({ body: { url } });
  const html = typeof res === "string" ? res : typeof (res as { data?: unknown })?.data === "string" ? (res as { data: string }).data : "";
  if (html.length === 0) throw new Error("anchor: empty page");
  return { html, text: htmlToText(html) };
}
