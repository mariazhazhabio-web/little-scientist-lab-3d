import { describe, it, expect, beforeEach } from 'vitest';
import {
  emptySave, migrate, complete, certificates, scoreQuiz, allDone, totalStars, MAX_STARS,
  experimentUnlocked, levelUnlocked, rankFor, nextRank, unlocked, RANKS, COSMETICS, SAVE_VERSION,
} from '../src/logic/progress.js';
import { EXPERIMENTS } from '../src/data/content.js';
import { LOGIC } from '../src/logic/experiments.js';
import { createPlayvora } from '../src/platform/playvora.js';

const finishAll = (s, lvs = [1], stars = 3) => {
  for (const e of EXPERIMENTS) for (const lv of lvs) s = complete(s, e.id, lv, stars);
  return s;
};

describe('save data', () => {
  it('recovers from corrupt or foreign data', () => {
    for (const bad of [null, 42, 'x', [], { completed: 'nope' }, { completed: { 'colour-change': { 1: 9 } } }, { inProgress: { id: 'ramps', state: null } }]) {
      expect(migrate(bad)).toEqual(emptySave());
    }
  });

  it('upgrades a version 1 save: old stars become level 1, old in-progress is dropped', () => {
    const v1 = { version: 1, completed: { 'colour-change': { stars: 2 }, ramps: { stars: 3 } }, inProgress: { id: 'magnets', state: { tested: {} }, phase: 'lab' }, sound: false };
    const s = migrate(v1);
    expect(s.version).toBe(SAVE_VERSION);
    expect(s.completed).toEqual({ 'colour-change': { 1: 2 }, ramps: { 1: 3 } });
    expect(s.inProgress).toBeNull();
    expect(s.sound).toBe(false);
  });

  it('keeps a valid in-progress level so the player can resume', () => {
    const L = LOGIC['water-cycle'];
    const state = L.apply(L.init(2), { type: 'control', id: 'predict-1' }).state;
    const s = migrate(JSON.parse(JSON.stringify({ ...emptySave(), inProgress: { id: 'water-cycle', level: 2, state, phase: 'lab' } })));
    expect(s.inProgress.level).toBe(2);
    expect(s.inProgress.state.pred.first).toBe(1);
  });

  it('keeps the best score per level', () => {
    let s = complete(emptySave(), 'colour-change', 2, 3);
    s = complete(s, 'colour-change', 2, 1);
    expect(s.completed['colour-change'][2]).toBe(3);
  });

  it('scores quizzes', () => {
    const quiz = EXPERIMENTS[0].levels[0].quiz;
    expect(scoreQuiz(quiz, quiz.map((q) => q.answer))).toBe(3);
    expect(scoreQuiz(quiz, [9, 9, 9])).toBe(0);
  });
});

describe('unlocks', () => {
  it('opens the first experiment of each science, the rest one after another', () => {
    const s = emptySave();
    expect(['colour-change', 'ramps', 'plant-growth'].every((id) => experimentUnlocked(s, id))).toBe(true);
    expect(experimentUnlocked(s, 'density-tower')).toBe(false);
    const s2 = complete(s, 'colour-change', 1, 0);
    expect(experimentUnlocked(s2, 'density-tower')).toBe(true);
    expect(experimentUnlocked(s2, 'states-of-matter')).toBe(false);
  });
  it('opens levels one after another', () => {
    let s = emptySave();
    expect(levelUnlocked(s, 'ramps', 1)).toBe(true);
    expect(levelUnlocked(s, 'ramps', 2)).toBe(false);
    s = complete(s, 'ramps', 1, 1);
    expect(levelUnlocked(s, 'ramps', 2)).toBe(true);
    expect(levelUnlocked(s, 'ramps', 3)).toBe(false);
  });
});

describe('certificates and ranks', () => {
  it('awards science certificates, Master Scientist and Lab Legend', () => {
    let s = emptySave();
    for (const id of ['colour-change', 'density-tower']) s = complete(s, id, 1, 3);
    expect(certificates(s)).toEqual([]);
    s = complete(s, 'states-of-matter', 1, 3);
    expect(certificates(s).map((c) => c.id)).toEqual(['chemistry']);
    s = finishAll(s);
    expect(allDone(s)).toBe(true);
    expect(certificates(s).map((c) => c.id)).toEqual(['chemistry', 'physics', 'biology', 'master']);
    s = finishAll(s, [1, 2, 3]);
    expect(certificates(s).map((c) => c.id)).toContain('legend');
    expect(totalStars(s)).toBe(MAX_STARS);
    expect(MAX_STARS).toBe(81);
  });

  it('ranks climb with stars, and Professor is reachable before a perfect score', () => {
    expect(rankFor(0).title).toBe('Lab Helper');
    expect(rankFor(6).title).toBe('Lab Assistant');
    expect(nextRank(0).title).toBe('Lab Assistant');
    expect(nextRank(MAX_STARS)).toBeNull();
    expect(RANKS[RANKS.length - 1].stars).toBeLessThan(MAX_STARS);
    for (let i = 1; i < RANKS.length; i++) expect(RANKS[i].stars).toBeGreaterThan(RANKS[i - 1].stars);
  });

  it('cosmetics unlock with rank, and locked ones are dropped on load', () => {
    const s = emptySave();
    expect(unlocked(s, 'coat', 'white')).toBe(true);
    expect(unlocked(s, 'coat', 'gold')).toBe(false);
    const cheat = migrate({ ...s, version: 2, cosmetics: { coat: 'gold', bench: 'space', gadgets: ['rocket'] } });
    expect(cheat.cosmetics).toEqual({ coat: 'white', bench: 'blue', gadgets: [] });
    const rich = finishAll(emptySave(), [1, 2, 3]);
    for (const kind of Object.keys(COSMETICS)) for (const c of COSMETICS[kind]) expect(unlocked(rich, kind, c.id)).toBe(!c.price); // shop items need coins, not stars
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
    expect(await pv.load()).toEqual({ b: 2 });
  });

  it('never sends analytics', () => {
    expect(createPlayvora(undefined).track('anything')).toBeUndefined();
  });
});
