# Little Scientist Lab 3D

Game 02 of the Playvora roadmap, by ZC Smart Digital. Hands-on science on a 3D lab bench, for kids and the grown-ups playing with them.

**Play:** https://mariazhazhabio-web.github.io/little-scientist-lab-3d/

Every push to `main` runs the unit tests, builds the game and publishes it to GitHub Pages (`.github/workflows/deploy.yml`).

## What is in it (v0.3.0)

**Nine experiments, three levels each (27 levels).** Experiments unlock one after another within each science; levels unlock in order.

| Science | Experiment | Level 1 · Explore | Level 2 · Predict | Level 3 · Challenge |
| --- | --- | --- | --- | --- |
| Chemistry | Colour-Changing Potion | Cabbage Colours | Kitchen Detective | Mystery Bottles |
| Chemistry | Rainbow Density Tower | Stack the Rainbow | Guess the Layers | Water in the Middle |
| Chemistry | Ice, Water, Steam | Melt and Boil | Temperature Guesser | Freeze It |
| Physics | Racing Ramps | Steep or Gentle | Three Angle Test | One-Second Challenge |
| Physics | Magnet Detective | Sticks or Not | Metal or Magnetic | Through the Wall |
| Physics | Light It Up | Close the Loop | Conductor Tester | Two Bulbs |
| Biology & Earth | Sprout Detective | Light and Water | Too Much Water | Follow the Light |
| Biology & Earth | Journey of a Raindrop | Round and Round | No Hints | Snow on the Mountain |
| Biology & Earth | Who Eats Whom? | Meadow Chain | Ocean Chain | Missing Link |

Every level opens with a safety card and ends with its own 3-question quiz (up to 3 stars). Level 2 asks the child to predict before testing and says whether the prediction was right.

**Rank ladder.** Stars (81 in total) raise the lab rank: Lab Helper → Lab Assistant → Junior Scientist → Scientist → Senior Scientist → Professor. Each rank unlocks lab coat colours, bench colours and gadgets for the lab shelf, chosen in **My Lab**.

**Play & discover** (free play for kids and adults):
- **Potion Mixer:** mix up to three of seven kitchen ingredients and find all 10 reactions, from Pink Potion to Foam Volcano.
- **Rocket Launch:** choose fuel, fins, nose and angle; launch; chase bronze, silver and gold. Only one design reaches gold.
- **Family Quiz Duel:** two players on one device take turns against a 15-second timer; each picks kid or grown-up questions (81 kid, 30 grown-up).
- **Daily Mystery:** one science puzzle a day, with a streak counter.
- **Sticker Book:** 36 stickers from levels and activities.

**Certificates:** one per science, Master Scientist (every experiment) and Lab Legend (all 27 levels), printable with a name that stays on the device.

Kids' title rules: no ads, no accounts, no tracking, no purchases. Duel names are never saved. A grown-ups area behind a parental gate holds sound, privacy information and progress reset.

## Run

```sh
npm install
npm run dev        # play at http://localhost:5173
npm test           # unit tests
npm run build
npm run test:e2e   # plays every level and activity in Chromium, desktop and phone (set CHROME_PATH if needed)
```

## Layout

- `src/logic/experiments.js` — the nine experiments × three levels. Pure functions, fully unit-tested.
- `src/logic/activities.js` — Potion Mixer, Rocket Launch, Quiz Duel, Daily Mystery, Sticker Book.
- `src/logic/progress.js` — save data (version 2, upgrades version 1 saves), unlocks, ranks, cosmetics, certificates.
- `src/data/content.js` — all lesson text: summaries, safety cards, level goals, 81 quiz questions.
- `src/scene/` — Babylon.js lab room and stations (`stations.js`, `stations-new.js`, `stations-fun.js`), touch/mouse input.
- `src/platform/playvora.js` — the only code that talks to Playvora; falls back to the device when Playvora is absent.
- `tests/solutions.js` — a solver that knows the right move in any level; used by unit and browser tests.
- `public/playvora.json` — Playvora catalogue manifest.

## Before store release

- Check the adapter against Wingora's Playvora adapter and align the method names if they differ.
- Run on a real Android phone and iPhone; see `TESTING.md` for everything not yet tested.
- Search the title in the stores and trademark registers (roadmap risk table).
