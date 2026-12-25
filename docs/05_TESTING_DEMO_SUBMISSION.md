# 05 — Testing, eval, demo & submission

## 1. Tests (Vitest; convex-test for Convex functions)

| File | What it proves |
|---|---|
| `tests/normalize.test.ts` | curly quotes, NBSP, emoji, bullets, case → same string |
| `tests/facts.test.ts` | "Good with cats: No" / "not cat-friendly" / "best as only pet" → `goodWithCats: "no"`; "3 yrs" / "Age: 3 years" → 3; date formats → ISO; garbage → `unknown` |
| `tests/days.test.ts` | counter across DST, timezone, leap day; `null` when no date |
| `tests/verify.test.ts` | every rule in `03_PARTNERS_SPEC.md` §4 with a passing and a failing case; fallback intro when fewer than 2 survive |
| `tests/pipeline.test.ts` | convex-test: submitUrl dedupes; a fixture-backed job goes queued → ready; a failed fetch sets a user-safe error; reactions toggle and counters stay consistent; rate limit blocks the 6th paste |
| `tests/photon.test.ts` | webhook signature: valid → 200 and scheduled; invalid → 401; unset secret → 503; message routing (URL / heart / foster / help) |

Target at least 40 tests. Run with `npm test`. Add a GitHub Actions workflow (`.github/workflows/ci.yml`) that runs typecheck + tests on push.

## 2. Eval (`scripts/eval.ts` → `eval/results.json` + a markdown table)
- **Set A: 20 real listings** snapshotted into `tests/fixtures/listings/`. For each one, run the real writer and the verifier, and record total, kept, removed and rules.
- **Set B: 10 adversarial listings** (hand-written notes such as "NOT good with cats", "needs an adult-only home", "still working on house-training"). We check that **no shipped sentence contradicts them**.
- **Metric to publish:** "30 listings · N sentences written · M removed by the check · **0 unsupported claims shipped**". Also "Without the check: X of N sentences would have shipped unsupported claims", where X counts the removed sentences that the rules flagged. That's the before/after number the judges will love.
- Commit `eval/results.json` and paste the table into the README and `/proof`.

## 3. Demo video (60–90 s, screen + voice, upload to YouTube unlisted)
1. (0–8 s) A cold open on a dog card: the counter ticks to **412**. Voice: "Biscuit has been waiting 412 days."
2. (8–25 s) Paste a real link. The pipeline runs, the sentences appear, and one is struck through in red: "Removed: 'loves kids' — the notes say adult-only home."
3. (25–40 s) Tap a paw → the source quote. "Every word is checked against the shelter's own notes."
4. (40–60 s) A phone screen: send to the iMessage group, a friend replies ❤️, and the card's count goes up live on the laptop.
5. (60–75 s) The `/proof` numbers: "30 listings, 0 unsupported claims shipped." Then the partner logos and the URL.
Record at 1080p, with big cursor and no notifications. Add captions.

## 4. README outline (aim for 10k+ characters; the AI judge reads the repo)
1. Title, one-liner, a GIF of the signature moment, live URL, video link.
2. Why: the long-stay problem in 3 sentences.
3. How it works: a diagram and the 5 pipeline steps.
4. **The check:** the rules table and links to `convex/lib/verify.ts` and the tests.
5. Eval results table (copied from `eval/results.json`).
6. Partner stack table: partner → what it does → file links.
7. Convex features used, with file links (schema, indexes, realtime, scheduler, crons, HTTP actions, storage, rate-limiter component).
8. Run it locally: env var names (no values), `npm i`, `npx convex dev`, `npm run dev`, `npx convex run seed:run`.
9. Honesty and ethics: attribution, no adopter data, AI label.
10. **What it can't do yet** (be honest: no shelter-side login, US listings tested, English only, …).
11. Credits: the shelters whose public listings are used, with links.

## 5. `hackathon.md`
Maintained by the Build Break skill (`.claude/skills/buildbreak/`). After each work session, ask the agent: "run the buildbreak skill to update hackathon.md". It must list only partners with code evidence.

## 6. Submission checklist (the Build Break skill's `check` action, plus ours)
- [ ] The public GitHub repo has the code and `hackathon.md` committed (the user commits and pushes).
- [ ] The live URL returns 200 and works in an incognito window on a phone.
- [ ] Convex + at least 1 partner proven in code (target: Firecrawl, Anchor Browser, Photon, Sentry).
- [ ] All commits on or after 2026-12-14 (the repo is new).
- [ ] Video link in the submission form (≤ 3 min).
- [ ] Submit on https://buildbreak.sh before **Sun Dec 27 11:59 PM PT = Mon Dec 28 14:59 ICT**. Target: **Sun Dec 27 20:00 ICT**.
- [ ] Stop pushing big changes after submitting (Week 1's winner finished early).
