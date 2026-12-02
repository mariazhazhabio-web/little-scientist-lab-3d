# Testing report — Little Scientist Lab 3D v0.3.0

Date: 2 December 2026. Game 02 of the Playvora roadmap.

v0.3.0 adds three levels to every experiment, three new experiments (9 in total, 27 levels), unlocks, a rank ladder with lab cosmetics, and five activities: Potion Mixer, Rocket Launch, Family Quiz Duel, Daily Mystery and Sticker Book.

## Milestone gate

| Gate item | Result |
| --- | --- |
| Playable start to finish on desktop | Pass: all 27 levels, every quiz, all 5 certificates and every activity, in Chromium at 1280×800 |
| Playable start to finish on a phone | Pass: the same at 390×844 with touch emulation |
| Saves and resumes | Pass: mid-level reload resumes exactly; levels, ranks, cosmetics and activity progress survive reload; version 1 saves upgrade; reset clears everything |
| No placeholder text | Pass: every level, quiz, activity and screen has final copy |
| Tests written and run | Pass: 101 unit tests and 133 browser checks (below) |

## What was run

`npm test` — 101 unit tests, all passing:
- every one of the 27 levels can be finished using only actions the interface offers, survives a save/load round trip at every step, and refuses nonsense without changing state;
- every level 2 asks a prediction first and says afterwards whether it was right;
- the science is right: density order, where objects float, ramp times (20° ≈ 1.0 s for the challenge), plant growth with light, dark, dry, flooded and side light, phases of water, circuits that need a complete loop, food chains in order, snow below freezing;
- level 3 challenges: mystery bottles are shuffled each play; the density challenge must be emptied and rebuilt when wrong; the ramp challenge says too fast or too slow;
- saves: corrupt data recovers, version 1 saves upgrade (old stars become level 1), unlock order, certificates, ranks, locked cosmetics are removed on load;
- activities: all 10 potions reachable with unique recipes; exactly one rocket design reaches gold; duel turns alternate with speed points and no repeated questions; daily mystery is stable for a day, streaks count consecutive days across month and year ends; 36 stickers earned from the right milestones.

`npm run build && npm run test:e2e` — browser runs in Chromium, all passing:
- `e2e.mjs desktop` (50 checks) and `e2e.mjs phone` (49): version 1 save upgrade; locks on a fresh save; 3D drag and forgiving taps (desktop); wrong move refused; reload mid-level resumes; quiz scoring; next-level button; unlock announcements; level 2 prediction; **all 27 levels played through the real buttons**; rank-up shown; 80/81 stars; all five certificates; name on certificate but not in the synced save; Professor rank; cosmetics chosen and kept after reload; parental gate; reset; no JavaScript errors.
- `e2e-fun.mjs desktop` and `phone` (17 checks each): all 10 potions discovered; rocket gold with the right design and saved; daily mystery answered once per day with streak; a full 10-turn duel with the winner named and names not saved; activity stickers in the book with facts and unlock hints; progress kept after reload; no errors.

Screenshots of every level at start and finish, and of every activity, were checked by eye at both sizes. That review found and fixed: a dark box appearing in Sprout Detective level 2, overlapping food-chain labels, the gadget shelf crowding tall experiments (gadgets now show on the home screen), the rocket tray staying visible after leaving, messages covering the tray, and colour variables (science colours, lab coat colour, confetti) that had never been applied.

## Not tested

- **Real phones and tablets.** All runs used desktop Chromium with phone emulation and software WebGL. Frame rate, touch feel and battery use on real devices are unknown.
- **Safari and Firefox.** Only Chromium was run.
- **Store builds.** `capacitor.config.json` is in place; no Android or iOS project was compiled.
- **Inside Playvora.** The adapter was tested against a fake host, not the real Playvora page or Wingora's adapter code.
- **Printing** and **sound** were not checked by eye or ear.
- **Screen readers.** Buttons are labelled and the tray mirrors every 3D action, but no screen reader was run.
- **The Daily Mystery over real days.** Day changes were tested in unit tests with fixed dates, not by waiting a day.

## Bundle size

Game code 160 KB (57 KB gzipped); Babylon.js 1.6 MB (364 KB gzipped).
