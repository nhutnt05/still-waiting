# 00 — Overview: Still Waiting

> Long-stay shelter dogs introduce themselves in your group chat — every word checked against the shelter's own notes.

## 1. Problem

Every shelter has dogs that wait months or years. Usually the dog isn't the problem. The photo is dark and the bio is one flat line ("Max is a 6 yr old mix. Call for info."). When a bio does get rewritten, it tends to oversell ("loves everyone!"). Then an adoption fails because the dog was never good with cats, and the dog goes back to the kennel. After the holidays, shelters refill as gift dogs are surrendered, and long-stay dogs slip further down the list.

## 2. Product (one sentence)

Paste a shelter adoption link. Still Waiting turns the staff's notes into a warm first-person introduction from the dog, checks every sentence against those notes, and makes a share card with a live "days waiting" counter. You can send the card into an iMessage group chat, where friends tap ❤️ or "I could foster".

## 3. Signature moment (the whole demo hinges on it)

1. Paste a link. The real photo appears with a big counter: **412 days**.
2. The intro "writes itself" sentence by sentence.
3. **The check runs on screen.** A sentence the shelter notes don't support is struck through in red and removed, with the reason shown: *"Removed: 'Biscuit loves kids' — shelter notes say 'best in an adult-only home'."*
4. Each kept sentence has a paw mark. Tap it to see the exact line from the shelter notes behind it.
5. **Send to group chat** puts the card in a real iMessage group. A friend replies "❤️" and the counts on the card update live.

What judges should remember: *"the dog speaks, and it can't lie about itself."*

## 4. Users
- People who would adopt or foster but never browse shelter sites. They see dogs only when a friend shares one.
- Volunteers and staff who want a better bio for their hardest-to-place dogs without overselling.

## 5. Scope

### MUST
- **M1.** Paste any public adoption-profile URL. Firecrawl scrapes the page and extracts JSON: structured facts, staff notes and photo. Anchor Browser is the fallback when Firecrawl fails or returns no notes.
- **M2.** Days-waiting counter, computed in code from the listing's intake or available date. With no date, show "Long stay (per shelter)". Never invent a number.
- **M3.** Writer: the LLM writes 4–6 first-person sentences, each with a verbatim `evidence` quote from the notes.
- **M4.** Verifier (deterministic code):
  - The evidence must be a normalized substring of the fetched notes.
  - Risky claims (kids, cats, dogs, house-training, energy, medical, age, size) must agree with the structured facts.
  - Failing sentences are removed and the reason is stored.
- **M5.** Live pipeline progress through Convex realtime: fetching → reading → writing → checking → ready. Removed sentences are shown struck through.
- **M6.** Dog card page `/d/:slug`, no login:
  - photo, name, counter
  - verified intro with tap-to-see-source
  - facts chips
  - "Hear me" (browser speech synthesis)
  - live ❤️ and "I could foster" counts
  - share link
  - "Ask the shelter" (link to the real listing, plus a prefilled message the user copies)
- **M7.** Home page with a wall of 6 seeded real long-stay dogs (snapshots with attribution and a link back) and a paste box.
- **M8.** `@convex-dev/rate-limiter` on paste, LLM calls and reactions.
- **M9.** Sentry in the browser and in Node actions, with no personal data.
- **M10.** Tests and eval:
  - Vitest + convex-test for the verifier, the day counter and the facts parser.
  - A fixed eval set with a published result: "N intros, M sentences checked, 0 unsupported claims shipped".
- **M11.** `hackathon.md`, README, a 60–90 s demo video, the live URL.

### SHOULD
- **S1. Photon iMessage.** Text the bot a shelter link and get back the intro and card link. "❤️" or "foster" replies in the group update the card's counts live (inbound webhook → HTTP action).
- **S2. Adopted check.** A daily cron re-fetches each listing. If the page now says adopted or returns 404, the card flips to "Adopted 🎉 after 412 days" live for everyone.
- **S3.** A `/proof` page that renders the eval table from the repo's eval output.
- **S4.** "Dog of the day" opt-in for a group chat (scheduled send).

### WON'T
- Accounts and sign-in (anonymous; reactions use a random device id).
- Payments and donations.
- Our own adoption applications (we always link to the shelter).
- Video avatars. Hedra is optional and off unless `HEDRA_API_KEY` is set (`03_PARTNERS_SPEC.md` §7).

## 6. Honesty rules
1. The dog never claims a trait the shelter didn't write.
2. When in doubt, cut the sentence. Short and true beats long and charming.
3. Always label: "Written by AI from {Shelter}'s own notes. Photos and notes © {Shelter}." Link to the original listing.
4. Never pretend to be the shelter. Never collect adopter data.

## 7. Partner stack (each one does real work in app code)

| Partner | Job | Where |
|---|---|---|
| Convex | schema + indexes, realtime pipeline, mutations, Node actions, crons, scheduler, HTTP actions, file storage, rate-limiter component | `convex/` |
| Firecrawl | scrape + JSON extraction of the adoption page | `convex/ingest/firecrawl.ts` |
| Anchor Browser | fallback fetch for pages Firecrawl can't read | `convex/ingest/anchor.ts` |
| Photon | iMessage bot: inbound links and reactions, outbound cards | `convex/photon/*.ts`, `convex/http.ts` |
| Sentry | errors in the frontend and Node actions | `src/main.tsx`, `convex/lib/sentry.ts` |
| Hedra (optional) | talking-portrait video when a key is set | `convex/media/hedra.ts` |

Week 1 showed that depth beats breadth: 4–5 partners, all real.

## 8. How it is judged (from the organizer's public repo)

An AI scanner (Claude Sonnet 4.5) reads:
- the repo tree
- `hackathon.md` (first 12k characters)
- about 16 source files, in priority order: `convex/schema.ts`, `convex/convex.config.ts`, `package.json`, then other `convex/*` files

**It never opens the live app.**

| Criterion | Weight | Our answer |
|---|---|---|
| Stack & Convex depth | 35% | rich `schema.ts` with indexes; components in `convex.config.ts`; crons, scheduler, HTTP actions, storage; every partner called from `convex/` |
| Idea & originality | 25% | empty category (0 pet entries in Weeks 1–2); visible verifier |
| Submission & build log | 15% | complete `hackathon.md` in the official format, partner evidence with file paths |
| Quality & polish | 25% | tests, eval numbers, clean code, README with GIF, honest "what it can't do yet" |

After the scan, human judges vote and Wayne Sutton picks one winner per week. The video and live app matter in that round.

## 9. Success criteria (Sun Dec 27, 20:00 ICT)
- The live URL returns 200. The home page shows 6 dogs in under 2 s.
- 3 untested real URLs each produce a verified card in under 40 s.
- Eval: at least 20 listings, **0 unsupported risky claims shipped**, removal reasons logged.
- `hackathon.md`, README, video and public repo are done.
