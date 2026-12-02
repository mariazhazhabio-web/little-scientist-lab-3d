// Visual check: every station at the start and the end of chosen levels.
// Usage: node tests/shots.mjs [width] [height] [outdir] [levels e.g. 1,2,3]
import { chromium } from 'playwright';
import { preview } from 'vite';
import { mkdirSync } from 'node:fs';
import { SAVE_KEY, openLevel, playThrough, seededSave } from './drive.mjs';

const [w = 1280, h = 800, out = 'shots', lvArg = '1,2,3'] = process.argv.slice(2);
const levels = lvArg.split(',').map(Number);
mkdirSync(out, { recursive: true });
const server = await preview({ preview: { port: 4183, strictPort: true }, logLevel: 'silent' });
const exe = process.env.CHROME_PATH || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome';
const browser = await chromium.launch({ executablePath: exe, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: +w, height: +h }, hasTouch: true, isMobile: +w < 700 });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.addInitScript(([k, v]) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, v); sessionStorage.setItem('seeded', '1'); } }, [SAVE_KEY, JSON.stringify(seededSave([1, 2, 3], 3, { cosmetics: { coat: 'gold', bench: 'wood', gadgets: ['microscope', 'globe', 'telescope', 'robot', 'rocket'] } }))]);
await page.goto('http://localhost:4183/');
await page.waitForSelector('body.ready');
await page.waitForTimeout(800);
await page.screenshot({ path: `${out}/home.png` });
const ids = ['colour-change', 'density-tower', 'states-of-matter', 'ramps', 'magnets', 'circuits', 'plant-growth', 'water-cycle', 'food-chain'];
for (const id of ids) {
  for (const lv of levels) {
    await openLevel(page, id, lv);
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${out}/${id}-L${lv}.png` });
    await page.evaluate(() => window.__lab.instant(true));
    await playThrough(page, id);
    await page.evaluate(() => window.__lab.instant(false));
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${out}/${id}-L${lv}-done.png` });
    await page.waitForSelector('.quiz', { timeout: 10000 });
    await page.evaluate(() => { document.querySelector('#modal').hidden = true; });
    await page.click('[data-test="home"]');
  }
}
console.log(errors.length ? `ERRORS:\n${errors.join('\n')}` : 'no page errors');
await browser.close();
server.httpServer.close();
