import { describe, it, expect } from 'vitest';
import { LOGIC, settle, restingLayer, rollTime, plantAt, LIQUIDS, FLOATERS } from '../src/logic/experiments.js';
import { EXPERIMENTS } from '../src/data/content.js';
import { SOLUTIONS } from './solutions.js';

/** Runs actions in order, asserting each one is accepted. */
function run(logic, actions) {
  let s = logic.init();
  for (const a of actions) {
    const r = logic.apply(s, a);
    expect(r.ok, `${JSON.stringify(a)} → ${r.feedback}`).toBe(true);
    s = r.state;
  }
  return s;
}
const drop = (item, target) => ({ type: 'drop', item, target });
const ctl = (id) => ({ type: 'control', id });

describe('every experiment', () => {
  it('has logic, content, a safety card and exactly three quiz questions', () => {
    expect(EXPERIMENTS).toHaveLength(6);
    for (const e of EXPERIMENTS) {
      expect(LOGIC[e.id]).toBeDefined();
      expect(e.safety.length).toBeGreaterThanOrEqual(2);
      expect(e.quiz).toHaveLength(3);
      for (const q of e.quiz) {
        expect(q.answer).toBeGreaterThanOrEqual(0);
        expect(q.answer).toBeLessThan(q.options.length);
      }
    }
  });

  for (const [id, actions] of Object.entries(SOLUTIONS)) {
    it(`${id}: can be finished, and the state survives a JSON round trip`, () => {
      const L = LOGIC[id];
      let s = L.init();
      expect(L.done(s)).toBe(false);
      for (const a of actions) {
        // Every accepted action must be one the UI offers.
        const o = L.options(s);
        if (a.type === 'drop') {
          expect(o.items.map((x) => x.id), `item ${a.item} offered`).toContain(a.item);
          expect(o.targets.map((x) => x.id), `target ${a.target} offered`).toContain(a.target);
        } else {
          expect(o.controls.map((x) => x.id), `control ${a.id} offered`).toContain(a.id);
        }
        const r = L.apply(s, a);
        expect(r.ok, r.feedback).toBe(true);
        s = JSON.parse(JSON.stringify(r.state));
      }
      expect(L.done(s)).toBe(true);
      expect(L.step(s)).toBe(L.steps.length);
    });

    it(`${id}: wrong actions are refused without changing state`, () => {
      const L = LOGIC[id];
      const s = L.init();
      const before = JSON.stringify(s);
      const r = L.apply(s, { type: 'drop', item: 'nonsense', target: 'nowhere' });
      expect(r.ok).toBe(false);
      expect(r.feedback.length).toBeGreaterThan(5);
      expect(JSON.stringify(s)).toBe(before);
    });
  }
});

describe('colour change', () => {
  const L = LOGIC['colour-change'];
  it('refuses the acid before the juice is in', () => {
    expect(L.apply(L.init(), drop('vinegar', 'cup1')).ok).toBe(false);
  });
  it('turns the right colours', () => {
    const s = run(L, SOLUTIONS['colour-change']);
    expect(s.cups).toEqual(['pink', 'purple', 'green']);
  });
  it('sends each test liquid to its own cup', () => {
    const s = run(L, SOLUTIONS['colour-change'].slice(0, 3));
    const r = L.apply(s, drop('vinegar', 'cup3'));
    expect(r.ok).toBe(false);
    expect(r.feedback).toMatch(/cup 1/);
  });
});

describe('density tower', () => {
  it('sorts liquids by density whatever the pouring order', () => {
    expect(settle(['oil', 'water', 'honey', 'soap'])).toEqual(['honey', 'soap', 'water', 'oil']);
    expect(settle(['honey', 'oil'])).toEqual(['honey', 'oil']);
  });
  it('places objects where real ones would rest', () => {
    const layers = settle(Object.keys(LIQUIDS));
    expect(restingLayer(layers, FLOATERS.cork.density)).toBe(4); // floats on top
    expect(restingLayer(layers, FLOATERS.bead.density)).toBe(3); // sinks through oil, floats on water
    expect(layers[2]).toBe('water');
    expect(restingLayer(layers, FLOATERS.nut.density)).toBe(-1); // bottom
  });
  it('will not drop objects before the tower is built', () => {
    const L = LOGIC['density-tower'];
    const s = run(L, [drop('oil', 'jar')]);
    expect(L.options(s).items.map((i) => i.id)).not.toContain('cork');
    expect(L.apply(s, drop('cork', 'jar')).ok).toBe(false);
  });
});

describe('ramps', () => {
  it('rolls faster on a steeper ramp, with realistic times', () => {
    expect(rollTime(30)).toBeLessThan(rollTime(20));
    expect(rollTime(20)).toBeLessThan(rollTime(10));
    // 1.2 m at 30°: a = 5/7·9.81·0.5 ≈ 3.50 m/s², t = √(2·1.2/3.5) ≈ 0.83 s
    expect(rollTime(30)).toBeCloseTo(0.83, 2);
  });
  it('rejects the wrong answer', () => {
    const L = LOGIC.ramps;
    const s = run(L, SOLUTIONS.ramps.slice(0, 4));
    expect(L.apply(s, ctl('answer-gentle')).ok).toBe(false);
  });
});

describe('plants', () => {
  it('grows each pot the way a real seedling would', () => {
    const lit = plantAt(7, true, true);
    const dark = plantAt(7, false, true);
    const dry = plantAt(7, true, false);
    expect(lit.colour).toBe('green');
    expect(dark.colour).toBe('pale');
    expect(dark.height).toBeGreaterThan(lit.height); // etiolation: tall and pale
    expect(dry.wilted).toBe(true);
    expect(dry.height).toBeLessThan(lit.height);
  });
  it('keeps Pot C dry and the dark box on Pot B', () => {
    const L = LOGIC['plant-growth'];
    expect(L.apply(L.init(), drop('can', 'potC')).ok).toBe(false);
    const s = run(L, [drop('can', 'potA'), drop('can', 'potB')]);
    expect(L.apply(s, drop('box', 'potA')).ok).toBe(false);
  });
});

describe('water cycle', () => {
  it('only accepts the stages in order', () => {
    const L = LOGIC['water-cycle'];
    expect(L.apply(L.init(), ctl('cloud')).ok).toBe(false);
    const r = L.apply(L.init(), ctl('sun'));
    expect(r.ok).toBe(true);
    expect(r.feedback).toMatch(/evaporation/);
  });
});
