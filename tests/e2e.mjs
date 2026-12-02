// End-to-end: plays the real game in Chromium, at desktop and phone sizes.
// Usage: npm run build && node tests/e2e.mjs
import { chromium } from 'playwright';
import { preview } from 'vite';
import { mkdirSync } from 'node:fs';
import { SOLUTIONS } from './solutions.js';
import { EXPERIMENTS } from '../src/data/content.js';

const exe = process.env.CHROME_PATH || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome';
const server = await preview({ preview: { port: 4184, strictPort: true }, logLevel: 'silent' });
const URL = 'http://localhost:4184/';
const browser = await chromium.launch({ executablePath: exe, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

let failures = 0;
const results = [];
function check(name, cond, detail = '') {
  results.push(`${cond ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
  if (!cond) failures++;
}

const snap = (page) => page.evaluate(() => window.__lab.snapshot());
async function idle(page) {
  await page.waitForFunction(() => !window.__lab.snapshot().busy, null, { timeout: 20000 });
}

async function doAction(page, a) {
  await idle(page);
  if (a.type === 'drop') {
    await page.click(`[data-item="${a.item}"]`);
    await page.click(`[data-target="${a.target}"]`);
  } else {
    await page.click(`[data-control="${a.id}"]`);
  }
  await idle(page);
}

async function answerQuiz(page, id, wrongOn = -1) {
  const quiz = EXPERIMENTS.find((e) => e.id === id).quiz;
  try {
    await page.waitForSelector('.quiz', { timeout: 10000 });
  } catch (e) {
    const s = await snap(page);
    throw new Error(`no quiz for ${id}: screen=${s.screen} state=${JSON.stringify(s.state)} toast=${await page.textContent('#toast')}`);
  }
  for (let i = 0; i < 3; i++) {
    await page.waitForSelector(`text=Question ${i + 1} of 3`);
    const pick = i === wrongOn ? (quiz[i].answer + 1) % quiz[i].options.length : quiz[i].answer;
    await page.click(`[data-option="${pick}"]`);
    await page.click('[data-test="next"]');
  }
  await page.waitForSelector('.result');
}

async function playExperiment(page, id, { wrongOn = -1 } = {}) {
  await page.click(`[data-exp="${id}"]`);
  await page.click('[data-test="safe"]');
  for (const a of SOLUTIONS[id]) await doAction(page, a);
  await answerQuiz(page, id, wrongOn);
}

async function run(label, viewport, isMobile) {
  const ctx = await browser.newContext({ viewport, hasTouch: isMobile, isMobile, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  const shots = `shots/${label}`;
  mkdirSync(shots, { recursive: true });
  await page.goto(URL);
  await page.waitForSelector('body.ready');

  // 1. Real 3D drag: drag the juice bottle onto cup 1 with the pointer (desktop only).
  if (!isMobile) {
    await page.click('[data-exp="colour-change"]');
    await page.click('[data-test="safe"]');
    await page.waitForTimeout(500);
    const sp = (kind, id) => page.evaluate(([k, i]) => window.__lab.screenPos(k, i), [kind, id]);
    const j = await sp('item', 'juice');
    const c1 = await sp('target', 'cup1');
    const pos = { ax: j.x, ay: j.y, bx: c1.x, by: c1.y };
    await page.mouse.move(pos.ax, pos.ay);
    await page.mouse.down();
    for (let i = 1; i <= 12; i++) await page.mouse.move(pos.ax + ((pos.bx - pos.ax) * i) / 12, pos.ay + ((pos.by - pos.ay) * i) / 12);
    await page.screenshot({ path: `${shots}/drag-in-progress.png` });
    await page.mouse.up();
    await idle(page);
    let s = await snap(page);
    check(`${label}: 3D drag pours juice into cup 1`, s.state.cups[0] === 'purple', JSON.stringify(s.state.cups));

    // 2. Tap-to-select then tap target in 3D: juice → cup 2.
    await page.mouse.click(pos.ax + 30, pos.ay + 10); // slightly off the bottle
    const cup2 = await sp('target', 'cup2');
    await page.mouse.click(cup2.x, cup2.y);
    await idle(page);
    s = await snap(page);
    check(`${label}: tap bottle then tap cup works`, s.state.cups[1] === 'purple', JSON.stringify(s.state.cups));

    // 3. A wrong move is refused with a message and changes nothing.
    await page.click('[data-item="vinegar"]');
    await page.click('[data-target="cup3"]');
    await idle(page);
    const toast = await page.textContent('#toast');
    s = await snap(page);
    check(`${label}: wrong move refused with a hint`, s.state.cups[2] === 'empty' && toast.length > 10, toast);

    // 4. Resume: reload mid-experiment and continue where we stopped.
    await page.reload();
    await page.waitForSelector('body.ready');
    const cont = await page.textContent('[data-exp="colour-change"] .go');
    check(`${label}: home shows Continue after reload`, cont === 'Continue', cont);
    await page.click('[data-exp="colour-change"]');
    s = await snap(page);
    check(`${label}: resumed state kept both full cups`, s.screen === 'lab' && s.state.cups[0] === 'purple' && s.state.cups[1] === 'purple');
    for (const a of SOLUTIONS['colour-change'].slice(2)) await doAction(page, a);
    await page.screenshot({ path: `${shots}/colour-change-done.png` });
    await answerQuiz(page, 'colour-change', 1); // one wrong answer → 2 stars
    s = await snap(page);
    check(`${label}: quiz scored 2 of 3`, s.save.completed['colour-change']?.stars === 2, JSON.stringify(s.save.completed));
    await page.click('[data-test="to-lab"]');
  }

  // Speed up the rest: animations still run their code paths but finish instantly.
  await page.evaluate(() => window.__lab.instant(true));
  const order = isMobile ? ['colour-change', 'density-tower', 'ramps', 'magnets', 'plant-growth', 'water-cycle'] : ['density-tower', 'ramps', 'magnets', 'plant-growth', 'water-cycle'];
  for (const id of order) {
    try {
      await playExperiment(page, id);
      if (id !== 'water-cycle') {
        await page.screenshot({ path: `${shots}/${id}-result.png` });
      }
      const s = await snap(page);
      check(`${label}: ${id} finished with 3 stars`, s.save.completed[id]?.stars === 3);
      const certBtn = await page.$('[data-test="cert-now"]');
      if (certBtn) {
        await certBtn.click();
        await page.waitForSelector('.certificate');
      } else {
        await page.click('[data-test="to-lab"]');
      }
      if (id !== 'water-cycle' && (await page.$('.certificate'))) {
        await page.click('.cert-wrap .ghost');
        await page.click('.certs .primary');
      }
    } catch (e) {
      check(`${label}: ${id} playthrough`, false, e.message.split('\n')[0]);
      await page.screenshot({ path: `${shots}/${id}-FAILED.png` });
      await page.goto(URL);
      await page.waitForSelector('body.ready');
      await page.evaluate(() => window.__lab.instant(true));
    }
  }
  // The Master Scientist certificate is on screen after the last experiment.
  await page.waitForTimeout(300);
  const certTitle = await page.textContent('.cert-title').catch(() => '');
  check(`${label}: master certificate awarded`, certTitle === 'Master Scientist', certTitle);
  await page.fill('.name-row input', 'Ana');
  await page.screenshot({ path: `${shots}/certificate.png` });
  const shownName = await page.textContent('.cert-name');
  check(`${label}: name appears on certificate`, shownName === 'Ana');
  const synced = await page.evaluate(() => JSON.stringify(window.__lab.snapshot().save).includes('Ana'));
  check(`${label}: child's name is not in the synced save`, !synced);

  // Home after everything.
  await page.click('.cert-wrap .ghost');
  await page.click('.certs .primary');
  await page.screenshot({ path: `${shots}/home-complete.png` });
  const total = await page.textContent('.total');
  check(`${label}: star total`, /1[78] \/ 18/.test(total), total);

  // Parental gate: wrong answer keeps it locked; right answer opens it.
  await page.click('[data-test="grownups"]');
  await page.fill('[data-test="gate-input"]', '1');
  await page.click('[data-test="gate-ok"]');
  check(`${label}: parental gate rejects a wrong answer`, !(await page.$('.grownups')));
  const q = await page.textContent('.gate p');
  const W = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
  const [, a, b] = q.match(/answer to (\w+) times (\w+)/);
  await page.fill('[data-test="gate-input"]', String(W.indexOf(a) * W.indexOf(b)));
  await page.click('[data-test="gate-ok"]');
  check(`${label}: parental gate opens with the right answer`, !!(await page.$('.grownups')));
  await page.screenshot({ path: `${shots}/grownups.png` });
  await page.click('[data-test="reset"]');
  await page.click('[data-test="reset"]');
  await page.reload();
  await page.waitForSelector('body.ready');
  const after = await snap(page);
  check(`${label}: reset clears progress, also after reload`, Object.keys(after.save.completed).length === 0);

  check(`${label}: no page errors`, errors.length === 0, errors.slice(0, 3).join(' | '));
  await ctx.close();
}

await run('desktop', { width: 1280, height: 800 }, false);
await run('phone', { width: 390, height: 844 }, true);
await browser.close();
server.httpServer.close();
console.log(results.join('\n'));
console.log(failures ? `\n${failures} FAILED` : `\nAll ${results.length} checks passed`);
process.exit(failures ? 1 : 0);
