import { describe, it, expect } from 'vitest';
import { LOGIC, settle, restingLayer, rollTime, plantAt, phaseAt, LIQUIDS, FLOATERS, ccTests } from '../src/logic/experiments.js';
import { EXPERIMENTS } from '../src/data/content.js';
import { play, nextAction } from './solutions.js';

const drop = (item, target) => ({ type: 'drop', item, target });
const ctl = (id) => ({ type: 'control', id });
const IDS = Object.keys(LOGIC);

describe('every experiment and level', () => {
  it('has nine experiments, each with content for three levels', () => {
    expect(IDS).toHaveLength(9);
    for (const e of EXPERIMENTS) {
      expect(LOGIC[e.id], e.id).toBeDefined();
      expect(e.safety.length).toBeGreaterThanOrEqual(2);
      expect(e.levels).toHaveLength(3);
      for (const lvl of e.levels) {
        expect(lvl.quiz).toHaveLength(3);
        for (const q of lvl.quiz) {
          expect(q.answer).toBeGreaterThanOrEqual(0);
          expect(q.answer).toBeLessThan(q.options.length);
        }
      }
    }
  });

  for (const id of IDS) {
    for (const lv of [1, 2, 3]) {
      it(`${id} L${lv}: can be finished using only offered actions, and survives a save round trip`, () => {
        const L = LOGIC[id];
        let s = L.init(lv);
        expect(s.lv).toBe(lv);
        expect(L.done(s)).toBe(false);
        let n = 0;
        while (!L.done(s)) {
          expect(L.prompt(s).length, 'a prompt is always shown').toBeGreaterThan(5);
          const a = nextAction(id, s);
          const o = L.options(s);
          if (a.type === 'drop') {
            expect(o.items.map((x) => x.id), `item ${a.item} offered`).toContain(a.item);
            expect(o.targets.map((x) => x.id), `target ${a.target} offered`).toContain(a.target);
          } else {
            expect(o.controls.map((x) => x.id), `control ${a.id} offered`).toContain(a.id);
          }
          const r = L.apply(s, a);
          expect(r.ok, r.feedback).toBe(true);
          expect(r.feedback.length).toBeGreaterThan(5);
          s = JSON.parse(JSON.stringify(r.state));
          expect(++n).toBeLessThan(80);
        }
        expect(L.step(s)).toBe(L.steps(s).length);
        expect(L.apply(s, ctl('anything')).ok).toBe(false);
      });

      it(`${id} L${lv}: refuses nonsense without changing state`, () => {
        const L = LOGIC[id];
        const s = L.init(lv);
        const before = JSON.stringify(s);
        const r = L.apply(s, drop('nonsense', 'nowhere'));
        expect(r.ok).toBe(false);
        expect(r.feedback.length).toBeGreaterThan(5);
        expect(JSON.stringify(s)).toBe(before);
      });
    }
  }
});

describe('predictions (level 2)', () => {
  it('asks before acting, and says whether the guess was right', () => {
    const L = LOGIC['density-tower'];
    let s = L.init(2);
    expect(L.pending(s).id).toBe('bottom');
    expect(L.apply(s, drop('oil', 'jar')).ok).toBe(false); // must predict first
    s = L.apply(s, ctl('predict-3')).state; // guess oil (wrong)
    let last;
    for (const k of ['oil', 'water', 'soap', 'honey']) {
      last = L.apply(s, drop(k, 'jar'));
      s = last.state;
    }
    expect(last.feedback).toMatch(/You predicted “Cooking oil”/);
    expect(L.pending(s).id).toBe('grape');
  });
  it('every level-2 experiment asks at least one prediction', () => {
    for (const id of IDS) {
      const { moves } = play(id, 2);
      expect(moves.some((m) => m.a.id?.startsWith('predict-')), id).toBe(true);
    }
  });
});

describe('colour change', () => {
  const L = LOGIC['colour-change'];
  it('level 1 turns the right colours', () => {
    expect(play('colour-change', 1).state.cups).toEqual(['pink', 'purple', 'green']);
  });
  it('level 1 sends each test liquid to its own cup', () => {
    let s = L.init(1);
    for (const c of ['cup1', 'cup2', 'cup3']) s = L.apply(s, drop('juice', c)).state;
    const r = L.apply(s, drop('vinegar', 'cup3'));
    expect(r.ok).toBe(false);
    expect(r.feedback).toMatch(/cup 1/);
  });
  it('level 3 mixes the mystery bottles and classification follows the colour', () => {
    const s = L.init(3);
    expect([...s.mix].sort()).toEqual(['acid', 'base', 'neutral']);
    const done = play('colour-change', 3).state;
    const tests = ccTests(done);
    done.added.forEach((b, k) => expect(done.classified[k]).toBe(tests[b].type));
  });
  it('a wrong classification is refused with a colour hint', () => {
    let s = L.init(2);
    for (const c of ['cup1', 'cup2', 'cup3']) s = L.apply(s, drop('juice', c)).state;
    s = L.apply(s, ctl('predict-0')).state;
    s = L.apply(s, drop('lemon', 'cup1')).state;
    s = L.apply(s, drop('sugar', 'cup2')).state;
    s = L.apply(s, drop('soap', 'cup3')).state;
    const r = L.apply(s, ctl('class-base'));
    expect(r.ok).toBe(false);
    expect(r.feedback).toMatch(/pink means acid/);
  });
});

describe('density tower', () => {
  it('sorts liquids by density whatever the pouring order', () => {
    expect(settle(['oil', 'water', 'honey', 'soap'])).toEqual(['honey', 'soap', 'water', 'oil']);
  });
  it('places objects where real ones would rest', () => {
    const layers = settle(Object.keys(LIQUIDS));
    expect(restingLayer(layers, FLOATERS.cork.density)).toBe(4);
    expect(restingLayer(layers, FLOATERS.bead.density)).toBe(3);
    expect(restingLayer(layers, FLOATERS.nut.density)).toBe(-1);
    expect(restingLayer(layers, FLOATERS.grape.density)).toBe(1); // on the honey
  });
  it('level 3: a wrong three-layer tower must be emptied and rebuilt', () => {
    const L = LOGIC['density-tower'];
    let s = L.init(3);
    for (const k of ['honey', 'soap', 'water']) s = L.apply(s, drop(k, 'jar')).state;
    expect(L.done(s)).toBe(false); // water ends on top, not the middle
    expect(L.apply(s, drop('oil', 'jar')).ok).toBe(false);
    s = L.apply(s, ctl('empty')).state;
    expect(s.poured).toEqual([]);
    const fin = play('density-tower', 3, { start: s }).state;
    expect(settle(fin.poured)[1]).toBe('water');
  });
});

describe('ramps', () => {
  it('rolls faster on a steeper ramp, with realistic times', () => {
    expect(rollTime(30)).toBeLessThan(rollTime(20));
    expect(rollTime(20)).toBeLessThan(rollTime(10));
    expect(rollTime(30)).toBeCloseTo(0.83, 2);
    expect(rollTime(20)).toBeCloseTo(1.0, 1); // the level-3 target
  });
  it('level 3 says too slow / too fast until about 1 second', () => {
    const L = LOGIC.ramps;
    let s = L.init(3);
    s = L.apply(s, ctl('angle-10')).state;
    const r = L.apply(s, ctl('roll'));
    expect(r.feedback).toMatch(/Too slow/);
    expect(L.done(r.state)).toBe(false);
  });
});

describe('plants', () => {
  it('grows each pot the way a real seedling would', () => {
    expect(plantAt(7, true, true).colour).toBe('green');
    expect(plantAt(7, false, true).height).toBeGreaterThan(plantAt(7, true, true).height);
    expect(plantAt(7, true, false).wilted).toBe(true);
    expect(plantAt(7, true, 3).wilted).toBe(true); // flooded roots
    expect(plantAt(7, 'side', 1).bend).toBe(1); // bends to the light
  });
  it('level 2 needs exactly one can for A and three for B', () => {
    const L = LOGIC['plant-growth'];
    let s = L.init(2);
    s = L.apply(s, ctl('predict-0')).state; // prediction comes after watering, so this is refused
    expect(s.cans.potA).toBe(0);
    s = L.init(2);
    s = L.apply(s, drop('can', 'potA')).state;
    expect(L.apply(s, drop('can', 'potA')).ok).toBe(false);
  });
});

describe('states of matter', () => {
  it('knows the phases of water', () => {
    expect(phaseAt(-10)).toBe('solid');
    expect(phaseAt(0)).toBe('mixed');
    expect(phaseAt(20)).toBe('liquid');
    expect(phaseAt(100)).toBe('gas');
  });
  it('will not condense before boiling', () => {
    const L = LOGIC['states-of-matter'];
    expect(L.apply(L.init(1), drop('lid', 'beaker')).ok).toBe(false);
  });
});

describe('circuits', () => {
  it('the switch does nothing while there is a gap', () => {
    const L = LOGIC.circuits;
    let s = L.init(1);
    s = L.apply(s, drop('wire', 'gap1')).state;
    const r = L.apply(s, ctl('switch'));
    expect(r.ok).toBe(false);
    expect(r.feedback).toMatch(/complete loop/);
  });
});

describe('food chain', () => {
  it('refuses an animal in the wrong place with a hint', () => {
    const L = LOGIC['food-chain'];
    const r = L.apply(L.init(1), drop('fox', 'slot1'));
    expect(r.ok).toBe(false);
    expect(r.feedback).toMatch(/energy/);
  });
  it('the tray order does not give the answer away every time', () => {
    const orders = new Set(Array.from({ length: 30 }, () => LOGIC['food-chain'].init(1).order.join()));
    expect(orders.size).toBeGreaterThan(1);
  });
});

describe('water cycle', () => {
  it('level 3 wants snow, not rain, on the freezing mountain', () => {
    const L = LOGIC['water-cycle'];
    let s = L.init(3);
    s = L.apply(s, ctl('sun')).state;
    s = L.apply(s, ctl('sky')).state;
    const r = L.apply(s, ctl('rain'));
    expect(r.ok).toBe(false);
    expect(r.feedback).toMatch(/freezing/);
    expect(L.apply(s, ctl('snow')).ok).toBe(true);
  });
});
