// A solver that knows the right next move for any experiment, level and state.
// Unit tests use it to play every level; browser tests use it to choose which
// button to press next.
import { LOGIC, ccTests, LIQUIDS, DENSITY_OBJECTS, MAGNET_SETS, CONDUCTORS, CHAINS, SNOW_CYCLE, CYCLE } from '../src/logic/experiments.js';

const drop = (item, target) => ({ type: 'drop', item, target });
const ctl = (id) => ({ type: 'control', id });
const firstMissing = (all, have) => all.find((k) => !have.includes(k));

const NEXT = {
  'colour-change'(s) {
    const empty = s.cups.indexOf('empty');
    if (empty >= 0) return drop('juice', `cup${empty + 1}`);
    if (s.lv === 1) {
      if (s.added[0] !== 'vinegar') return drop('vinegar', 'cup1');
      if (s.added[1] !== 'water') return drop('water', 'cup2');
      return drop('soda', 'cup3');
    }
    const tests = ccTests(s);
    const free = s.added.indexOf(null);
    if (free >= 0) return drop(firstMissing(Object.keys(tests), s.added), `cup${free + 1}`);
    const k = s.classified.indexOf(null);
    return ctl(`class-${tests[s.added[k]].type}`);
  },
  'density-tower'(s) {
    if (s.lv === 3) {
      const goal = ['honey', 'water', 'oil'];
      if (s.poured.some((k) => !goal.includes(k))) return ctl('empty');
      return drop(firstMissing(goal, s.poured), 'jar');
    }
    if (s.poured.length < 4) return drop(firstMissing(Object.keys(LIQUIDS), s.poured), 'jar');
    return drop(firstMissing(DENSITY_OBJECTS[s.lv], Object.keys(s.dropped)), 'jar');
  },
  ramps(s) {
    const need = { 1: [10, 30], 2: [10, 20, 30], 3: [20] }[s.lv];
    const todo = need.find((d) => !s.runs.some((r) => r.angle === d));
    if (todo !== undefined) return s.angle === todo ? ctl('roll') : ctl(`angle-${todo}`);
    return s.lv === 1 ? ctl('answer-steep') : ctl('slowest-10');
  },
  magnets: (s) => drop(firstMissing(Object.keys(MAGNET_SETS[s.lv]), Object.keys(s.tested)), 'magnet'),
  'plant-growth'(s) {
    if (s.lv === 2) {
      if (s.cans.potA < 1) return drop('can', 'potA');
      if (s.cans.potB < 3) return drop('can', 'potB');
      return s.day < 7 ? ctl('next-day') : ctl('pick-potA');
    }
    if (!s.watered.includes('potA')) return drop('can', 'potA');
    if (!s.watered.includes('potB')) return drop('can', 'potB');
    if (!s.boxed) return drop('box', 'potB');
    if (s.day < 7) return ctl('next-day');
    return s.lv === 1 ? ctl('pick-potA') : ctl('why-light');
  },
  'water-cycle'(s) {
    const stage = (s.lv === 3 ? SNOW_CYCLE : CYCLE)[s.stage];
    return ctl({ evaporation: 'sun', condensation: 'sky', precipitation: 'cloud', snowfall: 'snow', melting: 'sun', collection: 'river' }[stage]);
  },
  'states-of-matter'(s) {
    if (s.lv === 3) return s.temp > -10 ? ctl('cool') : ctl('space-more');
    return s.temp < 100 ? ctl('heat') : drop('lid', 'beaker');
  },
  circuits(s) {
    if (s.lv === 2) return drop(firstMissing(Object.keys(CONDUCTORS), Object.keys(s.tested)), 'gap1');
    if (!s.gaps.gap1) return drop('wire', 'gap1');
    if (!s.gaps.gap2) return drop('wire', 'gap2');
    if (!s.on) return ctl('switch');
    return s.bulb2 ? ctl('answer-dimmer') : drop('bulb', 'socket2');
  },
  'food-chain'(s) {
    const k = s.slots.indexOf(null);
    if (k >= 0) return drop(CHAINS[s.lv][k], `slot${k + 1}`);
    return s.answers.q1 ? ctl('q2-more') : ctl('q1-less');
  },
};

/** The right next action for this state, including answering a pending prediction. */
export function nextAction(id, s) {
  const p = LOGIC[id].pending(s);
  if (p) return ctl(`predict-${p.answer}`);
  return NEXT[id](s);
}

/** Plays a level to the end; returns the final state and every action taken. */
export function play(id, lv, { start, maxMoves = 80 } = {}) {
  const L = LOGIC[id];
  let s = start ?? L.init(lv);
  const moves = [];
  while (!L.done(s) && moves.length < maxMoves) {
    const a = nextAction(id, s);
    const r = L.apply(s, a);
    moves.push({ a, r });
    if (!r.ok) throw new Error(`${id} L${lv}: ${JSON.stringify(a)} refused: ${r.feedback}`);
    s = JSON.parse(JSON.stringify(r.state));
  }
  return { state: s, moves };
}
