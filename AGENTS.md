<!-- BEGIN:convex-agent-rules -->

## This is NOT the Convex you know

<!-- prettier-ignore -->
This version of Convex may differ from your training data: APIs, conventions and
recommended components may all have changed. Before writing any Convex code,
read `node_modules/convex/docs/what-to-use-when.md` first, then the relevant
guide in `node_modules/convex/docs/`. They match the installed version.

<!-- prettier-ignore -->
If your user has no Convex account, `npx convex dev` runs a backend on this
machine only. To put the app online without an account, follow
`node_modules/convex/docs/auth.md`.

`npx convex dev` adds this block back if it's removed, so commit it with your
work.

<!-- To turn this off, run npx convex ai-files disable. -->
<!-- END:convex-agent-rules -->

# Still Waiting — project rules for coding agents

Read `docs/00_OVERVIEW.md` → `docs/06_RESOURCES.md` before any task. They are the spec.

## Hard rules
1. **Build Break needs a new app.** Write all code fresh in this repo. Do not copy code from other projects; re-derive partner code from official docs.
2. **Docs before SDK calls.** Fetch the partner/Convex doc page first and quote the line you relied on in a short code comment. Never guess method names, options, env var names or versions.
3. **Deterministic core.** The LLM only writes sentences + evidence (and extracts facts on the fallback path). Code in `convex/lib/` decides facts, days, verification, slugs. The verifier is pure and unit-tested.
4. **Honesty.** Never ship a sentence the verifier rejected. Never invent a day count. Unknown stays "unknown".
5. **Every partner is real.** A partner counts only if a real code path in `convex/` or `src/` calls it. Do not add packages you don't call.
6. **Secrets.** Never read, print or commit `.env*` values. Env var names go in `.env.example` and `convex/convex.config.ts`; values are set with `npx convex env set` by the human.
7. **Privacy.** No phone numbers, emails, staff names, space ids or raw device ids in logs, Sentry or the UI. Hash actor ids with a server secret.
8. **Git.** Never commit, push, deploy or submit unless the human says so. Suggest a Conventional Commit message at the end of each task instead.
9. **Every task ends with:** files changed · commands to verify (typecheck, tests, what to click) · open questions. Then update `hackathon.md` with the Build Break skill.
10. **Quality bar.** `npm run typecheck` and `npm test` pass before you say "done". UI matches `docs/04_FRONTEND_DESIGN_SPEC.md` at 360px and 1280px.
