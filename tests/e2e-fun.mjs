// End-to-end for the fun activities: Potion Mixer, Rocket Launch,
// Daily Mystery, Family Quiz Duel and the Sticker Book.
// Usage: npm run build && node tests/e2e-fun.mjs [desktop|phone]
import { chromium } from 'playwright';
import { preview } from 'vite';
import { mkdirSync } from 'node:fs';
import { REACTIONS, mysteryFor, dayKey, GROWNUP_QUESTIONS, KID_QUESTIONS } from '../src/logic/activities.js';
import { snap, idle, press } from './drive.mjs';

const which = process.argv[2] || 'desktop';
const VIEW = { desktop: { width: 1280, height: 800, mobile: false }, phone: { width: 390, height: 844, mobile: true } }[which];
const exe = process.env.CHROME_PATH || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome';
const port = which === 'desktop' ? 4186 : 4187;
const server = await preview({ preview: { port, strictPort: true }, logLevel: 'silent' });
const URL = `http://localhost:${port}/`;
const browser = await chromium.launch({ executablePath: exe, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

let failures = 0;
let count = 0;
function check(name, cond, detail = '') {
  count++;
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${which}: ${name}${detail ? ` — ${detail}` : ''}`);
  if (!cond) failures++;
}

const ctx = await browser.newContext({ viewport: { width: VIEW.width, height: VIEW.height }, hasTouch: VIEW.mobile, isMobile: VIEW.mobile, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
const shots = `shots/fun-${which}`;
mkdirSync(shots, { recursive: true });
await page.goto(URL);
await page.waitForSelector('body.ready');
await page.waitForTimeout(500);
await page.screenshot({ path: `${shots}/home.png` });
const cards = await page.$$eval('[data-fun]', (els) => els.map((e) => e.dataset.fun));
check('home shows five activities', cards.join() === 'potion-mixer,rocket-launch,duel,daily,stickers', cards.join());

// ---------------------------------------------------------------- Potion Mixer
await page.click('[data-fun="potion-mixer"]');
await page.click('[data-test="safe"]');
await idle(page);
await page.screenshot({ path: `${shots}/potion-start.png` });
let first = true;
for (const r of REACTIONS) {
  let s = await snap(page);
  if (s.state.pot.length) await press(page, { type: 'control', id: 'empty' });
  for (const i of r.needs[0]) {
    await idle(page);
    await press(page, { type: 'drop', item: i, target: 'cauldron' });
  }
  await idle(page);
  if (first && r.id === 'volcano') {
    await page.screenshot({ path: `${shots}/potion-volcano.png` });
    await page.evaluate(() => window.__lab.instant(true));
    first = false;
  }
}
await page.evaluate(() => window.__lab.instant(false));
await page.waitForTimeout(400);
let s = await snap(page);
check('all ten potions discovered', s.state.found.length === REACTIONS.length && s.save.activities.potions.length === REACTIONS.length, String(s.state.found.length));
await page.screenshot({ path: `${shots}/potion-all.png` });
await page.click('[data-test="home"]');

// ---------------------------------------------------------------- Rocket Launch
await page.click('[data-fun="rocket-launch"]');
await page.click('[data-test="safe"]');
await idle(page);
await press(page, { type: 'control', id: 'launch' });
await idle(page);
s = await snap(page);
check('a basic rocket flies, but low', s.state.last > 0 && s.state.last < 25, String(s.state.last));
for (const id of ['fuel-3', 'fins-4', 'nose-pointy', 'angle-0']) {
  await press(page, { type: 'control', id });
  await idle(page);
}
await page.screenshot({ path: `${shots}/rocket-design.png` });
await press(page, { type: 'control', id: 'launch' });
await page.waitForTimeout(1300);
await page.screenshot({ path: `${shots}/rocket-flight.png` });
await idle(page);
s = await snap(page);
check('the perfect design wins gold and is saved', s.state.best >= 68 && s.save.activities.rocketBest >= 68, String(s.state.best));
check('the toast names the medal', (await page.textContent('#toast')).includes('Gold'));
await page.click('[data-test="home"]');

// ---------------------------------------------------------------- Daily Mystery
await page.click('[data-fun="daily"]');
const m = mysteryFor(dayKey());
check('today’s mystery is shown', (await page.textContent('.daily h2')) === m.q);
await page.click(`[data-option="${m.answer}"]`);
await page.waitForTimeout(300);
s = await snap(page);
check('answering records the streak', s.save.activities.daily.streak === 1 && s.save.activities.daily.solved === 1);
await page.screenshot({ path: `${shots}/daily.png` });
await page.click('.daily .primary');
check('home says it was solved today', (await page.textContent('[data-fun="daily"]')).includes('Solved today'));
await page.click('[data-fun="daily"]');
check('a second visit cannot answer again', await page.$eval('[data-option="0"]', (b) => b.disabled));
await page.click('.daily .primary');

// ---------------------------------------------------------------- Family Quiz Duel
await page.click('[data-fun="duel"]');
await page.fill('[data-test="p0-name"]', 'Mia');
await page.fill('[data-test="p1-name"]', 'Dad');
await page.click('[data-test="duel-start"]');
let turns = 0;
while (turns < 20) {
  if (await page.$('.duel-end')) break;
  const who = await page.textContent('.pass h2');
  await page.click('[data-test="duel-ready"]');
  const q = await page.textContent('.duel h2');
  const bank = who.includes('Dad') ? GROWNUP_QUESTIONS : KID_QUESTIONS;
  const item = bank.find((x) => x.q === q);
  if (turns === 0) await page.screenshot({ path: `${shots}/duel-question.png` });
  // Mia answers right, Dad answers wrong.
  await page.click(`[data-option="${who.includes('Mia') ? item.answer : (item.answer + 1) % item.options.length}"]`);
  await page.click('[data-test="duel-next"]');
  turns++;
}
check('the duel alternates ten turns', turns === 10, String(turns));
check('the winner is announced by name', (await page.textContent('.duel-end h2')) === 'Mia wins!');
await page.screenshot({ path: `${shots}/duel-end.png` });
s = await snap(page);
check('a win is counted, and the names are not saved', s.save.activities.duelWins === 1 && !JSON.stringify(s.save).includes('Mia'));
await page.click('.duel-end .ghost');

// ---------------------------------------------------------------- Sticker Book
await page.click('[data-fun="stickers"]');
const got = await page.$$eval('.sticker.got', (els) => els.map((e) => e.dataset.sticker));
check('activity stickers are in the book', ['potion-5', 'potion-all', 'rocket-bronze', 'rocket-silver', 'rocket-gold', 'duel', 'daily-1'].every((x) => got.includes(x)), got.join(','));
await page.click('[data-sticker="rocket-gold"]');
check('tapping a sticker shows its fact', (await page.textContent('.sticker-detail')).includes('Rocket Scientist'));
await page.click('[data-sticker="daily-7"]');
check('a locked sticker says how to earn it', (await page.textContent('.sticker-detail')).includes('7 days'));
await page.screenshot({ path: `${shots}/stickers.png` });
await page.click('.stickers .primary');

// ---------------------------------------------------------------- persistence
await page.reload();
await page.waitForSelector('body.ready');
s = await snap(page);
check('activity progress survives a reload', s.save.activities.potions.length === REACTIONS.length && s.save.activities.rocketBest >= 68 && s.save.activities.duelWins === 1);
check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));

await browser.close();
server.httpServer.close();
console.log(failures ? `\n${failures} FAILED` : `\nAll ${count} checks passed`);
process.exit(failures ? 1 : 0);
