import { describe, it, expect } from 'vitest';
import {
  potionMixer, rocketLaunch, reactionFor, REACTIONS, INGREDIENTS, rocketFlight, medalFor, ROCKET_PARTS,
  newDuel, duelQuestion, duelAnswer, duelOver, duelWinner, duelPoints, DUEL_ROUNDS, KID_QUESTIONS, GROWNUP_QUESTIONS,
  MYSTERIES, mysteryFor, answerDaily, dayKey, STICKERS, stickersEarned, emptyActivities, migrateActivities,
} from '../src/logic/activities.js';
import { emptySave, complete } from '../src/logic/progress.js';

const drop = (item) => ({ type: 'drop', item, target: 'cauldron' });
const ctl = (id) => ({ type: 'control', id });

describe('Potion Mixer', () => {
  it('every reaction can be discovered, each recipe is unique, and nothing is unreachable', () => {
    const seen = new Set();
    for (const r of REACTIONS) {
      for (const n of r.needs) {
        const key = [...n].sort().join('+');
        expect(seen.has(key), key).toBe(false);
        seen.add(key);
        n.forEach((i) => expect(INGREDIENTS[i], i).toBeDefined());
        expect(reactionFor(n).id).toBe(r.id);
      }
    }
  });
  it('finds all discoveries by playing, and keeps them after emptying', () => {
    let s = potionMixer.init();
    for (const r of REACTIONS) {
      s = potionMixer.apply(s, ctl('empty')).ok ? potionMixer.apply(s, ctl('empty')).state : s;
      for (const i of r.needs[0]) {
        const res = potionMixer.apply(s, drop(i));
        expect(res.ok, res.feedback).toBe(true);
        s = res.state;
      }
      expect(s.last).toBe(r.id);
    }
    expect(s.found.length).toBe(REACTIONS.length);
    expect(potionMixer.done(s)).toBe(false); // a sandbox never ends
  });
  it('holds at most three ingredients and refuses repeats', () => {
    let s = potionMixer.init();
    for (const i of ['water', 'milk', 'cabbage']) s = potionMixer.apply(s, drop(i)).state;
    expect(potionMixer.apply(s, drop('soda')).ok).toBe(false);
    expect(potionMixer.options(s).items).toEqual([]);
    s = potionMixer.apply(potionMixer.init(), drop('water')).state;
    expect(potionMixer.apply(s, drop('water')).ok).toBe(false);
  });
});

describe('Rocket Launch', () => {
  it('only the perfect design reaches gold, and fins matter for big fuel', () => {
    const golds = [];
    for (const fuel of [1, 2, 3]) for (const fins of [0, 3, 4]) for (const nose of ['flat', 'round', 'pointy']) for (const angle of [0, 20, 45]) {
      if (medalFor(rocketFlight({ fuel, fins, nose, angle }).height)?.id === 'gold') golds.push({ fuel, fins, nose, angle });
    }
    expect(golds).toEqual([{ fuel: 3, fins: 4, nose: 'pointy', angle: 0 }]);
    expect(rocketFlight({ fuel: 3, fins: 0, nose: 'pointy', angle: 0 }).height).toBeLessThan(rocketFlight({ fuel: 1, fins: 3, nose: 'pointy', angle: 0 }).height);
    expect(rocketFlight({ fuel: 2, fins: 3, nose: 'round', angle: 45 }).height).toBeLessThan(rocketFlight({ fuel: 2, fins: 3, nose: 'round', angle: 0 }).height);
  });
  it('every design control is offered and works, and the best height is kept', () => {
    let s = rocketLaunch.init();
    const ids = rocketLaunch.options(s).controls.map((c) => c.id);
    for (const kind of Object.keys(ROCKET_PARTS)) for (const p of ROCKET_PARTS[kind]) expect(ids).toContain(`${kind}-${p.id}`);
    for (const id of ['fuel-3', 'fins-4', 'nose-pointy', 'angle-0']) s = rocketLaunch.apply(s, ctl(id)).state;
    const r = rocketLaunch.apply(s, ctl('launch'));
    expect(r.events[0].medal).toBe('gold');
    s = rocketLaunch.apply(r.state, ctl('fins-0')).state;
    s = rocketLaunch.apply(s, ctl('launch')).state;
    expect(s.best).toBe(70);
    expect(s.last).toBeLessThan(70);
  });
});

describe('Family Quiz Duel', () => {
  it('has enough questions at both levels', () => {
    expect(KID_QUESTIONS.length).toBe(81);
    expect(GROWNUP_QUESTIONS.length).toBeGreaterThanOrEqual(30);
    for (const q of GROWNUP_QUESTIONS) expect(q.answer).toBeLessThan(q.options.length);
  });
  it('alternates turns, scores speed, and picks a winner', () => {
    let d = newDuel([{ name: 'Mia', level: 'kid' }, { name: 'Dad', level: 'grown-up' }]);
    expect(d.players[0].qs).toHaveLength(DUEL_ROUNDS);
    const turns = [];
    while (!duelOver(d)) {
      turns.push(d.turn);
      const q = duelQuestion(d);
      const right = d.turn === 0; // Mia always right, Dad always wrong
      d = duelAnswer(d, right ? q.answer : (q.answer + 1) % q.options.length, 10).duel;
    }
    expect(turns).toEqual([0, 1, 0, 1, 0, 1, 0, 1, 0, 1]);
    expect(d.players[0].score).toBe(DUEL_ROUNDS * duelPoints(true, 10));
    expect(d.players[1].score).toBe(0);
    expect(duelWinner(d)).toBe(0);
    expect(duelPoints(true, 15)).toBe(150);
    expect(duelPoints(true, 0)).toBe(100);
    expect(duelPoints(false, 15)).toBe(0);
  });
  it('a duel never repeats a question for the same player', () => {
    for (let i = 0; i < 20; i++) {
      const d = newDuel([{ name: 'A', level: 'kid' }, { name: 'B', level: 'kid' }]);
      for (const p of d.players) expect(new Set(p.qs).size).toBe(DUEL_ROUNDS);
    }
  });
});

describe('Daily Mystery', () => {
  it('gives the same mystery all day and a different one tomorrow', () => {
    expect(mysteryFor('2026-12-02')).toBe(mysteryFor('2026-12-02'));
    expect(mysteryFor('2026-12-03')).not.toBe(mysteryFor('2026-12-02'));
    expect(MYSTERIES.length).toBeGreaterThanOrEqual(28);
    expect(dayKey(new Date(2026, 11, 2))).toBe('2026-12-02');
  });
  it('counts a streak of consecutive days and resets after a gap', () => {
    let d = emptyActivities().daily;
    for (const day of ['2026-12-01', '2026-12-02', '2026-12-03']) d = answerDaily(d, day, mysteryFor(day).answer).daily;
    expect(d.streak).toBe(3);
    expect(answerDaily(d, '2026-12-03', 0).already).toBe(true);
    d = answerDaily(d, '2026-12-06', 0).daily;
    expect(d.streak).toBe(1);
    expect(d.best).toBe(3);
  });
  it('crosses month and year ends', () => {
    let d = answerDaily(emptyActivities().daily, '2026-12-31', 0).daily;
    d = answerDaily(d, '2027-01-01', 0).daily;
    expect(d.streak).toBe(2);
  });
});

describe('Sticker Book', () => {
  it('has a sticker for every level and activity milestone', () => {
    expect(STICKERS.length).toBe(27 + 9 + 4);
    expect(new Set(STICKERS.map((s) => s.id)).size).toBe(STICKERS.length);
  });
  it('earns stickers from levels and activities', () => {
    let s = { ...emptySave(), activities: emptyActivities() };
    expect(stickersEarned(s)).toEqual([]);
    s = complete(s, 'ramps', 2, 1);
    s.activities = { ...s.activities, rocketBest: 50, potions: REACTIONS.slice(0, 5).map((r) => r.id), duelWins: 1, daily: { ...s.activities.daily, solved: 1, best: 3 } };
    expect(stickersEarned(s).sort()).toEqual(['daily-1', 'daily-3', 'duel', 'potion-5', 'ramps-l2', 'rocket-bronze', 'rocket-silver'].sort());
  });
  it('cleans activity data from storage', () => {
    expect(migrateActivities({ potions: ['fizz', 'bogus'], rocketBest: 9e9, duelWins: -1, daily: { last: 'yesterday', streak: 2 } }))
      .toEqual({ potions: ['fizz'], rocketBest: 200, duelWins: 0, daily: { last: null, streak: 2, best: 0, solved: 0, lastCorrect: false } });
  });
});
