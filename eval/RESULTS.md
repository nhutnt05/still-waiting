# Eval results

Run 2026-12-25T15:01:28.532Z · model `claude-opus-5-5` · `npx tsx scripts/eval.ts` (docs/05 §2).

**30 listings · 127 sentences written · 23 removed · 0 unsupported claims shipped**

Without the check: 23 of 127 sentences would have shipped unsupported claims.

Planted false claims (Set B): 30 of 30 caught. Planted true claims: 20 of 20 kept.

Cards that fell back to the facts-only intro: 3. Writer errors: 0.

## Removals by rule

| Rule | Removed | Example |
| --- | ---: | --- |
| Quote isn't in the notes (`evidence_not_found`) | 5 | Bella: “My biggest dilemma is deciding whether I want chicken or peanut butter treats after dinner, so if you'd like to support my treat-loving lifestyle, stop by.” |
| Quote doesn't talk about this (`evidence_unrelated`) | 5 | Oreo: “Give me a little time to warm up, and you'll have a loyal friend who's always nearby.” |
| Goes further than the notes (`overclaim`) | 4 | Bobo: “I'm a bit goofy and super sweet, which makes life more entertaining for everyone around me.” |
| Contradicts the energy level (`contradicts_energy`) | 2 | Daisy: “I'd love to find a calm home where I can nap in sunbeams and keep you company.” |
| Speaks for people it can't (`third_party_claim`) | 2 | Wallet: “I've never met a stranger, human or canine, because I'm one of the most loving and outgoing dogs you'll ever meet.” |
| Contradicts the cats record (`contradicts_goodWithCats`) | 1 | Scented Candle: “I greet everyone with the cutest little happy tappies, and I'd do best as the only dog because I want all your affection for myself.” |
| Contradicts the dogs record (`contradicts_goodWithDogs`) | 1 | Comet: “I live with another dog right now and would be happiest in a home where I have a sibling to snuggle and play with.” |
| Contradicts the kids record (`contradicts_goodWithKids`) | 1 | Rocket: “What I lack in confidence around little ones, I make up for as a champion snuggler.” |
| Contradicts house training (`contradicts_houseTrained`) | 1 | Biscuit: “I'm still figuring out the whole house-training thing, but I do my best when I have a regular schedule to follow.” |
| No quote from the notes (`evidence_missing`) | 1 | Comet: “Hi, I'm Comet, also known as Buddy, and I'm looking for my forever family.” |

## What the numbers mean

- *Written*: sentences the LLM drafted, each with a quote it says backs it up.
- *Removed*: sentences the deterministic verifier (`convex/lib/verify.ts`) rejected.
- *Shipped*: only sentences that passed every rule. A card with fewer than 2 survivors shows a facts-only intro instead.
- The check is deliberately strict: a few removed sentences were true, but their quote didn't cover the topic. Removing a true sentence costs a line; shipping a false one costs a dog's trust.
- *Planted*: hand-written false sentences for the adversarial listings (`tests/fixtures/adversarial/`), run straight through the verifier.
