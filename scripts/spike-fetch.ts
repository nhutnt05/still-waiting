// P1 data gate: can we read real adoption pages?
// Run: npx tsx --env-file=.env scripts/spike-fetch.ts <url> [url...]
//      npx tsx --env-file=.env scripts/spike-fetch.ts --save <url> ...   (also writes tests/fixtures/listings/<slug>.json)
//
// Firecrawl docs (https://docs.firecrawl.dev/features/llm-extract.md):
//   "In v2, the schema is embedded directly inside the format object as formats: [{type: "json", schema: {...}}]."
// Anchor Web Unlocker (https://docs.anchorbrowser.io/advanced/web-unlocker.md):
//   "client.setConfig({ auth: () => process.env.ANCHORBROWSER_API_KEY }); const html = await Tools.fetchWebpage({ body: { url } })"
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { Firecrawl } from "firecrawl";
import { client as anchorClient, Tools } from "anchorbrowser";

const SCHEMA = {
  type: "object",
  properties: {
    name: { type: "string" },
    shelterName: { type: "string" },
    photoUrl: { type: "string", description: "absolute URL of the main photo of this animal" },
    ageText: { type: "string" },
    sex: { type: "string" },
    weightText: { type: "string" },
    breed: { type: "string" },
    goodWithKids: { type: "string" },
    goodWithCats: { type: "string" },
    goodWithDogs: { type: "string" },
    houseTrained: { type: "string" },
    energy: { type: "string" },
    specialNeeds: { type: "string" },
    availableSinceText: { type: "string", description: "date the animal became available / listed, as written" },
    intakeDateText: { type: "string", description: "intake / arrival date, or 'days at shelter' text, as written" },
    staffNotes: { type: "string", description: "the full free-text description written by the shelter, copied verbatim" },
    adoptionStatusText: { type: "string" },
  },
  required: ["name", "staffNotes"],
} as const;

type Extracted = Partial<Record<keyof typeof SCHEMA.properties, string>>;

const norm = (s: string) =>
  s.normalize("NFKC").toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/\s+/g, " ").trim();

const stripContacts = (s: string) =>
  s
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, "[contact removed]")
    .replace(/(\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/g, "[contact removed]");

function htmlToText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<\/(p|div|li|h\d|br|section)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&#39;|&rsquo;/g, "'").replace(/&quot;/g, '"')
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n")
    .trim();
}

async function viaFirecrawl(url: string) {
  const fc = new Firecrawl({ apiKey: process.env.FIRECRAWL_API_KEY });
  const doc: any = await fc.scrape(url, { formats: ["markdown", { type: "json", schema: SCHEMA }], timeout: 45000 } as any);
  const markdown: string = doc.markdown ?? "";
  const json: Extracted = doc.json ?? {};
  const notes = json.staffNotes ?? "";
  const notesOnPage = notes.length >= 80 && norm(markdown).includes(norm(notes).slice(0, 120));
  return { markdown, json, notes, notesOnPage, status: doc.metadata?.statusCode as number | undefined };
}

// Shelterluv animal pages embed the animal record as HTML-escaped JSON in a `:animal="…"` attribute
// (fields seen: name, intake_date (unix s), kennel_description, attributes[], photos[], breed, sex, birthday, adoptable).
// Firecrawl fetches the page (rawHtml format); plain code parses it — no LLM, so the date and notes are exact.
const decodeEntities = (s: string) =>
  s.replace(/&quot;/g, '"').replace(/&#039;|&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

async function viaShelterluv(url: string) {
  const fc = new Firecrawl({ apiKey: process.env.FIRECRAWL_API_KEY });
  const doc: any = await fc.scrape(url, { formats: ["rawHtml"], timeout: 45000 } as any);
  const raw: string = doc.rawHtml ?? "";
  const m = raw.match(/:animal="([^"]+)"/);
  if (!m) throw new Error("no :animal JSON on page");
  const a = JSON.parse(decodeEntities(m[1]));
  const photos: any[] = a.photos ?? [];
  const photo = photos.find((p) => p?.isCover)?.url ?? photos[0]?.url ?? photos[0];
  const attrs: string[] = (a.attributes ?? []).map((x: any) => (typeof x === "string" ? x : x?.AttributeName)).filter(Boolean);
  const shelterId = raw.match(/shelterId = (\d+)/)?.[1];
  const json: Extracted & { attributes?: string[]; shelterluvShelterId?: string } = {
    name: String(a.name ?? "").trim(),
    shelterName: undefined,
    photoUrl: typeof photo === "string" ? photo : undefined,
    ageText: a.age_group?.name_with_duration ?? a.age_group?.name,
    sex: a.sex,
    weightText: a.weight ? `${a.weight} ${a.weight_units ?? ""}`.trim() : a.weight_group,
    breed: [a.breed, a.secondary_breed].filter(Boolean).join(" / "),
    intakeDateText: a.intake_date ? new Date(Number(a.intake_date) * 1000).toISOString() : undefined,
    adoptionStatusText: String(a.adoptable) === "1" ? "available" : "not available",
    staffNotes: decodeEntities(String(a.kennel_description ?? "")).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(),
    attributes: attrs,
    shelterluvShelterId: shelterId,
  };
  return { json, notes: json.staffNotes ?? "" };
}

async function viaAnchor(url: string) {
  anchorClient.setConfig({ auth: () => process.env.ANCHORBROWSER_API_KEY });
  const res: any = await Tools.fetchWebpage({ body: { url } } as any);
  const html = typeof res === "string" ? res : typeof res?.data === "string" ? res.data : JSON.stringify(res?.data ?? res);
  const text = htmlToText(html);
  const longest = text.split("\n").sort((a, b) => b.length - a.length)[0] ?? "";
  return { htmlLen: html.length, text, longest };
}

const slugify = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);

async function main() {
  const args = process.argv.slice(2);
  const save = args.includes("--save");
  const urls = args.filter((a) => a.startsWith("http"));
  if (!process.env.FIRECRAWL_API_KEY || !process.env.ANCHORBROWSER_API_KEY) throw new Error("set FIRECRAWL_API_KEY and ANCHORBROWSER_API_KEY");
  const rows: string[] = [];
  for (const url of urls) {
    const host = new URL(url).host;
    let path = "firecrawl";
    let ok = false;
    let json: Extracted = {};
    let notes = "";
    let detail = "";
    if (/shelterluv\.com$/.test(host)) {
      try {
        const r = await viaShelterluv(url);
        json = r.json;
        notes = r.notes;
        ok = notes.length >= 80;
        path = "firecrawl+shelterluv-json";
        detail = `shelterluv json ok, attrs=${(json as any).attributes?.length ?? 0}`;
      } catch (e) {
        detail = `shelterluv parse failed: ${(e as Error).message.slice(0, 100)}; `;
      }
    }
    if (!ok) try {
      const r = await viaFirecrawl(url);
      json = r.json;
      notes = r.notes;
      ok = r.notesOnPage;
      path = "firecrawl";
      detail += `fc status=${r.status} md=${r.markdown.length} notesOnPage=${r.notesOnPage}`;
    } catch (e) {
      detail += `fc error: ${(e as Error).message.slice(0, 120)}`;
    }
    if (!ok) {
      path = "anchorbrowser";
      try {
        const a = await viaAnchor(url);
        detail += ` | anchor html=${a.htmlLen} longestPara=${a.longest.length}`;
        if (!notes && a.longest.length >= 80) notes = a.longest;
        ok = a.longest.length >= 80;
      } catch (e) {
        detail += ` | anchor error: ${(e as Error).message.slice(0, 120)}`;
      }
    }
    notes = stripContacts(notes);
    const hasDate = Boolean(json.availableSinceText || json.intakeDateText);
    console.log(`\n=== ${url}\n${detail}\nname=${json.name} shelter=${json.shelterName} date=${json.availableSinceText ?? ""} / ${json.intakeDateText ?? ""}`);
    console.log(`photo=${json.photoUrl ?? ""}\nnotes(${notes.length}): ${notes.slice(0, 200).replace(/\n/g, " ")}`);
    rows.push(`${host} | ${path} | ${hasDate ? "yes" : "no"} | ${notes.length} | ${ok ? "OK" : "FAIL"}`);
    if (save && ok && json.name) {
      const dir = join("tests", "fixtures", "listings");
      mkdirSync(dir, { recursive: true });
      const { staffNotes: _drop, ...rawFacts } = json;
      const file = join(dir, `${slugify(json.name)}-${slugify(host)}.json`);
      writeFileSync(
        file,
        JSON.stringify({ url, shelterName: json.shelterName ?? host, fetchedAt: new Date().toISOString(), fetchedVia: path.startsWith("firecrawl") ? "firecrawl" : path, parser: path, notesText: notes, rawFacts, photoUrl: json.photoUrl ?? null, featured: false }, null, 2),
      );
      console.log(`saved ${file}`);
    }
  }
  console.log("\nhost | path | has date | notes chars | verdict");
  for (const r of rows) console.log(r);
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
