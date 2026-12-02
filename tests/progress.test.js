import { describe, it, expect, beforeEach } from 'vitest';
import { emptySave, migrate, complete, certificates, scoreQuiz, allDone, totalStars } from '../src/logic/progress.js';
import { EXPERIMENTS } from '../src/data/content.js';
import { LOGIC } from '../src/logic/experiments.js';
import { createPlayvora } from '../src/platform/playvora.js';

describe('save data', () => {
  it('recovers from corrupt or foreign data', () => {
    for (const bad of [null, 42, 'x', [], { completed: 'nope' }, { completed: { 'colour-change': { stars: 9 } } }, { inProgress: { id: 'ramps', state: null } }]) {
      const s = migrate(bad);
      expect(s).toEqual({ ...emptySave(), completed: {} });
    }
  });

  it('keeps a valid in-progress experiment so the player can resume', () => {
    const L = LOGIC['water-cycle'];
    const state = L.apply(L.init(), { type: 'control', id: 'sun' }).state;
    const s = migrate(JSON.parse(JSON.stringify({ ...emptySave(), inProgress: { id: 'water-cycle', state, phase: 'lab' } })));
    expect(s.inProgress.state.stage).toBe(1);
  });

  it('keeps the best score and awards certificates per science and overall', () => {
    let s = emptySave();
    s = complete(s, 'colour-change', 3);
    s = complete(s, 'colour-change', 1);
    expect(s.completed['colour-change'].stars).toBe(3);
    expect(certificates(s)).toEqual([]);
    s = complete(s, 'density-tower', 2);
    expect(certificates(s).map((c) => c.id)).toEqual(['chemistry']);
    for (const e of EXPERIMENTS) s = complete(s, e.id, 3);
    expect(allDone(s)).toBe(true);
    expect(certificates(s).map((c) => c.id)).toEqual(['chemistry', 'physics', 'biology', 'master']);
    expect(totalStars(s)).toBe(18);
  });

  it('scores quizzes', () => {
    const quiz = EXPERIMENTS[0].quiz;
    expect(scoreQuiz(quiz, quiz.map((q) => q.answer))).toBe(3);
    expect(scoreQuiz(quiz, [9, 9, 9])).toBe(0);
  });
});

describe('Playvora adapter', () => {
  beforeEach(() => {
    const m = new Map();
    globalThis.window = { localStorage: { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) } };
  });

  it('works standalone as a guest with device storage', async () => {
    const pv = createPlayvora(undefined);
    expect(pv.hosted).toBe(false);
    expect(await pv.getPlayer()).toEqual({ id: 'guest', displayName: '', guest: true });
    await pv.save({ a: 1 });
    expect(await pv.load()).toEqual({ a: 1 });
    expect(await pv.unlockAchievement('first')).toBe(true);
    expect(await pv.unlockAchievement('first')).toBe(false);
  });

  it('uses the host when present and survives host errors', async () => {
    const saved = {};
    const host = {
      getPlayer: async () => ({ id: 7, displayName: 'Ana' }),
      save: async (g, d) => { saved[g] = d; },
      load: async () => { throw new Error('offline'); },
    };
    const pv = createPlayvora(host);
    expect((await pv.getPlayer()).id).toBe('7');
    await pv.save({ b: 2 });
    expect(saved['little-scientist-lab-3d']).toEqual({ b: 2 });
    expect(await pv.load()).toEqual({ b: 2 }); // host failed, device copy used
  });

  it('never sends analytics', () => {
    expect(createPlayvora(undefined).track('anything')).toBeUndefined();
  });
});
