# Little Scientist Lab 3D

Game 02 of the Playvora roadmap, by ZC Smart Digital. Six hands-on science experiments for children, on a 3D lab bench.

**Play:** https://mariazhazhabio-web.github.io/little-scientist-lab-3d/

Every push to `main` runs the unit tests, builds the game and publishes it to GitHub Pages (`.github/workflows/deploy.yml`).

| Science | Experiment | What it teaches |
| --- | --- | --- |
| Chemistry | Colour-Changing Potion | Acids and bases with red cabbage indicator |
| Chemistry | Rainbow Density Tower | Density: why liquids and objects float or sink |
| Physics | Racing Ramps | Gravity, slope and fair tests |
| Physics | Magnet Detective | Which materials are magnetic |
| Biology & Earth | Sprout Detective | What plants need: light and water |
| Biology & Earth | Journey of a Raindrop | The water cycle |

Each experiment opens with a safety card, guides the child step by step, and ends with a 3-question quiz worth up to 3 stars. Finishing both experiments in a science earns a printable certificate; finishing all six earns Master Scientist.

Kids' title rules: no ads, no accounts, no tracking, no purchases. A grown-ups area behind a parental gate holds sound, privacy information and progress reset.

## Run

```sh
npm install
npm run dev        # play at http://localhost:5173
npm test           # unit tests
npm run build
npm run test:e2e   # plays the whole game in Chromium (set CHROME_PATH if needed)
```

## Layout

- `src/logic/` — experiment rules and save data. Pure functions, no 3D, fully unit-tested.
- `src/data/content.js` — all lesson text: summaries, safety cards, quizzes.
- `src/scene/` — Babylon.js lab room, the six stations, and touch/mouse input.
- `src/platform/playvora.js` — the only code that talks to Playvora; falls back to the device when Playvora is absent.
- `public/playvora.json` — Playvora catalogue manifest.
- `capacitor.config.json` — for Android and iOS builds (`npm run cap:sync` after adding the platforms).

## Before store release

- Check the adapter against Wingora's Playvora adapter and align the method names if they differ.
- Run on a real Android phone and iPhone; see `TESTING.md` for everything not yet tested.
- Search the title in the stores and trademark registers (roadmap risk table).
