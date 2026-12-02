// End-to-end: plays the real game in Chromium through its own buttons.
// Usage: npm run build && node tests/e2e.mjs [desktop|phone]
// Every one of the 27 levels is played; the desktop run also drags in 3D,
// reloads mid-level, and checks a version 1 save upgrades cleanly.
import { chromium } from 'playwright';
import { preview } from 'vite';
import { mkdirSync } from 'node:fs';
import { EXPERIMENTS } from '../src/data/content.js';
import { SAVE_KEY, snap, idle, press, playThrough, openLevel } from './drive.mjs';
import { nextAction } from './solutions.js';

const which = process.argv[2] || 'desktop';
const VIEW = { desktop: { width: 1280, height: 800, mobile: false }, phone: { width: 390, height: 844, mobile: true } }[which];
const exe = process.env.CHROME_PATH || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome';
const port = which === 'desktop' ? 4184 : 4185;
const server = await preview({ preview: { port, strictPort: true }, logLevel: 'silent' });
const URL = `http://localhost:${port}/`;
const browser = await chromium.launch({ executablePath: exe, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

let failures = 0;
const results = [];
function check(name, cond, detail = '') {
  results.push(`${cond ? 'PASS' : 'FAIL'}  ${which}: ${name}${detail ? ` — ${detail}` : ''}`);
  console.log(results[results.length - 1]);
  if (!cond) failures++;
}

async function answerQuiz(page, id, lv, wrongOn = -1) {
  const quiz = EXPERIMENTS.find((e) => e.id === id).levels[lv - 1].quiz;
  await page.waitForSelector('.quiz', { timeout: 15000 });
  for (let i = 0; i < 3; i++) {
    await page.waitForSelector(`text=Question ${i + 1} of 3`);
    const pick = i === wrongOn ? (quiz[i].answer + 1) % quiz[i].options.length : quiz[i].answer;
    await page.click(`[data-option="${pick}"]`);
    await page.click('[data-test="next"]');
  }
  await page.waitForSelector('.result');
}

const ctx = await browser.newContext({ viewport: { width: VIEW.width, height: VIEW.height }, hasTouch: VIEW.mobile, isMobile: VIEW.mobile, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
const shots = `shots/e2e-${which}`;
mkdirSync(shots, { recursive: true });

// ---------------------------------------------------------------- 0. a version 1 save upgrades
await page.goto(URL);
await page.evaluate(([k]) => localStorage.setItem(k, JSON.stringify({ version: 1, completed: { 'colour-change': { stars: 2 } }, inProgress: null, sound: true })), [SAVE_KEY]);
await page.reload();
await page.waitForSelector('body.ready');
let s = await snap(page);
check('version 1 save upgrades: old stars become level 1', JSON.stringify(s.save.completed) === '{"colour-change":{"1":2}}', JSON.stringify(s.save.completed));
check('…and that unlocks the next chemistry experiment', !(await page.$eval('[data-exp="density-tower"]', (b) => b.classList.contains('locked'))));
await page.evaluate(([k]) => localStorage.removeItem(k), [SAVE_KEY]);
await page.reload();
await page.waitForSelector('body.ready');

// ---------------------------------------------------------------- 1. locks on a fresh save
const locked = await page.$$eval('.exp.locked', (els) => els.map((e) => e.dataset.exp));
check('fresh save: only the first experiment of each science is open', JSON.stringify(locked.sort()) === JSON.stringify(['circuits', 'density-tower', 'food-chain', 'magnets', 'states-of-matter', 'water-cycle'].sort()), locked.join(','));
await page.click('[data-exp="density-tower"]', { force: true });
check('tapping a locked experiment explains how to unlock it', (await page.textContent('#toast')).includes('Colour-Changing Potion'));
await page.click('[data-exp="colour-change"]');
check('level 2 and 3 start locked', await page.$eval('[data-level="2"]', (b) => b.disabled) && await page.$eval('[data-level="3"]', (b) => b.disabled));
await page.screenshot({ path: `${shots}/levels.png` });
await page.click('[data-level="1"]');
await page.click('[data-test="safe"]');
await idle(page);

// ---------------------------------------------------------------- 2. real 3D input (desktop)
if (!VIEW.mobile) {
  const sp = (kind, id) => page.evaluate(([k, i]) => window.__lab.screenPos(k, i), [kind, id]);
  const j = await sp('item', 'juice');
  const c1 = await sp('target', 'cup1');
  await page.mouse.move(j.x, j.y);
  await page.mouse.down();
  for (let i = 1; i <= 12; i++) await page.mouse.move(j.x + ((c1.x - j.x) * i) / 12, j.y + ((c1.y - j.y) * i) / 12);
  await page.mouse.up();
  await idle(page);
  s = await snap(page);
  check('3D drag pours juice into cup 1', s.state.cups[0] === 'purple', JSON.stringify(s.state.cups));
  await page.mouse.click(j.x + 30, j.y + 10); // slightly beside the bottle
  const c2 = await sp('target', 'cup2');
  await page.mouse.click(c2.x, c2.y);
  await idle(page);
  s = await snap(page);
  check('tap beside the bottle, then tap a cup, works', s.state.cups[1] === 'purple', JSON.stringify(s.state.cups));
}

// ---------------------------------------------------------------- 3. wrong move, then reload mid-level
await press(page, { type: 'drop', item: 'vinegar', target: 'cup3' });
await idle(page);
check('a wrong move is refused with a hint', (await page.textContent('#toast')).length > 10);
await page.reload();
await page.waitForSelector('body.ready');
check('home shows Continue after reload', (await page.textContent('[data-exp="colour-change"] .go')) === 'Continue');
await page.click('[data-exp="colour-change"]');
await page.click('[data-level="1"]');
s = await snap(page);
check('the level resumes exactly where it stopped', s.screen === 'lab' && s.level === 1 && s.state.cups.filter((c) => c === 'purple').length === (VIEW.mobile ? 0 : 2));
await page.evaluate(() => window.__lab.instant(true));
await playThrough(page, 'colour-change');
await answerQuiz(page, 'colour-change', 1, 1);
s = await snap(page);
check('quiz with one wrong answer scores 2 stars', s.save.completed['colour-change'][1] === 2);
check('result offers the next level', !!(await page.$('[data-test="next-level"]')));
check('result announces the newly unlocked experiment', (await page.textContent('.result')).includes('Rainbow Density Tower'));
await page.screenshot({ path: `${shots}/result-unlock.png` });

// ---------------------------------------------------------------- 4. level 2 asks a prediction
await page.click('[data-test="next-level"]');
await page.click('[data-test="safe"]');
await idle(page);
for (let n = 0; n < 6 && !(await page.$('#prompt.predict')); n++) {
  s = await snap(page);
  await press(page, nextAction('colour-change', s.state));
  await idle(page);
}
check('level 2 asks for a prediction before testing', !!(await page.$('#prompt.predict')));
await page.evaluate(() => window.__lab.instant(false));
await page.screenshot({ path: `${shots}/predict.png` });
await page.evaluate(() => window.__lab.instant(true));
await playThrough(page, 'colour-change');
await answerQuiz(page, 'colour-change', 2);
await page.click('[data-test="next-level"]');
await page.click('[data-test="safe"]');
await playThrough(page, 'colour-change');
await answerQuiz(page, 'colour-change', 3);
check('all three colour levels done', JSON.stringify((await snap(page)).save.completed['colour-change']) === '{"1":2,"2":3,"3":3}');
await page.click('[data-test="to-lab"]');

// ---------------------------------------------------------------- 5. every other level, in unlock order
let sawRankUp = false;
const order = ['ramps', 'plant-growth', 'density-tower', 'magnets', 'water-cycle', 'states-of-matter', 'circuits', 'food-chain'];
for (const id of order) {
  for (const lv of [1, 2, 3]) {
    try {
      if (await page.$('.certificate')) {
        await page.click('.cert-wrap .ghost');
        await page.click('.certs .primary');
      }
      if (await page.$('[data-test="next-level"]')) {
        await page.click('[data-test="next-level"]');
        await page.click('[data-test="safe"]');
      } else {
        if (await page.$('[data-test="to-lab"]')) await page.click('[data-test="to-lab"]');
        await openLevel(page, id, lv);
      }
      await playThrough(page, id);
      await answerQuiz(page, id, lv);
      if (await page.$('.rank-up')) {
        if (!sawRankUp) await page.screenshot({ path: `${shots}/rank-up.png` });
        sawRankUp = true;
      }
      s = await snap(page);
      check(`${id} level ${lv}: 3 stars`, s.save.completed[id]?.[lv] === 3);
      if (lv === 3 && (await page.$('[data-test="cert-now"]'))) await page.click('[data-test="cert-now"]');
    } catch (e) {
      check(`${id} level ${lv} playthrough`, false, e.message.split('\n')[0]);
      await page.screenshot({ path: `${shots}/${id}-L${lv}-FAILED.png` });
      await page.goto(URL);
      await page.waitForSelector('body.ready');
      await page.evaluate(() => window.__lab.instant(true));
    }
  }
}
check('a rank-up was announced on a results screen', sawRankUp);

// ---------------------------------------------------------------- 6. certificates, ranks, My Lab
if (await page.$('[data-test="to-lab"]')) await page.click('[data-test="to-lab"]');
if (await page.$('.certificate')) {
  await page.click('.cert-wrap .ghost');
  await page.click('.certs .primary');
}
s = await snap(page);
const total = Object.values(s.save.completed).reduce((n, c) => n + Object.values(c).reduce((a, b) => a + b, 0), 0);
check('star total is 80 of 81 (one wrong answer)', total === 80, String(total));
await page.click('[data-test="certs"]');
const certs = await page.$$eval('.cert-list .chip', (els) => els.map((e) => e.textContent));
check('all five certificates earned', ['Chemistry Explorer', 'Physics Explorer', 'Biology & Earth Explorer', 'Master Scientist', 'Lab Legend'].every((c) => certs.includes(c)), certs.join(', '));
await page.click('.cert-list .chip:last-child');
await page.fill('.name-row input', 'Ana');
check('name appears on the certificate', (await page.textContent('.cert-name')) === 'Ana');
check("the child's name is not in the synced save", !JSON.stringify((await snap(page)).save).includes('Ana'));
await page.screenshot({ path: `${shots}/certificate.png` });
await page.click('.cert-wrap .ghost');
await page.click('.certs .primary');

await page.click('[data-test="mylab"]');
check('rank is Professor', (await page.textContent('.rank-head h2')) === 'Professor');
await page.click('[data-cos="coat:gold"]');
await page.click('[data-cos="bench:space"]');
await page.click('[data-cos="gadget:rocket"]');
await page.click('[data-cos="gadget:robot"]');
s = await snap(page);
check('cosmetics are chosen and saved', JSON.stringify(s.save.cosmetics) === JSON.stringify({ coat: 'gold', bench: 'space', gadgets: ['rocket', 'robot'] }), JSON.stringify(s.save.cosmetics));
await page.screenshot({ path: `${shots}/my-lab.png` });
await page.click('.mylab .primary');
await page.waitForTimeout(400);
await page.screenshot({ path: `${shots}/home-professor.png` });
await page.reload();
await page.waitForSelector('body.ready');
check('cosmetics survive a reload', (await snap(page)).save.cosmetics.bench === 'space');

// ---------------------------------------------------------------- 7. parental gate and reset
await page.click('[data-test="grownups"]');
await page.fill('[data-test="gate-input"]', '1');
await page.click('[data-test="gate-ok"]');
check('parental gate rejects a wrong answer', !(await page.$('.grownups')));
const q = await page.textContent('.gate p');
const W = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
const [, a, b] = q.match(/answer to (\w+) times (\w+)/);
await page.fill('[data-test="gate-input"]', String(W.indexOf(a) * W.indexOf(b)));
await page.click('[data-test="gate-ok"]');
check('parental gate opens with the right answer', !!(await page.$('.grownups')));
await page.click('[data-test="reset"]');
await page.click('[data-test="reset"]');
await page.reload();
await page.waitForSelector('body.ready');
s = await snap(page);
check('reset clears progress and cosmetics, also after reload', Object.keys(s.save.completed).length === 0 && s.save.cosmetics.bench === 'blue');
check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));

await browser.close();
server.httpServer.close();
console.log(failures ? `\n${failures} FAILED` : `\nAll ${results.length} checks passed`);
process.exit(failures ? 1 : 0);
