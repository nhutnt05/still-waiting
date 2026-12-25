// P1 helper: find candidate long-stay dog listing pages with Firecrawl search.
// Run: npx tsx --env-file=.env scripts/find-listings.ts
// Firecrawl Node SDK (https://docs.firecrawl.dev/sdks/node.md): "Reads FIRECRAWL_API_KEY from the environment".
import { Firecrawl } from "firecrawl";

const QUERIES = [
  "adoptable dog \"longest resident\" shelter meet",
  "adopt dog \"long-term resident\" \"good with\" shelter adoptable",
  "petfinder dog \"has been with us since\" adopt",
  "adoptapet dog \"waiting for\" days \"long stay\"",
  "shelterluv adoptable dog \"days at shelter\"",
  "humane society adoptable dog \"been at the shelter\" since 2025",
];

const LOOKS_LIKE_ANIMAL = /(petfinder\.com\/dog\/|adoptapet\.com\/pet\/|shelterluv\.com\/(embed\/)?animal|\/adopt\/|\/animal\/|\/pet\/|\/dogs?\/[a-z0-9-]+)/i;

async function main() {
  const fc = new Firecrawl({ apiKey: process.env.FIRECRAWL_API_KEY });
  const seen = new Set<string>();
  for (const q of QUERIES) {
    try {
      const res: any = await fc.search(q, { limit: 10 } as any);
      const items: any[] = res?.web ?? res?.data ?? [];
      for (const it of items) {
        const url: string = it.url;
        if (!url || seen.has(url)) continue;
        seen.add(url);
        const mark = LOOKS_LIKE_ANIMAL.test(url) ? "*" : " ";
        console.log(`${mark} ${url}  —  ${(it.title ?? "").slice(0, 80)}`);
      }
    } catch (e) {
      console.log(`search failed for "${q}": ${(e as Error).message.slice(0, 120)}`);
    }
  }
}

main();
