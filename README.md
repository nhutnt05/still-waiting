# Still Waiting

**Long-stay shelter dogs introduce themselves in first person, and every sentence is checked against the shelter's own notes before it ships.**

![A dog card: the days-waiting counter ticks up, the intro writes itself, and one sentence is struck through in red because the shelter notes don't support it](docs/demo.gif)

- **Live app:** https://nhutnt05-still-waiting.vercel.app
- **Demo video (95 s):** https://youtu.be/WIZpl250GhQ
- **Proof page (live numbers):** https://nhutnt05-still-waiting.vercel.app/proof
- **Build log:** [hackathon.md](hackathon.md)

Built for [Build Break](https://buildbreak.sh) week 2 on Convex, with Firecrawl, Anchor Browser, Photon and Sentry.

---

## Why

Every shelter has dogs that wait for months or years, usually not because of the dog: the photo is dark and the bio is one flat line. When someone does rewrite a bio, it tends to oversell ("loves everyone!"), the adoption fails because the dog was never good with cats, and the dog goes back to the kennel. Still Waiting gives those dogs a warm voice that **can't lie about itself**, and a live counter that makes the wait impossible to scroll past.

## What it does

1. **Paste a shelter adoption link** (any public page; Shelterluv pages get extra structured data).
2. Within about 30 seconds you watch the card build itself: the real photo, a big **days waiting** counter, and a first-person intro written sentence by sentence.
3. **The check runs on screen.** Any sentence the shelter notes don't back up is struck through in red, with the reason: _Removed — shelter notes say "No cats"._
4. Every sentence that survives carries a **paw mark**. Tap it to see the exact line from the shelter notes behind it.
5. Share the card, tap ❤️ or **I could foster**, and the counts sync live for everyone looking at it. Send the card into an **iMessage group** through the Photon bot; friends react there, and the card updates on the web.

A daily job rechecks each listing, so a dog that gets adopted shows a ribbon instead of a counter.

### Who has waited longest at your shelter?

Paste a **whole shelter's** adoptable-dogs page (its own website or its Shelterluv page). Still Waiting finds the shelter's Shelterluv list, ranks every dog by the intake date on that list, and the **three who have waited longest introduce themselves** through the same checked pipeline. Anyone further down the list gets an **Introduce** button, and **Share this list** gives a link that unfurls as "At Asheville Humane Society, Zackie has waited 401 days" with his photo. Try it on [Asheville Humane Society's dogs page](https://www.ashevillehumane.org/adopt/dogs-adopt/): 48 dogs, and the one at the top has been there since November 2025.

The ranking is plain code ([`convex/lib/shelterScan.ts`](convex/lib/shelterScan.ts)). Finding the list tries the URL itself, then the page's HTML (the standard Shelterluv embed snippet), then Firecrawl's rendered HTML for sites that load the embed with JavaScript ([`convex/ingest/shelterScan.ts`](convex/ingest/shelterScan.ts), [`convex/scans.ts`](convex/scans.ts), [`src/routes/Shelter.tsx`](src/routes/Shelter.tsx)). The share page is a Convex HTTP route, `GET /shelter-og/:scanId` in [`convex/http.ts`](convex/http.ts).

## How it works

```
 paste URL ─┐                         Convex (durable workflow, one row per step, realtime to the UI)
 iMessage ──┤
            ▼
   ┌──────────────┐   ┌──────────────┐   ┌──────────────┐   ┌──────────────┐   ┌──────────────┐
   │ 1. Fetch     │──▶│ 2. Facts     │──▶│ 3. Write     │──▶│ 4. Check     │──▶│ 5. Publish   │
   │ Firecrawl    │   │ deterministic│   │ LLM: 4–6     │   │ deterministic│   │ photo → WebP │
   │ (Anchor      │   │ parse + Shel-│   │ sentences,   │   │ verifier,    │   │ card + slug  │
   │  Browser if  │   │ terluv dates │   │ each with a  │   │ 6 rules      │   │ live counter │
   │  it fails)   │   │              │   │ quote        │   │              │   │              │
   └──────────────┘   └──────────────┘   └──────────────┘   └──────────────┘   └──────────────┘
```

| Step | What happens | Code |
|---|---|---|
| 1. Fetch | Firecrawl scrapes the page into markdown plus a JSON extraction. If it errors, hits a bot wall or finds no notes, Anchor Browser's Web Unlocker renders the page instead. Results are cached for 24 h with the action-cache component. | [`convex/ingest/fetch.ts`](convex/ingest/fetch.ts), [`firecrawl.ts`](convex/ingest/firecrawl.ts), [`anchor.ts`](convex/ingest/anchor.ts) |
| 2. Facts | Plain code turns the page into structured facts (kids / cats / dogs / house-trained / energy / health / age / weight), each `yes`, `no` or `unknown`. For Shelterluv pages, the intake date and attributes come from the shelter's own public listing endpoint. The day count is computed in code; with no date the card says "Long stay (per shelter)". | [`convex/lib/facts.ts`](convex/lib/facts.ts), [`convex/ingest/shelterluv.ts`](convex/ingest/shelterluv.ts), [`convex/lib/days.ts`](convex/lib/days.ts) |
| 3. Write | The LLM writes 4–6 first-person sentences. Each must come with a verbatim `evidence` quote from the notes. It writes sentences and quotes only; it decides nothing. | [`convex/writer/intro.ts`](convex/writer/intro.ts), [`prompt.ts`](convex/writer/prompt.ts), [`llm.ts`](convex/writer/llm.ts) |
| 4. Check | A pure, unit-tested function applies six rules to every sentence. The first failure removes it and stores the reason. If fewer than 2 sentences survive, the card uses a facts-only intro. | [`convex/lib/verify.ts`](convex/lib/verify.ts), [`convex/intros.ts`](convex/intros.ts) |
| 5. Publish | The photo is copied into Convex file storage and re-encoded to 640 px WebP with sharp; the dog gets a slug and a card. | [`convex/media.ts`](convex/media.ts), [`convex/photos.ts`](convex/photos.ts), [`convex/dogs.ts`](convex/dogs.ts) |

The steps run as a durable workflow ([`convex/ingest/workflow.ts`](convex/ingest/workflow.ts)) with retries on network steps. Each step writes the job row, and the page at `/new/:jobId` is a realtime query on it, so the pipeline view needs no polling.

## The check

The LLM is never trusted. The verifier only believes text that is actually on the shelter's page, and it is deterministic code you can read: [`convex/lib/verify.ts`](convex/lib/verify.ts), tested in [`tests/verify.test.ts`](tests/verify.test.ts) with a passing and a failing case for every rule.

| # | Rule | Removes a sentence when… | Example reason shown on the card |
|---|---|---|---|
| 1 | `evidence_missing` | there is no quote, or it's under 12 characters | Removed — no quote from the shelter notes backs this up. |
| 2 | `evidence_not_found` | the quote, normalized (NFKC, case, quotes, whitespace, bullets, emoji), is not a substring of the notes | Removed — the quoted words aren't in the shelter notes. |
| 2b | `evidence_unrelated` | the quote exists but doesn't talk about what the sentence claims | Removed — the quoted notes don't talk about this. |
| 3 | `contradicts_<fact>` | the sentence touches a risky topic (kids, cats, other dogs, house-training, energy, health, age, weight) and disagrees with the facts, or the facts are unknown and the quote doesn't cover it | Removed — shelter notes say "best as the only pet". |
| 4 | `overclaim` | absolute words ("loves everyone", "perfect with", "never", "always", "100%") that the quote doesn't also use | Removed — "loves everyone" goes further than the shelter notes do. |
| 5 | `third_party_claim` | promises about the adopter's life ("you'll never be lonely") or speaks for people it can't | Removed — promises about your life aren't something the shelter can vouch for. |
| 6 | `length` | more than 32 words | Removed — longer than 32 words. |

The check is deliberately strict. A few removed sentences were true, but their quote didn't cover the topic. Removing a true sentence costs one line; shipping a false one costs a dog its home.

## Eval results

From [`eval/RESULTS.md`](eval/RESULTS.md) (raw data in [`eval/results.json`](eval/results.json)), produced by `npx tsx scripts/eval.ts` with the real writer (`claude-opus-5-5`) and the real verifier.

- **Set A:** 20 real listings from 9 shelters, snapshotted in [`tests/fixtures/listings/`](tests/fixtures/listings/).
- **Set B:** 10 adversarial listings with hand-written notes such as "NOT good with cats" or "still working on house-training", in [`tests/fixtures/adversarial/`](tests/fixtures/adversarial/).

**30 listings · 127 sentences written · 23 removed · 0 unsupported claims shipped**

Without the check, 23 of 127 sentences would have shipped claims the notes don't support. Planted false claims in Set B: **30 of 30 caught**. Planted true claims: **20 of 20 kept**. Cards that fell back to the facts-only intro: 3. Writer errors: 0.

| Rule | Removed | Example |
| --- | ---: | --- |
| Quote isn't in the notes (`evidence_not_found`) | 5 | Bella: "My biggest dilemma is deciding whether I want chicken or peanut butter treats after dinner…" |
| Quote doesn't talk about this (`evidence_unrelated`) | 5 | Oreo: "Give me a little time to warm up, and you'll have a loyal friend who's always nearby." |
| Goes further than the notes (`overclaim`) | 4 | Bobo: "I'm a bit goofy and super sweet, which makes life more entertaining for everyone around me." |
| Contradicts the energy level (`contradicts_energy`) | 2 | Daisy: "I'd love to find a calm home where I can nap in sunbeams and keep you company." |
| Speaks for people it can't (`third_party_claim`) | 2 | Wallet: "I've never met a stranger, human or canine…" |
| Contradicts the cats record (`contradicts_goodWithCats`) | 1 | Scented Candle: "…I'd do best as the only dog because I want all your affection for myself." |
| Contradicts the dogs record (`contradicts_goodWithDogs`) | 1 | Comet: "I live with another dog right now and would be happiest in a home where I have a sibling…" |
| Contradicts the kids record (`contradicts_goodWithKids`) | 1 | Rocket: "What I lack in confidence around little ones, I make up for as a champion snuggler." |
| Contradicts house training (`contradicts_houseTrained`) | 1 | Biscuit: "I'm still figuring out the whole house-training thing…" |
| No quote from the notes (`evidence_missing`) | 1 | Comet: "Hi, I'm Comet, also known as Buddy, and I'm looking for my forever family." |

The [`/proof`](https://nhutnt05-still-waiting.vercel.app/proof) page shows these numbers next to live counts from production (intros, sentences, removals and fallbacks), read by the [`proof.summary`](convex/proof.ts) query.

## Partner stack

Every partner below is called by a real code path; nothing is installed for show.

| Partner | What it does here | Files |
|---|---|---|
| **Convex** | The whole backend: database, durable ingest workflow, realtime pipeline and reactions, file storage for photos, HTTP actions, crons, rate limits, typed env. | [`convex/schema.ts`](convex/schema.ts), [`convex/ingest/workflow.ts`](convex/ingest/workflow.ts), [`convex/convex.config.ts`](convex/convex.config.ts) |
| **Firecrawl** | Reads every pasted adoption page: one `scrape` call returns markdown plus a JSON extraction of name, photo, facts and the staff's notes. The verifier only trusts notes it can find in that markdown. For a whole-shelter scan, a `rawHtml` scrape finds the Shelterluv embed on sites that load it with JavaScript. | [`convex/ingest/firecrawl.ts`](convex/ingest/firecrawl.ts), [`convex/ingest/fetch.ts`](convex/ingest/fetch.ts) |
| **Anchor Browser** | The fallback when Firecrawl errors, hits a bot wall or finds no notes: Web Unlocker renders the page in a real browser, and the pipeline shows "Trying a real browser…". | [`convex/ingest/anchor.ts`](convex/ingest/anchor.ts) |
| **Photon** | An iMessage bot on the `@photon-ai/convex` component. Text it a shelter link and it replies with the dog's card; ❤️ or "I could foster" in the group updates the card's counts on the web; "dog of the day on" subscribes the chat to a daily dog. | [`convex/photon/inbound.ts`](convex/photon/inbound.ts), [`convex/photon/send.ts`](convex/photon/send.ts), [`convex/photon/dogOfTheDay.ts`](convex/photon/dogOfTheDay.ts), [`convex/lib/photonRoute.ts`](convex/lib/photonRoute.ts) |
| **Sentry** | Errors from Convex actions (`@sentry/node`) and the browser (`@sentry/react`, loaded after the page is idle). Every collection option is off and events are scrubbed of phone- or email-shaped text before sending. | [`convex/lib/sentry.ts`](convex/lib/sentry.ts), [`convex/lib/scrub.ts`](convex/lib/scrub.ts), [`src/sentry.ts`](src/sentry.ts) |

The writer calls Claude (`claude-opus-5-5`) through the Anthropic SDK ([`convex/writer/llm.ts`](convex/writer/llm.ts)).

## Convex features used

| Feature | Where |
|---|---|
| Schema with validators, 8 tables | [`convex/schema.ts`](convex/schema.ts) |
| Indexes (slug, status + intake date, normalized URL, actor + kind…) | [`convex/schema.ts`](convex/schema.ts), queries in [`convex/dogs.ts`](convex/dogs.ts) |
| Realtime queries (pipeline view, wall, card counts) | [`convex/jobs.ts`](convex/jobs.ts), [`src/routes/NewJob.tsx`](src/routes/NewJob.tsx), [`src/routes/Home.tsx`](src/routes/Home.tsx) |
| Optimistic updates for reactions | [`src/components/ReactionBar.tsx`](src/components/ReactionBar.tsx), [`convex/reactions.ts`](convex/reactions.ts) |
| Durable workflow component (`@convex-dev/workflow`) | [`convex/ingest/workflow.ts`](convex/ingest/workflow.ts) |
| Action cache component (`@convex-dev/action-cache`) | [`convex/ingest/fetch.ts`](convex/ingest/fetch.ts) |
| Rate limiter component (`@convex-dev/rate-limiter`): pastes per actor and globally, a daily LLM budget, reactions, inbound iMessages | [`convex/lib/rateLimits.ts`](convex/lib/rateLimits.ts) |
| Photon component (`@photon-ai/convex`) | [`convex/photon/client.ts`](convex/photon/client.ts) |
| Node actions (`"use node"`) for Firecrawl, Anchor, the LLM, sharp and Sentry | [`convex/ingest/firecrawl.ts`](convex/ingest/firecrawl.ts), [`convex/photos.ts`](convex/photos.ts) |
| Scheduler (photo optimization after storing, Sentry reports from mutations) | [`convex/media.ts`](convex/media.ts), [`convex/photon/inbound.ts`](convex/photon/inbound.ts) |
| Crons: daily adopted check, daily iMessage dog of the day | [`convex/crons.ts`](convex/crons.ts), [`convex/adopted.ts`](convex/adopted.ts) |
| HTTP actions: share pages with OpenGraph tags, `/photo/:slug` redirects, Photon webhook | [`convex/http.ts`](convex/http.ts) |
| File storage for dog photos | [`convex/media.ts`](convex/media.ts) |
| Typed environment variables (`defineApp({ env })`) | [`convex/convex.config.ts`](convex/convex.config.ts) |
| Anonymous sessions (`convex-helpers`), with actor ids hashed by a server secret | [`src/main.tsx`](src/main.tsx), [`convex/lib/actor.ts`](convex/lib/actor.ts) |
| Tests with `convex-test`: 216 tests in 16 files | [`tests/`](tests/) |

## Run it locally

Requirements: Node 22+, a Convex account (or run `npx convex dev` locally without one).

```bash
npm install
npx convex dev          # creates a dev deployment and writes .env.local
npm run dev             # in a second terminal: Vite on http://localhost:5173
```

Set the server's environment variables on your deployment with `npx convex env set NAME value`. Names only (see [`.env.example`](.env.example)):

| Name | Needed for |
|---|---|
| `FIRECRAWL_API_KEY` | fetching pages |
| `ANCHORBROWSER_API_KEY` | the browser fallback |
| `ANTHROPIC_API_KEY`, `ANTHROPIC_BASE_URL`, `LLM_MODEL` (optional) | the writer |
| `ACTOR_HASH_SECRET` | hashing anonymous session and chat ids |
| `PUBLIC_APP_URL` | links in share pages and iMessages |
| `PHOTON_PROJECT_ID`, `PHOTON_API_KEY`, `PHOTON_WEBHOOK_SECRET`, `PHOTON_BOT_HANDLE`, `PHOTON_BASE_URL` (optional) | the iMessage bot |
| `SENTRY_DSN` | server error reporting (optional) |

Frontend variables go in `.env.local`: `VITE_CONVEX_URL` (written by `npx convex dev`), `VITE_SENTRY_DSN` and `VITE_REPO_URL` (both optional).

Then load six real long-stay dogs and run the checks:

```bash
npx convex run seed:run   # runs six real listings through the full pipeline
npm run typecheck
npm test                  # 216 tests, no network
npx tsx scripts/eval.ts   # optional: the 30-listing eval (calls the LLM)
```

To deploy: `npx convex deploy`, and on Vercel set the build command to `npx convex deploy --cmd 'npm run build'` with `CONVEX_DEPLOY_KEY` (see [`vercel.json`](vercel.json)).

## Honesty and ethics

- **The dog can't lie about itself.** No sentence ships unless its quote is on the shelter's page and it agrees with the shelter's own record. Unknown stays unknown: no invented day counts, no guessed ages.
- **Attribution.** Every card names the shelter and links to the original listing. Adoption happens with the shelter, never here.
- **Labelled as AI.** Cards say the intro was written by AI from the shelter's notes and checked by code; every sentence links to its source line.
- **No adopter data.** No accounts, no emails, no phone numbers. Reactions use an anonymous session id hashed with a server secret; iMessage chats are stored as hashed ids. Sentry receives exceptions only, with all data collection off and text scrubbed.
- **Light on shelters.** Fetches are cached for 24 h, pastes are rate-limited, and the daily recheck runs in small batches.

## What it can't do yet

- **No shelter-side login.** Staff can't edit an intro, mark a dog adopted, or remove a card themselves yet; the daily recheck of the listing is the only way a card changes.
- **Shelter scans need Shelterluv.** The ranking reads the shelter's public Shelterluv list; shelters on other systems (Petfinder, RescueGroups, their own database) can't be ranked yet, only pasted one dog at a time.
- **Tested on US shelters, mostly Shelterluv.** All 20 eval listings are Shelterluv pages from 9 shelters. Other sites go through the generic path and may have no day counter.
- **English only.** The fact parser and the verifier's topic rules are English keyword families.
- **The check is keyword-based.** It catches contradictions on the topics it knows (kids, cats, dogs, house-training, energy, health, age, weight). A false claim on a topic outside those families is only caught when its quote doesn't match.
- **Strict means some true lines get cut.** About a fifth of drafted sentences are removed, a few of them true.
- **The iMessage bot is on Photon's beta** and needs the bot's number to be added to a group.
- **No photo understanding.** The photo is shown as the shelter posted it; nothing checks it.

## Credits

The dogs and their notes belong to the shelters that wrote them. Thank you for publishing your listings publicly. When a dog leaves your listing, the daily check stops its counter and marks the card adopted.

- [Humane Educational Society](https://new.shelterluv.com/matchme/adopt/HES/Dog)
- [Asheville Humane Society](https://new.shelterluv.com/matchme/adopt/AHS/Dog)
- [Humane Society of Tampa Bay](https://new.shelterluv.com/matchme/adopt/HSTB/Dog)
- [Dizzy Dog Animal Rescue](https://new.shelterluv.com/matchme/adopt/DDAR/Dog)
- [A New Leash on Life, Inc.](https://new.shelterluv.com/matchme/adopt/ANL/Dog)
- [Vanderburgh Humane Society](https://new.shelterluv.com/matchme/adopt/VAN/Dog)
- [Little Dog Rescue](https://new.shelterluv.com/matchme/adopt/LDR/Dog)
- [A.D.O.P.T. Pet Shelter](https://new.shelterluv.com/matchme/adopt/APSN/Dog)
- [Tired Dog Rescue](https://new.shelterluv.com/matchme/adopt/TDRM/Dog)

Fonts: Fraunces, Atkinson Hyperlegible and Kalam, under the SIL Open Font License ([`public/fonts/LICENSE.txt`](public/fonts/LICENSE.txt)).
