# 04 — Frontend & design spec

Goal: a page that feels like a **handwritten kennel card pinned to a warm cork board**: tender, honest, a little playful. It must not look like a SaaS dashboard or a generic AI template. Every screen must work without login, look great on a phone (most traffic comes from iMessage links) and load fast.

Stack: React 18 + Vite + Tailwind (already scaffolded), shadcn primitives only where useful, `react-router-dom` for routes. No heavy UI kits. Animation: CSS + `motion` (Framer Motion) only for the counter and the strike-through.

## 1. Design tokens (`src/styles/tokens.css` + `tailwind.config.js`)

### Color
| Token | Hex | Use |
|---|---|---|
| `--paper` | `#F6F0E6` | page background (oat paper) |
| `--card` | `#FFFCF7` | kennel card surface |
| `--ink` | `#2A2420` | text |
| `--ink-soft` | `#6B5F57` | secondary text |
| `--tag` | `#E8743B` | kennel-tag orange: primary buttons, counter digits |
| `--tag-deep` | `#C25621` | hover/pressed |
| `--sage` | `#6F8F72` | "verified" paw marks, success |
| `--strike` | `#C8423B` | removed sentences, red pen |
| `--collar` | `#3D5A80` | links, focus ring |
| `--cork` | `#D9B98E` | home wall background pattern (subtle) |

Contrast: body text on paper must be ≥ 7:1 and buttons ≥ 4.5:1. Check every pairing.

Dark mode: optional. If you do it, use warm charcoal `#1E1A17` and keep the orange.

### Type (Google Fonts, `display=swap`, preload the two main ones)
- **Display:** "Fraunces" (soft serif, opsz 72–144, weight 600) for dog names and the big counter label.
- **Body:** "Atkinson Hyperlegible" 400/700. It's readable and fits the accessibility spirit.
- **Dog voice:** "Kalam" 400. Use it ONLY for the dog's first-person sentences, as if written on the card by hand.
- **Numbers:** the counter uses Fraunces with `font-variant-numeric: tabular-nums`.

Scale: 14 / 16 / 18 / 22 / 28 / 40 / 64 / 96 (the counter on desktop). Line-height 1.5 body, 1.1 display.

### Shape & texture
- Cards: radius 14px, a 1px warm border `#E9DFD0`, shadow `0 1px 0 #E9DFD0, 0 12px 24px -12px rgba(42,36,32,.25)`. Cards on the wall are rotated randomly between −1.5° and 1.5° (seeded by slug so it's stable) and straighten on hover.
- A small "kennel tag" shape (rounded rectangle with a punched hole) holds the counter.
- Background: an SVG noise texture at 4% opacity on paper; a cork dot pattern at 6% on the home wall only.
- Icons: Lucide, stroke 1.75. The paw mark is a custom 14px SVG in sage.

### Motion
- The counter counts up from 0 to N in 1.2 s, ease-out, on first view only. Respect `prefers-reduced-motion` (show the final number immediately).
- Removed sentence: a red line draws left→right over 400 ms, the text fades to 40% opacity, then collapses after 1.2 s, leaving a one-line "Removed — reason" note.
- Kept sentence: fades up 8px, and the paw mark pops (scale 0.6→1, 180 ms).
- Wall cards: hover lifts 4px and the rotation goes to 0°.

## 2. Routes & screens

### 2.1 Home `/`
1. **Header** (thin): wordmark "Still Waiting" in Fraunces with a tiny paw, plus links "How it works", "Proof", "GitHub".
2. **Hero** (two columns on desktop, stacked on mobile):
   - Left: H1 "Some dogs wait a very long time." Sub: "Paste a shelter's adoption link. The dog introduces itself, and every word is checked against the shelter's own notes."
   - **PasteBox:** a big input (placeholder "https://…/adopt/biscuit") + orange button "Let them speak". Below it: "or try one:" + 3 sample chips that run a real fixture-backed job instantly.
   - Right: one featured **KennelCard** with its live counter ticking, slightly rotated.
3. **"Still waiting" wall:** a masonry or grid of 6 seeded dogs, sorted by days waiting (longest first). Each card shows photo, name, the counter tag, the first kept sentence in Kalam, ❤️ and 🏠 counts. Adopted dogs appear at the end with a ribbon "Adopted 🎉 after 412 days".
4. **How it works:** 3 steps with tiny illustrations: Paste → The dog speaks → We check every word. Include one live example of a struck-through sentence (static).
5. **Footer:** honesty note ("Intros are written by AI from each shelter's own notes. We link to the shelter; adoptions happen there."), partner logos (Convex, Firecrawl, Anchor Browser, Photon, Sentry) as small grey marks, GitHub link.

### 2.2 Live pipeline (inline on Home after paste, or `/new/:jobId`)
- **PipelineSteps:** 5 steps in a vertical list with icons: Visiting the shelter page → Reading the staff notes → Writing in {name}'s voice → Checking every word → Ready.
  - The current step pulses. Done steps get a sage check.
  - If the Anchor fallback runs, a sub-line appears: "That page was shy — trying a real browser…"
- As soon as the name and photo are known, the photo fades in and the counter appears.
- Sentences appear one by one. During "Checking every word", each one either gets its paw (kept) or the red-pen strike plus its reason (removed).
- At the end: a summary chip "5 written · 4 kept · 1 removed" and the button "Open Biscuit's card →" (auto-navigates after 1.5 s).
- Failure state: a friendly message ("We couldn't read that page. Is it a public adoption profile?"), a Retry button and a "Try a sample instead" link.

### 2.3 Dog card `/d/:slug` (the most shared page — make it beautiful)
Mobile-first, a single column on a phone; on desktop the photo is on the left and the card on the right.
1. **Photo:** large, 4:5, `object-fit: cover`, rounded, with lazy blur-up from a tiny placeholder.
2. **Name** in Fraunces 40/64, plus breed · age · sex · weight in ink-soft.
3. **Kennel tag counter:** "**412** days waiting" (orange digits), with "since Nov 8, 2025 · per {Shelter}" below. With no date: "Long stay (per shelter)".
4. **The intro:** kept sentences in Kalam 22–26px, one per line, each with a sage paw button at the end.
   - Tap the paw → **SourcePopover** shows "From {Shelter}'s notes:" with the evidence quoted and highlighted, and a link "See the original listing ↗".
   - Below the intro, a collapsible "What we removed (1)" lists the removed sentences struck through with reasons. This is the trust feature, so keep it visible but quiet.
5. **Facts chips:** Good with kids / cats / dogs, House-trained, Energy. ✓ = yes, ✗ = no, "?" = unknown. "Unknown" is shown honestly in grey, never hidden.
6. **Hear me:** a button using `speechSynthesis` to read the kept sentences, picking a warm voice if one exists. Hide it if the API is unavailable.
7. **ReactionBar** (sticky at the bottom on mobile):
   - ❤️ "{n}" and 🏠 "I could foster ({n})". Optimistic toggle; counts update live (realtime). Tiny confetti paws on the first heart.
   - "Share": Web Share API, falling back to copy link.
   - "Send to group chat": opens instructions for the Photon bot: "Text this link to {bot number/handle} in your group". If S1 isn't live, hide it.
8. **Ask the shelter:** an orange outline button that opens the original listing in a new tab. Next to it, "Copy a message", which copies a polite prefilled inquiry text the user can paste into the shelter's own form.
9. **Adopted state:** the counter tag becomes a sage ribbon "Adopted 🎉 after 412 days". Reactions freeze, and a line says "Thanks to everyone who cheered for Biscuit."
10. **Footer note:** "Written by AI from {Shelter}'s own notes. Photos and notes © {Shelter}."

### 2.4 Proof `/proof` (S3)
- Headline numbers in big tabular digits: listings checked, sentences written, removed, **unsupported claims shipped: 0**.
- A table of removals by rule (evidence_not_found, contradicts_goodWithCats, overclaim, …) with one real example each.
- A "How the check works" explainer with a code-style snippet of the rules, linking to `convex/lib/verify.ts` on GitHub.

### 2.5 404 & empty states
- 404: a sleepy-dog illustration, "This page went for a walk." and a button home.
- Empty wall (should never happen in prod): "No dogs yet — paste a link above."

## 3. Components (in `src/components/`)
`KennelCard`, `DayCounter`, `KennelTag`, `IntroLine`, `PawMark`, `SourcePopover`, `RemovedList`, `FactsChips`, `ReactionBar`, `PasteBox`, `SampleChips`, `PipelineSteps`, `HearMeButton`, `ShareButton`, `AdoptedRibbon`, `Header`, `Footer`, `NoiseBg`.
Each one is small, typed, and has no data fetching except the route containers (`routes/*.tsx`), which own `useQuery`.

## 4. Accessibility & quality bar
- Keyboard: every action is reachable; focus ring 2px `--collar`. The paw popovers are buttons with `aria-expanded`.
- Screen readers: the counter has an `aria-label` like "412 days waiting". A removed sentence is read as "Removed: … Reason: …".
- Images: alt text "{name}, a {breed} at {Shelter}".
- Lighthouse mobile: Performance ≥ 90, Accessibility ≥ 95, Best Practices ≥ 95. Images served at their display width; fonts subset.
- Responsive breakpoints: 360, 768, 1280. Test at 360×740 (iPhone SE-ish) first.
- Use `motion` only where listed. No layout shift (reserve image boxes).
- `<title>` and OpenGraph per dog: "Biscuit — 412 days waiting · Still Waiting".

## 5. Copy voice
- Warm, plain, a little funny. Never guilt-trip ("Will you let him die here?" is banned).
- The product voice is "we". The dog's voice is "I", only in Kalam.
- Numbers are always real. When unknown, say "unknown", "per shelter" or "long stay".
