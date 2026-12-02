# Testing report — Little Scientist Lab 3D v0.4.0

Date: 2 December 2026. Game 02 of the Playvora roadmap.

v0.4.0 adds the **Arcade**: Element Match (15 levels), Orbit Slingshot (12 levels), Germ Defender (endless waves) and Circuit Rush (15 levels), with Lab Coins, three daily quests, a cosmetic Lab Shop and an optional break reminder for parents. Everything from v0.3.0 (9 experiments × 3 levels, ranks, activities) is unchanged and retested.

## Milestone gate

| Gate item | Result |
| --- | --- |
| Playable start to finish on desktop | Pass: all 27 lab levels, all activities, and a level of each arcade game played through in Chromium at 1280×800 |
| Playable start to finish on a phone | Pass: the same at 390×844 with touch emulation |
| Saves and resumes | Pass: lab, activity and arcade progress, coins, purchases and settings survive reload; older saves upgrade |
| No placeholder text | Pass |
| Tests written and run | Pass: 126 unit tests and 162 browser checks |

## What was run

`npm test` — 126 unit tests, all passing. New for the arcade:
- **Element Match:** boards start with no matches and at least one move; failed swaps cost nothing; every move clears, scores, refills with no holes and never leaves a dead board; 4/5-in-a-row specials; a goal-seeking player wins every one of the 15 levels.
- **Orbit Slingshot:** all 12 levels have a recorded 3-star shot; nearby shots still dock; aiming straight at the station never gives 3 stars; the aiming guide follows the real path; wormhole levels need the wormhole.
- **Germ Defender:** waves grow and speed up; an undefended cell loses; armour takes two hits; splitters split; misses break the combo; a simulated player tapping 3 times a second clears 5+ waves.
- **Circuit Rush:** every level and seed starts unsolved and its built-in solution lights every bulb; the clock runs out.
- **Rewards:** coin amounts; levels unlock only after a clear; three different daily quests, stable all day; claiming once with an all-three bonus; a new day resets quests without penalty; the shop takes coins once and unlocks the item; corrupt arcade save data is cleaned.

Level difficulty was tuned before testing. Element Match was simulated with a careless player and a careful one; Orbit Slingshot levels came from a solver that only kept layouts with a robust 3-star shot.

Browser runs in Chromium, all passing:
- `e2e.mjs desktop` (51) and `phone` (49): every one of the 27 lab levels and the v0.3 features (rerun on desktop for this release; the phone run is from v0.3.0, before the arcade was added).
- `e2e-fun.mjs desktop` and `phone` (17 each): Potion Mixer, Rocket Launch, Daily Mystery, Quiz Duel, Sticker Book.
- `e2e-arcade.mjs desktop` and `phone` (14 each): a real swipe and taps win Element Match level 1 and unlock level 2; a real pull-back shot docks in Orbit Slingshot level 1 with 3 stars; tapping germs scores and the round ends with results; tapping tiles lights Circuit Rush level 1 for 3 stars; coins are earned and saved; the Lab Shop sells a coat and puts it on; the break reminder appears; everything survives reload; no errors.

Screenshots of every game, the home screen and the shop were checked by eye at both sizes. That review found and fixed: the arcade overlay missing its styles, the top bar unclickable under menus, and the top bar covering the top of the playfield.

## Not tested

- **Real phones and tablets**, Safari and Firefox. On a portrait phone the square playfield is about 390 px wide, so Germ Defender's germs are small; touch is forgiving, but this needs a real-device check.
- **Later arcade levels in the browser.** Element Match and Orbit Slingshot levels 2+ and Circuit Rush 2+ were verified by the unit-test solvers, not played on screen.
- **Long sessions:** frame rate over many minutes, and the break reminder over a real 20 minutes (it was triggered with a test hook).
- **Store builds**, **inside Playvora**, **printing**, **sound** and **screen readers**, as before.

## Bundle size

Game code 225 KB (80 KB gzipped); Babylon.js 1.6 MB (364 KB gzipped).
