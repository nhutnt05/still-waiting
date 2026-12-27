# Demo video v2: 90 seconds, leading with the shelter scan

Version 1 (75 s, published at https://youtu.be/FV4O32NXII0) is kept below. Version 2 opens with what only Still Waiting does: paste a shelter's page and see who has waited longest. Same recording setup as v1: 1080p, browser zoom 125 %, big cursor, notifications off, clean profile, burned-in captions.

**Before recording**
- The Asheville scan already exists on prod: `/shelter/k575pvv9pts3vdqn594pvf24ds8mwnx0`. Clicking the **Asheville Humane Society** chip within 6 hours of the last scan reuses it (ranked in about 3 s). After 6 hours it scans again (about 3 s to rank, about 45 s for the top three intros). The three dogs' cards already exist, so their intros stay the same either way.
- **Zackie** `/d/zackie-401d-vzb8`: 6 sentences, nothing removed, a clean example of paw marks.
- **Bella** `/d/bella-263d-ug6b`: 1 of 5 sentences removed ("My biggest dilemma is deciding whether I want chicken or peanut butter treats after dinner." The quoted words aren't in the shelter notes). This is the strike shot.
- Say the day count shown on screen. Zackie is at 401 days on 27/12 and adds one each day.
- Phone: the iMessage group with the bot, as in v1. Send Bella's card once before recording.

| Time | Picture | Voice-over / caption |
|---|---|---|
| 0–7 s | Cold open: Zackie's card. The kennel tag counter ticks up and lands on today's number. Slow push-in on the photo. | "Zackie has been waiting **401 days** for a home." _(say the number on screen)_ |
| 7–12 s | Hard cut to a wall of all 48 dogs on Asheville Humane Society's Shelterluv list (their own photos, from the same list the scan reads). Slow scroll. | "He's one of forty-eight dogs on his shelter's list. Nobody scrolls that far." |
| 12–22 s | Still Waiting home page, the "Who has waited longest at your shelter?" box. Paste the Asheville page, or click the chip, and press **Find who's waited longest**. The scanning steps appear. | "So paste the shelter's page. Still Waiting reads its whole list and ranks every dog by the day they arrived." |
| 22–35 s | The ranked page: the heading "these dogs have waited longest", the line "Together, the 12 below have waited 2,275 days". The counters on the top three tick up. Scroll to the list from 4 to 12. | "Here is who's been forgotten longest. Together, these twelve have waited over two thousand days. The three at the top get to introduce themselves." |
| 35–52 s | Click **Read Bella's checked intro**. The sentences appear; the last one is struck in red with its reason. Hold on the reason for 2 s. | "An AI writes in the dog's voice. Then plain code checks every sentence against the shelter's own notes. This one isn't in the notes, so it's removed. The dog can't lie about itself." |
| 52–62 s | Tap a paw mark next to a kept sentence; the popover shows the exact shelter line. | "Every sentence that stays carries a paw. Tap it to see the shelter's own words behind it." |
| 62–77 s | Split screen: phone sends Bella's card into the group, the bot replies, a friend taps ❤️; the heart count goes up live on the laptop. | "Long-stay dogs get found when a friend shares them. Send the card to your group chat, a friend hearts it, and it updates live everywhere." |
| 77–85 s | `/proof`: the headline numbers. | "Tested on thirty listings: twenty-three sentences removed, zero unsupported claims shipped." |
| 85–90 s | End card: app name, `nhutnt05-still-waiting.vercel.app`, logos Convex, Firecrawl, Anchor Browser, Photon, Sentry. | "Still Waiting. Paste your shelter. Built on Convex." |

**Word count:** about 175 words for 90 s, a calm pace. If it runs long, cut the paw tap (52–62 s) first, then the 7–12 s shelter-site scroll.

**Published:** https://youtu.be/WIZpl250GhQ

**Recorded 27/12** as `still-waiting-demo-v2.mp4` (95 s, 1080p, burned-in captions, Windows TTS voice). The shelter's own website showed a blank Shelterluv widget that day, so scene 2 shows a montage of the list's photos instead of the site.

**Fallbacks:** if Bella has been adopted and her page is gone, use the Comet strike from v1. If the shelter page has changed, scan any other Shelterluv shelter's dogs page and use whichever top-three card shows a strike.

---

# Demo video v1 — 75 seconds (docs/05 §3)

Record at 1080p, browser zoom 125 %, big cursor, notifications off, a clean browser profile. Add burned-in captions (the voice-over lines below). Upload to YouTube as unlisted and put the link in the README and the submission form.

Published: https://youtu.be/FV4O32NXII0

**Before recording**
- Rehearse the paste on the dev deployment (`npm run dev`) with the same link, so you know how long it takes and whether a sentence gets struck. Each URL is deduplicated per deployment, so the first paste on prod is the one you film.
- Link for the live paste: an unused real listing such as **Punky** `https://new.shelterluv.com/embed/animal/APSN-A-75960` (the eval struck two of its four sentences). Have backups ready (Corey `ANL-A-82851`, Bobo `HSTB-A-149443`, both struck once for overclaiming) in case the dog has been adopted. The home page's sample chips (Scented Candle, Comet, Wallet) are also good fallbacks: they replay a saved listing through the real writer and check in a few seconds. A pasted link takes about 30 s, so cut the waiting in editing.
- If the fresh paste happens to strike nothing, film the strike on **Comet** (`/d/` page, open "What we removed (1)" to show the `always` overclaim), which is already on prod.
- Phone: an iMessage group with a friend and the Still Waiting bot. Send the card into it once before recording to confirm the bot answers.
- Check today's number on Brody's card for the cold open and say that exact number.

| Time | Picture | Voice-over / caption |
|---|---|---|
| 0–8 s | Cold open, full screen: Brody's card (`/d/brody-1398d-mp3v`). The kennel tag counter ticks up and lands on today's number. Slow push-in on the photo. | "Brody has been waiting **1,3xx days** for a home." _(say the number on screen)_ |
| 8–14 s | Home page. Paste the Punky link into the box, press **Let them speak**. | "Paste any shelter adoption page." |
| 14–25 s | The pipeline page: fetching → reading → writing → checking. Sentences appear one by one; one turns red and gets struck through, with its reason under it. Hold on the reason for 2 s. | "An AI writes the dog's intro. Then plain code checks every sentence against the shelter's own notes. This one goes further than the notes, so it's removed." |
| 25–40 s | The finished card. Tap a paw mark next to a sentence; the popover shows the exact line from the shelter notes. Tap a second one. | "Every sentence that survives carries a paw. Tap it, and you see the exact words from the shelter behind it. The dog speaks, and it can't lie about itself." |
| 40–60 s | Split screen: phone on the left, laptop with the same card on the right. On the phone, send the card link into the group; the bot replies with the card. The friend taps ❤️. On the laptop the heart count goes up live. | "Long-stay dogs don't get found by browsing. They get found when a friend shares them. Send the card to your group chat, a friend hearts it, and the card updates live, everywhere." |
| 60–70 s | The `/proof` page: the headline numbers, then scroll to the removals by rule. | "We tested it on thirty listings: a hundred twenty-seven sentences, twenty-three removed, zero unsupported claims shipped." |
| 70–75 s | End card: the app name, the URL `nhutnt05-still-waiting.vercel.app`, and the logos: Convex, Firecrawl, Anchor Browser, Photon, Sentry. | "Still Waiting. Built on Convex." |

**Word count:** about 150 words of voice-over for 75 s, a calm pace. If it runs long, cut the second paw tap first, then shorten the 40–60 s line to its last sentence.

## README GIF (the signature moment)

1. Install ScreenToGif (`winget install NickeManarin.ScreenToGif`) or use any screen recorder plus an MP4 → GIF converter.
2. Browser window at 1000 × 700, zoom 110 %. Record only the card area.
3. Capture 8–12 s on the pipeline page: the last sentences writing in, one struck through in red with its reason, then a paw tap opening its source quote.
4. Export at 12–15 fps, 800 px wide, under 8 MB, and save as `docs/demo.gif` (the README already points there).
