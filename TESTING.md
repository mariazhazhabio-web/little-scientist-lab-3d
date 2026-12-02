# Testing report — Little Scientist Lab 3D v0.1.0

Date: 2 December 2026. Game 02 of the Playvora roadmap.

## Milestone gate

| Gate item | Result |
| --- | --- |
| Playable start to finish on desktop | Pass: all 6 experiments, quizzes and the Master Scientist certificate, in Chromium at 1280×800 |
| Playable start to finish on a phone | Pass: same run at 390×844 with touch emulation |
| Saves and resumes | Pass: reloading mid-experiment shows "Continue" and restores the bench exactly; finished progress survives reload; reset clears it |
| No placeholder text | Pass: every screen, prompt, safety card, quiz and certificate has final copy |
| Tests written and run | Pass: 31 unit tests and 33 browser checks (below) |

## What was run

`npm test` — 31 unit tests, all passing:
- every experiment can be finished using only actions the UI offers, and its state survives a save/load round trip;
- every experiment refuses wrong actions without changing anything and gives a hint;
- the science is right: liquids stack by density whatever the pouring order; cork floats on top, the plastic bead rests on the water layer, the metal nut sinks; steeper ramps are faster (30° on a 1.2 m ramp ≈ 0.83 s); plants with light and water grow green, in the dark tall and pale, without water they wilt; the water cycle only advances in order;
- save data recovers from corrupt or foreign data; best star score is kept; certificates are awarded per science and for all six;
- the Playvora adapter works standalone as a guest, uses the host when present, falls back to the device when the host fails, and never sends analytics.

`npm run build && npm run test:e2e` — 33 checks in a real browser, all passing:
- dragging a bottle on the 3D bench onto a cup pours it;
- tapping slightly beside a bottle still picks it up, then tapping a cup pours it;
- a wrong move is refused with a hint;
- reload mid-experiment → "Continue" → state restored → finish → quiz with one wrong answer scores 2 stars;
- every experiment played through with the tray buttons, 3 stars each, at desktop and phone sizes;
- certificates appear when a science is finished; the Master Scientist certificate after all six; the typed name appears on it and is not in the synced save;
- the parental gate refuses a wrong answer and opens with the right one; reset erases progress, also after reload;
- no JavaScript errors on either run.

Screenshots of every station at the start and when finished were checked by eye at both sizes.

## Not tested

- **Real phones and tablets.** All runs used desktop Chromium with phone emulation and software WebGL. Frame rate, touch feel and battery use on real Android and iOS devices are unknown.
- **Safari and Firefox.** Only Chromium was run.
- **Store builds.** `capacitor.config.json` is in place but no Android or iOS project was generated or compiled (needs the Android SDK, and a Mac for iOS).
- **Inside Playvora.** The adapter was tested against a fake host, not the real Playvora page. It is written to the same contract described in the roadmap but has not been checked against Wingora's adapter code, which this session could not reach.
- **Printing.** The Print button calls the browser's print dialog; the printed page itself was not checked on paper or as PDF.
- **Sound.** Sound effects are generated in code; they were not listened to.
- **Screen readers.** Buttons have labels and the tray mirrors every 3D action, but no screen reader was run.

## Bundle size

Game code 60 KB (22 KB gzipped); Babylon.js 1.6 MB (364 KB gzipped).
