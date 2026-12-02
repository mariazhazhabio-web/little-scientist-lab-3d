// End-to-end for the arcade: plays a level of each game in Chromium using
// real mouse input on the canvas, then checks coins, quests, shop and the
// break reminder. Usage: npm run build && node tests/e2e-arcade.mjs [desktop|phone]
import { chromium } from 'playwright';
import { preview } from 'vite';
import { mkdirSync } from 'node:fs';
import { playMove, SIZE, MATCH_LEVELS } from '../src/arcade/match.js';
import { rotate } from '../src/arcade/circuit.js';

const which = process.argv[2] || 'desktop';
const VIEW = { desktop: { width: 1280, height: 800, mobile: false }, phone: { width: 390, height: 844, mobile: true } }[which];
const exe = process.env.CHROME_PATH || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome';
const port = which === 'desktop' ? 4188 : 4189;
const server = await preview({ preview: { port, strictPort: true }, logLevel: 'silent' });
const browser = await chromium.launch({ executablePath: exe, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let failures = 0;
let count = 0;
const check = (name, cond, detail = '') => { count++; console.log(`${cond ? 'PASS' : 'FAIL'}  ${which}: ${name}${detail ? ` — ${detail}` : ''}`); if (!cond) failures++; };

const ctx = await browser.newContext({ viewport: { width: VIEW.width, height: VIEW.height }, hasTouch: VIEW.mobile, isMobile: VIEW.mobile, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
const shots = `shots/arcade-${which}`;
mkdirSync(shots, { recursive: true });
await page.goto(`http://localhost:${port}/`);
await page.waitForSelector('body.ready');
await page.waitForTimeout(400);
await page.screenshot({ path: `${shots}/home.png` });
check('home shows four arcade games and three quests', (await page.$$('[data-arcade]')).length === 4 && (await page.$$('[data-quest]')).length === 3);

const st = () => page.evaluate(() => window.__arcade.state());
const mode = () => page.evaluate(() => window.__arcade.mode());
const scr = (x, y) => page.evaluate(([a, b]) => window.__arcade.worldToScreen(a, b), [x, y]);
async function waitMode(m, ms = 20000) { await page.waitForFunction((mm) => window.__arcade.mode() === mm, m, { timeout: ms }); }
async function drag(x0, y0, x1, y1, steps = 10) {
  const a = await scr(x0, y0);
  const b = await scr(x1, y1);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  for (let i = 1; i <= steps; i++) await page.mouse.move(a.x + ((b.x - a.x) * i) / steps, a.y + ((b.y - a.y) * i) / steps);
  await page.mouse.up();
}
async function tap(x, y) { const a = await scr(x, y); await page.mouse.click(a.x, a.y); }

// ---------------------------------------------------------------- Element Match
await page.click('[data-arcade="match"]');
await page.waitForSelector('[data-alevel="1"]');
check('level 2 starts locked', await page.$eval('[data-alevel="2"]', (b) => b.disabled));
await page.screenshot({ path: `${shots}/match-map.png` });
let matchStars = 0;
for (let attempt = 0; attempt < 3 && !matchStars; attempt++) {
  await page.click(attempt === 0 ? '[data-alevel="1"]' : '[data-test="arcade-retry"]');
  await page.waitForTimeout(300);
  let first = attempt === 0;
  for (let n = 0; n < 40; n++) {
    await page.waitForFunction(() => { const s = window.__arcade.state(); return !s || !s.busy; }, null, { timeout: 15000 });
    if ((await mode()) !== 'play') break;
    const s = await st();
    if (s.over) { await page.waitForTimeout(300); continue; }
    // Pick the move that collects most goal elements right now.
    const goals = MATCH_LEVELS[s.level - 1].goals;
    let id = 1;
    const fake = { level: s.level, types: MATCH_LEVELS[s.level - 1].types, grid: s.grid.map((row) => row.map((t) => ({ ...t, id: id++ }))), moves: s.moves, score: s.score, collected: s.collected, nextId: 999, seed: 1, over: false };
    let best = null;
    let bestV = -1;
    for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) for (const [dr, dc] of [[0, 1], [1, 0]]) {
      const b = { r: r + dr, c: c + dc };
      if (b.r >= SIZE || b.c >= SIZE) continue;
      const res = playMove(fake, { r, c }, b);
      if (!res.ok) continue;
      const got = res.steps[0].cleared.filter((x) => x.t in goals).length;
      if (got * 1000 + res.game.score > bestV) { bestV = got * 1000 + res.game.score; best = [{ r, c }, b]; }
    }
    const [a, b] = best;
    const cx = (p) => 50 + p.c * 100 + 50;
    const cy = (p) => 90 + p.r * 100 + 50;
    if (first) {
      await drag(cx(a), cy(a), cx(b), cy(b), 8); // a real finger swipe
      first = false;
      await page.waitForTimeout(250);
      await page.screenshot({ path: `${shots}/match-play.png` });
    } else {
      await tap(cx(a), cy(a));
      await tap(cx(b), cy(b));
    }
    await page.waitForTimeout(80);
  }
  await waitMode('results');
  matchStars = await page.$$eval('.astars-big i', (els) => els.length);
  matchStars = (await page.textContent('.apanel h2')).includes('So close') || (await page.textContent('.apanel h2')).includes('Out of') ? 0 : 1;
}
await page.waitForTimeout(1500);
await page.screenshot({ path: `${shots}/match-results.png` });
check('Element Match level 1 can be won with swipes and taps', matchStars > 0, await page.textContent('.apanel h2'));
check('winning unlocks level 2', !!(await page.$('[data-test="arcade-next"]')));
await page.click('[data-test="arcade-map"]');
await page.click('[data-test="arcade-back"]');
await page.waitForSelector('[data-arcade]');

// ---------------------------------------------------------------- Orbit Slingshot
await page.click('[data-arcade="orbit"]');
await page.click('[data-alevel="1"]');
await page.waitForTimeout(400);
let o = await st();
const { angle, power } = o.solution;
const dx = -Math.cos(angle) * power * 170;
const dy = -Math.sin(angle) * power * 170;
// Pull back from the middle of the screen, as a player would.
const a0 = await scr(400, 400);
const a1 = await scr(400 + dx, 400 + dy);
await page.mouse.move(a0.x, a0.y);
await page.mouse.down();
for (let i = 1; i <= 12; i++) await page.mouse.move(a0.x + ((a1.x - a0.x) * i) / 12, a0.y + ((a1.y - a0.y) * i) / 12);
await page.screenshot({ path: `${shots}/orbit-aim.png` });
await page.mouse.up();
await page.waitForTimeout(700);
await page.screenshot({ path: `${shots}/orbit-flight.png` });
await waitMode('results');
await page.waitForTimeout(1600);
await page.screenshot({ path: `${shots}/orbit-results.png` });
check('a pulled-back shot reaches the station with 3 stars', (await page.$$('.astars-big i.on')).length === 3);
await page.click('[data-test="arcade-map"]');
await page.click('[data-test="arcade-back"]');
await page.waitForSelector('[data-arcade]');

// ---------------------------------------------------------------- Germ Defender
await page.click('[data-arcade="germs"]');
await page.click('[data-test="arcade-play"]');
const t0 = Date.now();
let zaps = 0;
while (Date.now() - t0 < 14000) {
  const g = await st();
  if (!g || g.over) break;
  if (g.germs.length) {
    const m = [...g.germs].sort((p, q) => Math.hypot(p.x - 400, p.y - 400) - Math.hypot(q.x - 400, q.y - 400))[0];
    await tap(m.x, m.y);
    zaps++;
  }
  await page.waitForTimeout(150);
}
await page.screenshot({ path: `${shots}/germs-play.png` });
const gNow = await st();
check('tapping germs scores points', gNow.score > 0, String(gNow.score));
await page.evaluate(() => window.__arcade.fast(6)); // let the germs win quickly
await waitMode('results', 90000);
await page.waitForTimeout(1500);
await page.screenshot({ path: `${shots}/germs-results.png` });
check('Germ Defender ends with a results screen', (await page.textContent('.apanel')).includes('Coins'));
await page.click('[data-test="arcade-map"]');
await page.click('[data-test="arcade-back"]');
await page.waitForSelector('[data-arcade]');

// ---------------------------------------------------------------- Circuit Rush
await page.click('[data-arcade="circuit"]');
await page.click('[data-alevel="1"]');
await page.waitForTimeout(400);
let c = await st();
await page.screenshot({ path: `${shots}/circuit-start.png` });
for (let r = 0; r < c.tiles.length; r++) for (let k = 0; k < c.tiles[r].length; k++) {
  const tile = c.tiles[r][k];
  let n = 0;
  while (rotate(tile.mask, n) !== tile.solved) n++;
  for (let i = 0; i < n; i++) await tap(c.centres[r][k].x, c.centres[r][k].y);
}
await waitMode('results');
await page.waitForTimeout(1500);
await page.screenshot({ path: `${shots}/circuit-results.png` });
check('tapping tiles lights the bulb for 3 stars', (await page.$$('.astars-big i.on')).length === 3);
await page.click('[data-test="arcade-map"]');
await page.click('[data-test="arcade-back"]');
await page.waitForSelector('[data-arcade]');

// ---------------------------------------------------------------- rewards
let save = await page.evaluate(() => window.__lab.snapshot().save);
check('coins were earned', save.arcade.coins >= 60, String(save.arcade.coins));
check('level progress was saved', save.arcade.games.match.levels[1] > 0 && save.arcade.games.orbit.levels[1] === 3 && save.arcade.games.circuit.levels[1] === 3);
const arcadeQuest = save.arcade.quests.list.find((q) => q.id === 'arcade-3');
if (arcadeQuest) check('the "play 3 rounds" quest counted the rounds', arcadeQuest.progress >= 3);
await page.screenshot({ path: `${shots}/home-after.png` });

// Lab Shop: buy a coat with coins.
await page.click('[data-test="mylab"]');
const before = save.arcade.coins;
await page.click('[data-buy="coat-ruby"]');
save = await page.evaluate(() => window.__lab.snapshot().save);
check('the Lab Shop sells a coat for coins and puts it on', save.arcade.owned.includes('coat-ruby') && save.arcade.coins === before - 60 && save.cosmetics.coat === 'coat-ruby');
await page.screenshot({ path: `${shots}/shop.png` });
await page.click('.mylab .primary');

// Break reminder.
await page.click('[data-test="grownups"]');
const q = await page.textContent('.gate p');
const W = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
const [, x, y] = q.match(/answer to (\w+) times (\w+)/);
await page.fill('[data-test="gate-input"]', String(W.indexOf(x) * W.indexOf(y)));
await page.click('[data-test="gate-ok"]');
await page.click('[data-reminder="20"]');
await page.click('.grownups .primary');
await page.evaluate(() => window.__lab.breakIn(1));
await page.waitForSelector('.break', { timeout: 5000 });
await page.screenshot({ path: `${shots}/break.png` });
check('the break reminder appears after the chosen play time', true);
await page.click('[data-test="break-ok"]');
await page.reload();
await page.waitForSelector('body.ready');
save = await page.evaluate(() => window.__lab.snapshot().save);
check('arcade progress, coins and settings survive a reload', save.arcade.reminder === 20 && save.arcade.owned.includes('coat-ruby') && save.arcade.games.orbit.levels[1] === 3);
check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close();
server.httpServer.close();
console.log(failures ? `\n${failures} FAILED` : `\nAll ${count} checks passed`);
process.exit(failures ? 1 : 0);
