// Visual check: screenshots of the home screen and every station.
// Usage: node tests/shots.mjs [width] [height] [outdir]
import { chromium } from 'playwright';
import { preview } from 'vite';
import { mkdirSync } from 'node:fs';
import { SOLUTIONS } from './solutions.js';

const [w = 1280, h = 800, out = 'shots'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const server = await preview({ preview: { port: 4183, strictPort: true }, logLevel: 'silent' });
const exe = process.env.CHROME_PATH || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome';
const browser = await chromium.launch({ executablePath: exe, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: +w, height: +h }, hasTouch: true, isMobile: +w < 700 });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.goto('http://localhost:4183/');
await page.waitForSelector('body.ready');
await page.waitForTimeout(800);
await page.screenshot({ path: `${out}/home.png` });
for (const id of ['colour-change', 'density-tower', 'ramps', 'magnets', 'plant-growth', 'water-cycle']) {
  await page.click(`[data-exp="${id}"]`);
  await page.click('[data-test="safe"]');
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${out}/${id}.png` });
  await page.evaluate(() => window.__lab.instant(true));
  for (const a of SOLUTIONS[id]) {
    await page.waitForFunction(() => !window.__lab.snapshot().busy);
    if (a.type === 'drop') { await page.click(`[data-item="${a.item}"]`); await page.click(`[data-target="${a.target}"]`); }
    else await page.click(`[data-control="${a.id}"]`);
  }
  await page.evaluate(() => window.__lab.instant(false));
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/${id}-done.png` });
  await page.waitForSelector('.quiz');
  await page.evaluate(() => { document.querySelector('#modal').hidden = true; });
  await page.click('[data-test="home"]');
  await page.waitForTimeout(200);
}
console.log(errors.length ? `ERRORS:\n${errors.join('\n')}` : 'no page errors');
await browser.close();
server.httpServer.close();
