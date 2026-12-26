# Demo video — 75 seconds (docs/05 §3)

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
