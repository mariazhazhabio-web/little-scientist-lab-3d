// Browser helpers shared by the screenshot and end-to-end scripts.
import { nextAction } from './solutions.js';

export const SAVE_KEY = 'playvora.little-scientist-lab-3d.save';
export const snap = (page) => page.evaluate(() => window.__lab.snapshot());
export async function idle(page) {
  await page.waitForFunction(() => !window.__lab.snapshot().busy, null, { timeout: 30000 });
}

/** Presses the tray button(s) for one action. */
export async function press(page, a) {
  if (a.type === 'drop') {
    await page.click(`[data-item="${a.item}"]`);
    await page.click(`[data-target="${a.target}"]`);
  } else {
    await page.click(`[data-control="${a.id}"]`);
  }
}

/** Plays the open level to the end through the real tray buttons. */
export async function playThrough(page, id, { until = Infinity } = {}) {
  for (let n = 0; n < until; n++) {
    await idle(page);
    const s = await snap(page);
    if (s.screen !== 'lab' || !s.state) return;
    const { LOGIC } = await import('../src/logic/experiments.js');
    if (LOGIC[id].done(s.state)) return;
    await press(page, nextAction(id, s.state));
  }
}

/** Opens experiment → level → safety card. */
export async function openLevel(page, id, lv) {
  await page.click(`[data-exp="${id}"]`);
  await page.click(`[data-level="${lv}"]`);
  await page.click('[data-test="safe"]');
  await idle(page);
}

/** A save with these levels finished (stars each), for jumping straight to later content. */
export function seededSave(levels = [1, 2, 3], stars = 3, extra = {}) {
  const ids = ['colour-change', 'density-tower', 'states-of-matter', 'ramps', 'magnets', 'circuits', 'plant-growth', 'water-cycle', 'food-chain'];
  const completed = Object.fromEntries(ids.map((id) => [id, Object.fromEntries(levels.map((lv) => [lv, stars]))]));
  return { version: 2, completed, inProgress: null, cosmetics: { coat: 'white', bench: 'blue', gadgets: [] }, sound: false, ...extra };
}
