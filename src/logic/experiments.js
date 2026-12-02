// Pure experiment logic. No Babylon, no DOM: every function takes a plain JSON
// state and returns a new one, so progress can be saved mid-experiment and
// every rule can be unit-tested.
//
// Every experiment has three levels (1 Explore, 2 Predict, 3 Challenge) and
// exposes:
//   init(level)            -> state (carries .lv and .pred)
//   steps(state)           -> [{ id, prompt }] for that level
//   step(state)            -> index of the current step (steps.length when done)
//   prompt(state)          -> what to tell the child right now
//   options(state)         -> { items, targets, controls } usable right now
//   apply(state, action)   -> { state, ok, feedback, events }
//   done(state)            -> boolean
//
// Actions: { type: 'drop', item, target } | { type: 'control', id }

const clone = (o) => JSON.parse(JSON.stringify(o));
const R = (state, ok, feedback, events = []) => ({ state, ok, feedback, events });
const NONE = { items: [], targets: [], controls: [] };
const list = (obj, keys = Object.keys(obj)) => keys.map((id) => ({ id, label: obj[id].label }));

/** A fair shuffle driven by Math.random, used only at init (the result is saved in state). */
function shuffle(a) {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

/**
 * Wraps an experiment with level handling and prediction questions.
 * A prediction { at, id, q, options, answer, why } is asked when the
 * experiment reaches step `at`, and answered once the step is passed.
 */
function define(base) {
  const preds = (s) => base.predictions?.[s.lv] ?? [];
  const pending = (s) => preds(s).find((p) => p.at === base.step(s) && !(p.id in (s.pred || {})));
  const exp = {
    id: base.id,
    init: (lv = 1) => ({ ...base.init(lv), lv, pred: {} }),
    steps: (s) => base.steps(s),
    step: (s) => base.step(s),
    pending,
    prompt(s) {
      const p = pending(s);
      if (p) return p.q;
      const i = base.step(s);
      const st = base.steps(s);
      if (i >= st.length) return '';
      return base.promptFor?.(s) ?? st[i].prompt;
    },
    options(s) {
      const p = pending(s);
      if (p) return { items: [], targets: [], controls: p.options.map((label, i) => ({ id: `predict-${i}`, label })) };
      return base.done?.(s) || base.step(s) >= base.steps(s).length ? NONE : base.options(s);
    },
    apply(s, a) {
      const p = pending(s);
      if (p) {
        if (a.type !== 'control' || !a.id.startsWith('predict-')) return R(s, false, 'First make your prediction: tap an answer in the tray.');
        const i = Number(a.id.slice(8));
        if (!(i >= 0 && i < p.options.length)) return R(s, false, 'Tap one of the answers.');
        const s2 = clone(s);
        s2.pred[p.id] = i;
        return R(s2, true, `You predicted: ${p.options[i]}. Let’s find out!`, [{ type: 'predict' }]);
      }
      if (exp.done(s)) return R(s, false, 'This level is finished.');
      const r = base.apply(s, a);
      if (!r.ok) return r;
      const before = base.step(s);
      const after = base.step(r.state);
      let fb = r.feedback;
      for (const q of preds(s)) {
        if (q.at >= before && q.at < after && q.id in r.state.pred) {
          const right = r.state.pred[q.id] === q.answer;
          fb += right ? ' Your prediction was right!' : ` You predicted “${q.options[r.state.pred[q.id]]}”. ${q.why}`;
        }
      }
      return { ...r, feedback: fb };
    },
    done: (s) => base.step(s) >= base.steps(s).length,
    base,
  };
  return exp;
}

// ================================================================ colour change
export const COLOURS = { empty: null, purple: '#6d3fa6', pink: '#e8459b', green: '#2fb37c' };
const TYPE_COLOUR = { acid: 'pink', neutral: 'purple', base: 'green' };
const TYPE_WORD = { acid: 'an acid', neutral: 'neutral', base: 'a base' };
const CC_TESTS = {
  1: { vinegar: { label: 'Vinegar', type: 'acid', cup: 0 }, water: { label: 'Water', type: 'neutral', cup: 1 }, soda: { label: 'Baking soda', type: 'base', cup: 2 } },
  2: { lemon: { label: 'Lemon juice', type: 'acid' }, sugar: { label: 'Sugar water', type: 'neutral' }, soap: { label: 'Soapy water', type: 'base' } },
  3: { bottleA: { label: 'Bottle A' }, bottleB: { label: 'Bottle B' }, bottleC: { label: 'Bottle C' } },
};
/** The test liquids for this state's level, each with its acid/neutral/base type. */
export function ccTests(s) {
  const t = clone(CC_TESTS[s.lv]);
  if (s.lv === 3) Object.keys(t).forEach((k, i) => { t[k].type = s.mix[i]; });
  return t;
}

const colourChange = define({
  id: 'colour-change',
  init: (lv) => ({ cups: ['empty', 'empty', 'empty'], added: [null, null, null], classified: [null, null, null], mix: lv === 3 ? shuffle(['acid', 'neutral', 'base']) : null }),
  steps(s) {
    if (s.lv === 1) {
      return [
        { id: 'juice', prompt: 'Pour purple cabbage juice into all three cups.' },
        { id: 'vinegar', prompt: 'Add vinegar to cup 1.' },
        { id: 'water', prompt: 'Add water to cup 2.' },
        { id: 'soda', prompt: 'Add baking soda to cup 3.' },
      ];
    }
    return [
      { id: 'juice', prompt: 'Pour purple cabbage juice into all three cups.' },
      { id: 'test', prompt: s.lv === 3 ? 'Add a different mystery bottle to each cup.' : 'Add a different test liquid to each cup.' },
      { id: 'classify', prompt: 'Decide what each liquid is.' },
    ];
  },
  step(s) {
    if (s.cups.includes('empty')) return 0;
    if (s.lv === 1) {
      if (s.added[0] !== 'vinegar') return 1;
      if (s.added[1] !== 'water') return 2;
      if (s.added[2] !== 'soda') return 3;
      return 4;
    }
    if (s.added.includes(null)) return 1;
    if (s.classified.includes(null)) return 2;
    return 3;
  },
  predictions: {
    2: [{ at: 1, id: 'lemon', q: 'Before you test: what colour will lemon juice turn the cabbage juice?', options: ['Pink', 'Purple', 'Green'], answer: 0, why: 'Lemon juice is an acid, and acids turn cabbage juice pink.' }],
  },
  promptFor(s) {
    if (s.lv === 1 || this.step(s) !== 2) return undefined;
    const k = s.classified.indexOf(null);
    return `Cup ${k + 1} turned ${s.cups[k]}. Is that liquid an acid, neutral or a base?`;
  },
  options(s) {
    const tests = ccTests(s);
    const i = this.step(s);
    const cups = [0, 1, 2].map((k) => ({ id: `cup${k + 1}`, label: `Cup ${k + 1}` }));
    if (s.lv > 1 && i === 2) {
      return { items: [], targets: [], controls: [{ id: 'class-acid', label: 'Acid' }, { id: 'class-neutral', label: 'Neutral' }, { id: 'class-base', label: 'Base' }] };
    }
    const unused = Object.keys(tests).filter((k) => !s.added.includes(k));
    return { items: [{ id: 'juice', label: 'Cabbage juice' }, ...list(tests, s.lv === 1 ? Object.keys(tests) : unused)], targets: cups, controls: [] };
  },
  apply(s0, a) {
    const s = clone(s0);
    const tests = ccTests(s);
    if (a.type === 'control' && a.id.startsWith('class-')) {
      if (s.lv === 1 || this.step(s) !== 2) return R(s0, false, 'Finish adding the liquids first.');
      const k = s.classified.indexOf(null);
      const truth = tests[s.added[k]].type;
      const pick = a.id.slice(6);
      if (pick !== truth) return R(s0, false, 'Look at the colour again: pink means acid, purple means neutral, green means base.');
      s.classified[k] = truth;
      return R(s, true, `Yes! ${tests[s.added[k]].label} is ${TYPE_WORD[truth]}.`, [{ type: 'label', cup: k, kind: truth }]);
    }
    if (a.type !== 'drop') return R(s0, false, 'Drag a bottle onto a cup.');
    const cup = { cup1: 0, cup2: 1, cup3: 2 }[a.target];
    if (cup === undefined) return R(s0, false, 'Pour it into one of the cups.');
    if (a.item === 'juice') {
      if (s.cups[cup] !== 'empty') return R(s0, false, 'That cup already has juice. Try an empty cup.');
      s.cups[cup] = 'purple';
      return R(s, true, 'The juice is purple.', [{ type: 'colour', cup, colour: 'purple' }]);
    }
    const t = tests[a.item];
    if (!t) return R(s0, false, 'Pick a bottle.');
    if (this.step(s) === 0) return R(s0, false, 'First fill every cup with cabbage juice.');
    if (s.lv === 1) {
      if (cup !== t.cup) return R(s0, false, `For this test, the ${t.label.toLowerCase()} goes in cup ${t.cup + 1}.`);
      if (s.added[cup] === a.item) return R(s0, false, 'You already added that. Try the next step.');
    } else {
      if (s.added[cup]) return R(s0, false, 'That cup already has a test liquid. Pick another cup.');
      if (s.added.includes(a.item)) return R(s0, false, 'You already used that bottle. Try another one.');
    }
    s.added[cup] = a.item;
    const colour = TYPE_COLOUR[t.type];
    s.cups[cup] = colour;
    const events = [{ type: 'colour', cup, colour }];
    if (t.type === 'base') events.push({ type: 'fizz', cup });
    let msg;
    if (s.lv === 1) msg = { acid: 'Pink! Vinegar is an acid.', neutral: 'Still purple. Water is neutral.', base: 'Green! Baking soda is a base.' }[t.type];
    else if (s.lv === 2) msg = `${t.label} turned the juice ${colour}.`;
    else msg = `${t.label} turned the juice ${colour}. What could that mean?`;
    return R(s, true, msg, events);
  },
});

// ================================================================ density tower
// Densities in g/cm³ (approximate household values).
export const LIQUIDS = {
  honey: { label: 'Honey', density: 1.42, colour: '#e9a623' },
  soap: { label: 'Dish soap', density: 1.06, colour: '#3fbf5a' },
  water: { label: 'Blue water', density: 1.0, colour: '#3c8dde' },
  oil: { label: 'Cooking oil', density: 0.92, colour: '#f3dd6b' },
};
export const FLOATERS = {
  cork: { label: 'Cork', density: 0.24 },
  bead: { label: 'Plastic bead', density: 0.95 },
  nut: { label: 'Metal nut', density: 7.8 },
  grape: { label: 'Grape', density: 1.08 },
};
export const DENSITY_OBJECTS = { 1: ['cork', 'bead', 'nut'], 2: ['grape', 'cork', 'bead'], 3: [] };

/** Liquids in the jar, ordered bottom to top by density (heaviest first). */
export function settle(poured) {
  return [...poured].sort((a, b) => LIQUIDS[b].density - LIQUIDS[a].density);
}

/**
 * Where an object comes to rest: the index (bottom = 0) of the layer it sits
 * on top of plus one, -1 if it sinks to the bottom, layers.length if it floats on top.
 */
export function restingLayer(layers, density) {
  for (let i = layers.length - 1; i >= 0; i--) {
    if (LIQUIDS[layers[i]].density > density) return i + 1;
  }
  return -1;
}

const density = define({
  id: 'density-tower',
  init: () => ({ poured: [], dropped: {}, won: false }),
  steps(s) {
    if (s.lv === 3) return [{ id: 'build', prompt: 'Build a tower of exactly three liquids with the blue water in the middle.' }];
    const objs = DENSITY_OBJECTS[s.lv].map((k) => FLOATERS[k].label.toLowerCase());
    return [
      { id: 'pour', prompt: 'Pour all four liquids into the tall jar, in any order you like.' },
      { id: 'drop', prompt: `Drop the ${objs[0]}, the ${objs[1]} and the ${objs[2]} into the jar.` },
    ];
  },
  step(s) {
    if (s.lv === 3) return s.won ? 1 : 0;
    if (s.poured.length < 4) return 0;
    if (Object.keys(s.dropped).length < 3) return 1;
    return 2;
  },
  predictions: {
    2: [
      { at: 0, id: 'bottom', q: 'Before you pour: which liquid will end up at the bottom?', options: ['Honey', 'Dish soap', 'Blue water', 'Cooking oil'], answer: 0, why: 'Honey is the densest, so it sinks below the rest.' },
      { at: 1, id: 'grape', q: 'Where will the grape stop?', options: ['Floating on the oil', 'On the water layer', 'On the honey layer'], answer: 2, why: 'A grape is denser than oil, water and soap, but lighter than honey.' },
    ],
  },
  options(s) {
    const liquids = Object.keys(LIQUIDS).filter((k) => !s.poured.includes(k));
    const jar = [{ id: 'jar', label: 'Tall jar' }];
    if (s.lv === 3) {
      return {
        items: s.poured.length < 3 ? list(LIQUIDS, liquids) : [],
        targets: s.poured.length < 3 ? jar : [],
        controls: s.poured.length ? [{ id: 'empty', label: 'Empty the jar' }] : [],
      };
    }
    if (this.step(s) === 0) return { items: list(LIQUIDS, liquids), targets: jar, controls: [] };
    return { items: list(FLOATERS, DENSITY_OBJECTS[s.lv].filter((k) => !(k in s.dropped))), targets: jar, controls: [] };
  },
  apply(s0, a) {
    const s = clone(s0);
    if (a.type === 'control' && a.id === 'empty') {
      if (s.lv !== 3 || !s.poured.length) return R(s0, false, 'There is nothing to empty.');
      s.poured = [];
      return R(s, true, 'The jar is empty and clean. Try another three liquids.', [{ type: 'empty' }]);
    }
    if (a.type !== 'drop' || a.target !== 'jar') return R(s0, false, 'Drop it into the tall jar.');
    if (a.item in LIQUIDS) {
      if (s.poured.includes(a.item)) return R(s0, false, 'That one is already in the jar.');
      if (s.lv === 3 && s.poured.length >= 3) return R(s0, false, 'Three liquids is the limit. Empty the jar to try again.');
      if (s.lv !== 3 && this.step(s) > 0) return R(s0, false, 'All the liquids are in.');
      s.poured.push(a.item);
      const layers = settle(s.poured);
      const where = layers.indexOf(a.item);
      const L = LIQUIDS[a.item].label;
      let msg =
        layers.length === 1 ? `${L} is in.`
          : where === 0 ? `${L} sank to the bottom. It is the heaviest so far.`
            : where === layers.length - 1 ? `${L} floats on top. It is the lightest so far.`
              : `${L} settled in the middle.`;
      if (s.lv === 3 && layers.length === 3) {
        if (layers[1] === 'water') {
          s.won = true;
          msg = `Water in the middle! ${LIQUIDS[layers[0]].label} is denser than water, and ${LIQUIDS[layers[2]].label.toLowerCase()} is lighter.`;
        } else {
          msg = `Three layers, but the water is not in the middle. Empty the jar and try a different three.`;
        }
      }
      return R(s, true, msg, [{ type: 'layers', layers }]);
    }
    if (a.item in FLOATERS) {
      if (!DENSITY_OBJECTS[s.lv].includes(a.item)) return R(s0, false, 'Pick something from the dish.');
      if (this.step(s) < 1) return R(s0, false, 'Pour all four liquids first.');
      if (a.item in s.dropped) return R(s0, false, 'That is already in the jar.');
      const layers = settle(s.poured);
      const at = restingLayer(layers, FLOATERS[a.item].density);
      s.dropped[a.item] = at;
      const label = FLOATERS[a.item].label.toLowerCase();
      const msg =
        at === -1 ? `The ${label} sank all the way to the bottom. It is denser than every liquid.`
          : at >= layers.length ? `The ${label} floats on the very top.`
            : `The ${label} stopped on the ${LIQUIDS[layers[at - 1]].label.toLowerCase()} layer.`;
      return R(s, true, msg, [{ type: 'object', item: a.item, at }]);
    }
    return R(s0, false, 'Pick something to pour or drop.');
  },
});

// ================================================================ ramps
export const RAMP_LENGTH_M = 1.2;
export const ANGLES = [10, 20, 30];

/** Seconds for a solid ball to roll from rest down a ramp of the given angle. */
export function rollTime(angleDeg, length = RAMP_LENGTH_M) {
  const a = (5 / 7) * 9.81 * Math.sin((angleDeg * Math.PI) / 180); // rolling without slipping
  return Math.sqrt((2 * length) / a);
}

const ramps = define({
  id: 'ramps',
  init: () => ({ angle: 20, runs: [], answer: null }),
  steps(s) {
    if (s.lv === 1) {
      return [
        { id: 'low', prompt: 'Set the ramp to 10° and roll the ball.' },
        { id: 'high', prompt: 'Now set the ramp to 30° and roll the ball again.' },
        { id: 'compare', prompt: 'Which roll was faster? Tap your answer.' },
      ];
    }
    if (s.lv === 2) {
      return [
        { id: 'all', prompt: 'Roll the ball at all three angles: 10°, 20° and 30°.' },
        { id: 'slowest', prompt: 'Which angle was the slowest? Tap your answer.' },
      ];
    }
    return [{ id: 'target', prompt: 'Challenge: make the ball take about 1 second to reach the finish.' }];
  },
  step(s) {
    const did = (d) => s.runs.some((r) => r.angle === d);
    if (s.lv === 1) {
      if (!did(10)) return 0;
      if (!did(30)) return 1;
      return s.answer === 'steep' ? 3 : 2;
    }
    if (s.lv === 2) {
      if (!ANGLES.every(did)) return 0;
      return s.answer === '10' ? 2 : 1;
    }
    return did(20) ? 1 : 0;
  },
  predictions: {
    2: [{ at: 0, id: 'fastest', q: 'Before you roll: which angle will be fastest?', options: ['10°', '20°', '30°'], answer: 2, why: 'The steepest ramp gives gravity the biggest pull along the slope.' }],
  },
  options(s) {
    const i = this.step(s);
    if (s.lv === 1 && i === 2) return { items: [], targets: [], controls: [{ id: 'answer-gentle', label: '10° was faster' }, { id: 'answer-steep', label: '30° was faster' }] };
    if (s.lv === 2 && i === 1) return { items: [], targets: [], controls: ANGLES.map((d) => ({ id: `slowest-${d}`, label: `${d}° was slowest` })) };
    return {
      items: [],
      targets: [],
      controls: [...ANGLES.map((d) => ({ id: `angle-${d}`, label: `${d}°`, pressed: s.angle === d })), { id: 'roll', label: 'Roll the ball' }],
    };
  },
  apply(s0, a) {
    if (a.type !== 'control') return R(s0, false, 'Use the buttons to set the angle and roll.');
    const s = clone(s0);
    if (a.id.startsWith('angle-')) {
      const d = Number(a.id.slice(6));
      if (!ANGLES.includes(d)) return R(s0, false, 'Pick 10°, 20° or 30°.');
      s.angle = d;
      return R(s, true, `Ramp set to ${d}°.`, [{ type: 'angle', angle: d }]);
    }
    if (a.id === 'roll') {
      const t = Math.round(rollTime(s.angle) * 100) / 100;
      s.runs.push({ angle: s.angle, time: t });
      let msg = `At ${s.angle}° the ball took ${t.toFixed(2)} seconds.`;
      if (s.lv === 3) {
        if (t > 1.1) msg += ' Too slow! Make the ramp steeper.';
        else if (t < 0.9) msg += ' Too fast! Make the ramp less steep.';
        else msg += ' That is about 1 second. Challenge complete!';
      }
      return R(s, true, msg, [{ type: 'roll', angle: s.angle, time: t }]);
    }
    if (a.id === 'answer-steep' || a.id === 'answer-gentle') {
      if (s.lv !== 1 || this.step(s) < 2) return R(s0, false, 'Roll at 10° and at 30° first.');
      if (a.id === 'answer-gentle') return R(s0, false, 'Look at the times again. The smaller number is faster.');
      s.answer = 'steep';
      return R(s, true, 'Right! A steeper ramp pulls the ball down harder, so it speeds up faster.');
    }
    if (a.id.startsWith('slowest-')) {
      if (s.lv !== 2 || this.step(s) < 1) return R(s0, false, 'Roll at all three angles first.');
      if (a.id !== 'slowest-10') return R(s0, false, 'Check the times: the slowest roll has the biggest number.');
      s.answer = '10';
      return R(s, true, 'Yes! The gentlest slope, 10°, was the slowest.');
    }
    return R(s0, false, 'Try another button.');
  },
});

// ================================================================ magnets
export const MAGNET_SETS = {
  1: {
    paperclip: { label: 'Paper clip', material: 'steel', magnetic: true },
    nail: { label: 'Iron nail', material: 'iron', magnetic: true },
    bolt: { label: 'Steel bolt', material: 'steel', magnetic: true },
    foil: { label: 'Aluminium foil', material: 'aluminium', magnetic: false },
    eraser: { label: 'Rubber eraser', material: 'rubber', magnetic: false },
    wire: { label: 'Copper wire', material: 'copper', magnetic: false },
  },
  2: {
    pin: { label: 'Safety pin', material: 'steel', magnetic: true },
    washer: { label: 'Steel washer', material: 'steel', magnetic: true },
    screw: { label: 'Iron screw', material: 'iron', magnetic: true },
    marble: { label: 'Glass marble', material: 'glass', magnetic: false },
    button: { label: 'Plastic button', material: 'plastic', magnetic: false },
    brasskey: { label: 'Brass key', material: 'brass', magnetic: false },
  },
  3: {
    paper: { label: 'Paper', magnetic: true, why: 'The pull goes straight through thin paper. The clip still jumps to the magnet.' },
    card: { label: 'Cardboard', magnetic: true, why: 'The pull gets through cardboard too.' },
    plastic: { label: 'Plastic sheet', magnetic: true, why: 'Magnetism passes through plastic.' },
    book: { label: 'Thick book', magnetic: false, why: 'The book is too thick. The clip is too far away to feel the pull.' },
    steel: { label: 'Steel sheet', magnetic: false, why: 'The steel sheet soaks up the pull, so the clip does not move.' },
  },
};
export const MAGNET_ITEMS = MAGNET_SETS[1];

const magnets = define({
  id: 'magnets',
  init: () => ({ tested: {} }),
  steps: (s) => [{ id: 'test', prompt: s.lv === 3 ? 'Put each sheet between the magnet and the paper clip. Does the pull get through?' : 'Touch each object to the magnet to see if it sticks.' }],
  step: (s) => (Object.keys(s.tested).length < Object.keys(MAGNET_SETS[s.lv]).length ? 0 : 1),
  predictions: {
    2: [{ at: 0, id: 'which', q: 'Before you test: what will the magnet pull?', options: ['Every metal thing', 'Only things with iron or steel in them', 'Nothing small'], answer: 1, why: 'Only iron, steel and a few other metals are magnetic. Brass is a metal, but it is not.' }],
  },
  options(s) {
    const set = MAGNET_SETS[s.lv];
    return { items: list(set, Object.keys(set).filter((k) => !(k in s.tested))), targets: [{ id: 'magnet', label: 'Magnet' }], controls: [] };
  },
  apply(s0, a) {
    if (a.type !== 'drop' || a.target !== 'magnet') return R(s0, false, 'Bring it to the magnet.');
    const it = MAGNET_SETS[s0.lv][a.item];
    if (!it) return R(s0, false, 'Pick something from the tray.');
    if (a.item in s0.tested) return R(s0, false, 'You tested that one already.');
    const s = clone(s0);
    s.tested[a.item] = it.magnetic;
    let msg;
    if (s.lv === 3) msg = it.why;
    else if (it.magnetic) msg = `It sticks! The ${it.label.toLowerCase()} has ${it.material} in it.`;
    else msg = `No pull. ${it.material[0].toUpperCase() + it.material.slice(1)} is not magnetic.`;
    return R(s, true, msg, [{ type: 'magnet', item: a.item, sticks: it.magnetic }]);
  },
});

// ================================================================ plant growth
export const POTS = {
  potA: { label: 'Pot A', light: true },
  potB: { label: 'Pot B', light: false },
  potC: { label: 'Pot C', light: true },
};
export const GROW_DAYS = 7;

/**
 * Height in cm and look of a bean seedling after `day` days.
 * light: true | false | 'side' (light from one side only)
 * water: false/0 = dry, true/1 = just right, 3+ = flooded
 */
export function plantAt(day, light, water) {
  const w = water === true ? 1 : water === false ? 0 : water;
  if (day <= 0) return { height: 0, colour: 'soil', wilted: false, bend: 0 };
  if (!w) return { height: Math.min(1, 0.4 * day), colour: 'brown', wilted: day >= 3, bend: 0 };
  if (w >= 3) return { height: +Math.min(2.6, 0.65 * day).toFixed(1), colour: day >= 4 ? 'pale' : 'green', wilted: day >= 5, bend: 0 };
  if (!light) return { height: +(1.3 * day).toFixed(1), colour: 'pale', wilted: false, bend: 0 }; // tall, thin, yellow
  return { height: +(1.1 * day).toFixed(1), colour: 'green', wilted: false, bend: light === 'side' ? +Math.min(1, day / GROW_DAYS).toFixed(2) : 0 };
}

const plants = define({
  id: 'plant-growth',
  init: () => ({ watered: [], cans: { potA: 0, potB: 0, potC: 0 }, boxed: false, day: 0, pick: null, answer: null }),
  pots: (s) => (s.lv === 3 ? ['potA', 'potB'] : Object.keys(POTS)),
  steps(s) {
    if (s.lv === 1) {
      return [
        { id: 'water', prompt: 'Water Pot A and Pot B. Leave Pot C dry.' },
        { id: 'dark', prompt: 'Put the dark box over Pot B.' },
        { id: 'grow', prompt: 'Tap “Next day” until a week has passed.' },
        { id: 'pick', prompt: 'Which plant is the healthiest? Tap its pot.' },
      ];
    }
    if (s.lv === 2) {
      return [
        { id: 'water', prompt: 'Water Pot A once and Pot B three times. Leave Pot C dry.' },
        { id: 'grow', prompt: 'Tap “Next day” until a week has passed.' },
        { id: 'pick', prompt: 'Which plant is the healthiest? Tap its pot.' },
      ];
    }
    return [
      { id: 'water', prompt: 'Water Pot A and Pot B.' },
      { id: 'box', prompt: 'Put the box with a window in its side over Pot B.' },
      { id: 'grow', prompt: 'Tap “Next day” until a week has passed.' },
      { id: 'why', prompt: 'Pot B grew sideways. Why?' },
    ];
  },
  step(s) {
    if (s.lv === 2) {
      if (s.cans.potA !== 1 || s.cans.potB !== 3) return 0;
      if (s.day < GROW_DAYS) return 1;
      return s.pick === 'potA' ? 3 : 2;
    }
    if (!(s.watered.includes('potA') && s.watered.includes('potB'))) return 0;
    if (!s.boxed) return 1;
    if (s.day < GROW_DAYS) return 2;
    if (s.lv === 1) return s.pick === 'potA' ? 4 : 3;
    return s.answer === 'light' ? 4 : 3;
  },
  predictions: {
    2: [{ at: 1, id: 'best', q: 'Before the week starts: which plant will grow best?', options: ['Pot A, one can', 'Pot B, three cans', 'Pot C, no water'], answer: 0, why: 'Too much water floods the soil, so the roots cannot get the air they need.' }],
  },
  water(s, pot) {
    return s.lv === 2 ? s.cans[pot] : s.watered.includes(pot);
  },
  lightFor(s, pot) {
    if (pot !== 'potB') return true;
    if (s.lv === 3) return s.boxed ? 'side' : true;
    if (s.lv === 2) return true;
    return !s.boxed;
  },
  options(s) {
    const i = this.step(s);
    const pots = this.pots(s);
    const potList = (ids) => ids.map((id) => ({ id, label: POTS[id].label }));
    const pickStep = s.lv === 2 ? 2 : 3;
    const growStep = s.lv === 2 ? 1 : 2;
    if (i === 0) {
      // Pot C is offered too, so a child who tries it hears why it stays dry.
      const targets = s.lv === 2 ? pots : pots.filter((p) => !s.watered.includes(p));
      return { items: [{ id: 'can', label: 'Watering can' }], targets: potList(targets), controls: [] };
    }
    if (i === growStep) return { items: [], targets: [], controls: [{ id: 'next-day', label: 'Next day' }] };
    if (s.lv !== 2 && i === 1) return { items: [{ id: 'box', label: s.lv === 3 ? 'Box with a window' : 'Dark box' }], targets: potList(pots), controls: [] };
    if (i === pickStep && s.lv !== 3) return { items: [], targets: [], controls: pots.map((id) => ({ id: `pick-${id}`, label: POTS[id].label })) };
    if (s.lv === 3 && i === 3) {
      return { items: [], targets: [], controls: [{ id: 'why-light', label: 'It grew toward the light' }, { id: 'why-wind', label: 'The wind pushed it' }, { id: 'why-heavy', label: 'It got too heavy' }] };
    }
    return NONE;
  },
  apply(s0, a) {
    const s = clone(s0);
    const i = this.step(s);
    const pots = this.pots(s);
    if (a.type === 'drop' && a.item === 'can') {
      if (!pots.includes(a.target)) return R(s0, false, 'Water one of the pots.');
      if (s.day > 0) return R(s0, false, 'The test has started. Keep everything the same.');
      if (a.target === 'potC') return R(s0, false, 'Pot C stays dry. It shows what happens without water.');
      if (s.lv === 2) {
        const max = a.target === 'potA' ? 1 : 3;
        if (s.cans[a.target] >= max) return R(s0, false, a.target === 'potA' ? 'Pot A has had its one can. That is just right.' : 'Pot B has had three cans already. That is plenty!');
        s.cans[a.target] += 1;
        const n = s.cans[a.target];
        const msg = a.target === 'potA' ? 'Pot A has one can of water.' : n < 3 ? `Pot B: ${n} can${n > 1 ? 's' : ''}. Keep going.` : 'Pot B has three cans. The soil is soaking wet!';
        return R(s, true, msg, [{ type: 'water', pot: a.target, amount: n }]);
      }
      if (s.watered.includes(a.target)) return R(s0, false, 'That pot is already watered.');
      s.watered.push(a.target);
      return R(s, true, `${POTS[a.target].label} is watered.`, [{ type: 'water', pot: a.target }]);
    }
    if (a.type === 'drop' && a.item === 'box') {
      if (s.lv === 2) return R(s0, false, 'No box this time.');
      if (i < 1) return R(s0, false, 'Water Pot A and Pot B first.');
      if (a.target !== 'potB') return R(s0, false, s.lv === 3 ? 'The box goes over Pot B, so its light comes only from the window.' : 'The dark box goes over Pot B, so we can compare light and no light.');
      if (s.boxed) return R(s0, false, 'Pot B is already covered.');
      s.boxed = true;
      return R(s, true, s.lv === 3 ? 'Pot B now gets light only from the window on one side.' : 'Pot B is in the dark now.', [{ type: 'box' }]);
    }
    if (a.type === 'control' && a.id === 'next-day') {
      const growStep = s.lv === 2 ? 1 : 2;
      if (i < growStep) return R(s0, false, 'Set up the pots first.');
      if (s.day >= GROW_DAYS) return R(s0, false, 'A week has passed. Look at your plants!');
      s.day += 1;
      const heights = Object.fromEntries(pots.map((p) => [p, plantAt(s.day, this.lightFor(s, p), this.water(s, p))]));
      const msg = s.day === GROW_DAYS ? 'Day 7. A week has passed. Compare the plants.' : `Day ${s.day}.`;
      return R(s, true, msg, [{ type: 'grow', day: s.day, plants: heights }]);
    }
    if (a.type === 'control' && a.id.startsWith('pick-')) {
      if (s.lv === 3 || i < (s.lv === 2 ? 2 : 3)) return R(s0, false, 'Let the plants grow for a week first.');
      const pot = a.id.slice(5);
      if (pot === 'potB') return R(s0, false, s.lv === 2 ? 'Pot B got too much water. Its roots could not breathe, so its leaves turned yellow.' : 'Pot B is tall, but its leaves are pale and thin. Plants need light to make food.');
      if (pot === 'potC') return R(s0, false, 'Pot C wilted. Plants need water too.');
      s.pick = 'potA';
      return R(s, true, s.lv === 2 ? 'Yes! Pot A got just the right amount of water.' : 'Yes! Pot A had light and water, so it grew strong and green.');
    }
    if (a.type === 'control' && a.id.startsWith('why-')) {
      if (s.lv !== 3 || i < 3) return R(s0, false, 'Let the plants grow for a week first.');
      if (a.id !== 'why-light') return R(s0, false, 'Look where the window is. What comes in through it?');
      s.answer = 'light';
      return R(s, true, 'Yes! Plants grow toward light. Pot B bent toward the window to reach it.');
    }
    return R(s0, false, 'Try the next step.');
  },
});

// ================================================================ water cycle
export const CYCLE = ['evaporation', 'condensation', 'precipitation', 'collection'];
export const SNOW_CYCLE = ['evaporation', 'condensation', 'snowfall', 'melting', 'collection'];
const CYCLE_STEP = {
  evaporation: { target: 'sun', prompt: 'Tap the sun to warm the sea.', fact: 'The sun warms the sea. Water turns into vapour and rises. That is evaporation.' },
  condensation: { target: 'sky', prompt: 'Tap the cold sky to cool the vapour.', fact: 'High up the air is cold. The vapour cools into tiny drops and makes a cloud. That is condensation.' },
  precipitation: { target: 'cloud', prompt: 'Tap the cloud when it is heavy.', fact: 'The drops join and get heavy, so they fall as rain. That is precipitation.' },
  snowfall: { target: 'snow', prompt: 'It is −5 °C on the mountain. Will the cloud drop rain or snow?', fact: 'Below freezing, the drops turn to ice and fall as snow. Snow is precipitation too.' },
  melting: { target: 'sun', prompt: 'Spring is here. Tap the sun to warm the mountain.', fact: 'The spring sun melts the snow. The meltwater runs downhill.' },
  collection: { target: 'river', prompt: 'Tap the river to send the water back to the sea.', fact: 'Water runs into rivers and back to the sea. That is collection. Then it starts again!' },
};

const waterCycle = define({
  id: 'water-cycle',
  init: () => ({ stage: 0 }),
  stages: (s) => (s.lv === 3 ? SNOW_CYCLE : CYCLE),
  steps(s) {
    return this.stages(s).map((id) => ({ id, prompt: s.lv === 2 ? 'Make the water go round the cycle. What happens next? Tap it.' : CYCLE_STEP[id].prompt }));
  },
  step: (s) => s.stage,
  predictions: {
    2: [{ at: 0, id: 'first', q: 'Before you start: what happens first in the water cycle?', options: ['Rain falls', 'The sun warms the water', 'Clouds form'], answer: 1, why: 'Water has to rise into the sky as vapour before clouds or rain can happen.' }],
  },
  options(s) {
    const base = [{ id: 'sun', label: 'Sun' }, { id: 'sky', label: 'Cold sky' }];
    if (s.lv === 3) return { items: [], targets: [], controls: [...base, { id: 'rain', label: 'Make rain' }, { id: 'snow', label: 'Make snow' }, { id: 'river', label: 'River' }] };
    return { items: [], targets: [], controls: [...base, { id: 'cloud', label: 'Cloud' }, { id: 'river', label: 'River' }] };
  },
  apply(s0, a) {
    if (a.type !== 'control') return R(s0, false, 'Tap part of the picture.');
    const name = this.stages(s0)[s0.stage];
    const want = CYCLE_STEP[name];
    if (a.id !== want.target) {
      if (s0.lv === 3 && name === 'snowfall' && a.id === 'rain') return R(s0, false, 'Look at the thermometer: it is below freezing on the mountain. Would water fall as rain?');
      if (s0.lv === 2) return R(s0, false, 'Not yet. What has to happen before that?');
      return R(s0, false, `Not yet. ${want.prompt}`);
    }
    return R({ ...s0, stage: s0.stage + 1 }, true, want.fact, [{ type: 'cycle', stage: name }]);
  },
});

// ================================================================ states of matter
export const SOM_HEAT = [-10, 0, 20, 60, 100];
export const SOM_COOL = [20, 10, 0, -10];
const SOM_TEXT = {
  heat: { 0: '0 °C: the ice is melting into water.', 20: '20 °C: all the ice has melted. Now it is liquid water.', 60: '60 °C: the water is getting hot. Tiny bubbles appear.', 100: '100 °C: the water is boiling! The big bubbles are steam, a gas.' },
  cool: { 10: '10 °C: the water is getting cold.', 0: '0 °C: ice crystals are forming. The water is freezing.', '-10': '−10 °C: the water is frozen solid. Look how high the ice is now.' },
};
/** Solid, liquid or gas at a temperature (0 °C is the in-between moment). */
export function phaseAt(t) {
  if (t < 0) return 'solid';
  if (t === 0) return 'mixed';
  if (t < 100) return 'liquid';
  return 'gas';
}

const statesOfMatter = define({
  id: 'states-of-matter',
  init: (lv) => ({ temp: lv === 3 ? 20 : -10, lid: false, answer: null }),
  steps(s) {
    if (s.lv === 3) {
      return [
        { id: 'freeze', prompt: 'Put the water in the freezer: tap “Cool down” until it freezes solid.' },
        { id: 'space', prompt: 'Look at the ice and the dotted line where the water was. Did it take up more space or less?' },
      ];
    }
    return [
      { id: 'melt', prompt: 'Heat the ice until it has all melted.' },
      { id: 'boil', prompt: 'Keep heating until the water boils.' },
      { id: 'lid', prompt: 'Hold the cold lid over the steam.' },
    ];
  },
  step(s) {
    if (s.lv === 3) {
      if (s.temp > -10) return 0;
      return s.answer === 'more' ? 2 : 1;
    }
    if (s.temp < 20) return 0;
    if (s.temp < 100) return 1;
    return s.lid ? 3 : 2;
  },
  predictions: {
    2: [
      { at: 0, id: 'melt', q: 'Before you heat it: at what temperature does ice melt?', options: ['0 °C', '50 °C', '100 °C'], answer: 0, why: 'Ice melts at 0 °C.' },
      { at: 1, id: 'boil', q: 'At what temperature will the water boil?', options: ['50 °C', '100 °C', '200 °C'], answer: 1, why: 'Water boils at 100 °C at sea level.' },
      { at: 2, id: 'lid', q: 'What will appear on the cold lid?', options: ['Ice', 'Water drops', 'Smoke'], answer: 1, why: 'When steam touches something cold it turns back into water drops.' },
    ],
  },
  options(s) {
    const i = this.step(s);
    if (s.lv === 3) {
      if (i === 0) return { items: [], targets: [], controls: [{ id: 'cool', label: 'Cool down' }] };
      return { items: [], targets: [], controls: [{ id: 'space-more', label: 'More space' }, { id: 'space-less', label: 'Less space' }, { id: 'space-same', label: 'The same' }] };
    }
    if (i < 2) return { items: [], targets: [], controls: [{ id: 'heat', label: 'Turn up the heat' }] };
    return { items: [{ id: 'lid', label: 'Cold lid' }], targets: [{ id: 'beaker', label: 'Beaker' }], controls: [] };
  },
  apply(s0, a) {
    const s = clone(s0);
    if (a.type === 'control' && a.id === 'heat') {
      if (s.lv === 3) return R(s0, false, 'This time we are cooling, not heating.');
      const k = SOM_HEAT.indexOf(s.temp);
      if (k < 0 || k >= SOM_HEAT.length - 1) return R(s0, false, 'It is already boiling. Now catch the steam with the cold lid.');
      s.temp = SOM_HEAT[k + 1];
      return R(s, true, SOM_TEXT.heat[s.temp], [{ type: 'temp', temp: s.temp }]);
    }
    if (a.type === 'control' && a.id === 'cool') {
      if (s.lv !== 3) return R(s0, false, 'This time we are heating.');
      const k = SOM_COOL.indexOf(s.temp);
      if (k < 0 || k >= SOM_COOL.length - 1) return R(s0, false, 'It is frozen solid already.');
      s.temp = SOM_COOL[k + 1];
      return R(s, true, SOM_TEXT.cool[s.temp], [{ type: 'temp', temp: s.temp }]);
    }
    if (a.type === 'drop' && a.item === 'lid') {
      if (a.target !== 'beaker') return R(s0, false, 'Hold the lid over the beaker.');
      if (s.lv === 3 || s.temp < 100) return R(s0, false, 'Wait until the water is boiling and making steam.');
      if (s.lid) return R(s0, false, 'The lid is already there.');
      s.lid = true;
      return R(s, true, 'Water drops form on the cold lid. The steam cooled back into liquid water. That is condensation.', [{ type: 'lid' }]);
    }
    if (a.type === 'control' && a.id.startsWith('space-')) {
      if (s.lv !== 3 || this.step(s) < 1) return R(s0, false, 'Freeze the water first.');
      if (a.id !== 'space-more') return R(s0, false, 'Compare the top of the ice with the dotted line where the water was.');
      s.answer = 'more';
      return R(s, true, 'Right! Water expands when it freezes. That is why ice floats, and why frozen bottles can crack.');
    }
    return R(s0, false, 'Try the button in the tray.');
  },
});

// ================================================================ circuits
export const CONDUCTORS = {
  spoon: { label: 'Metal spoon', material: 'metal', conducts: true },
  ruler: { label: 'Plastic ruler', material: 'plastic', conducts: false },
  foil: { label: 'Kitchen foil', material: 'aluminium', conducts: true },
  eraser: { label: 'Rubber eraser', material: 'rubber', conducts: false },
  coin: { label: 'Copper coin', material: 'copper', conducts: true },
  stick: { label: 'Wooden stick', material: 'wood', conducts: false },
};

const circuits = define({
  id: 'circuits',
  init: (lv) => ({ gaps: { gap1: null, gap2: lv === 2 ? 'wire' : null }, on: lv === 2, tested: {}, bulb2: false, answer: null }),
  steps(s) {
    const build = [
      { id: 'gap1', prompt: 'Drag a wire into the first gap in the circuit.' },
      { id: 'gap2', prompt: 'Now fill the second gap with a wire.' },
      { id: 'switch', prompt: 'Close the switch to complete the circuit.' },
    ];
    if (s.lv === 1) return build;
    if (s.lv === 2) return [{ id: 'test', prompt: 'Put each object into the gap. Does the bulb light up?' }];
    return [...build, { id: 'bulb2', prompt: 'Add a second bulb into the empty bulb holder.' }, { id: 'dim', prompt: 'Look at the bulbs. Are they brighter or dimmer than one bulb on its own?' }];
  },
  step(s) {
    if (s.lv === 2) return Object.keys(s.tested).length < Object.keys(CONDUCTORS).length ? 0 : 1;
    if (!s.gaps.gap1) return 0;
    if (!s.gaps.gap2) return 1;
    if (!s.on) return 2;
    if (s.lv === 1) return 3;
    if (!s.bulb2) return 3;
    return s.answer === 'dimmer' ? 5 : 4;
  },
  predictions: {
    2: [{ at: 0, id: 'conductors', q: 'Before you test: which things will let electricity through?', options: ['Metal things', 'Plastic and wooden things', 'Everything'], answer: 0, why: 'Metals are conductors. Plastic, rubber and wood are insulators.' }],
  },
  options(s) {
    const i = this.step(s);
    if (s.lv === 2) return { items: list(CONDUCTORS, Object.keys(CONDUCTORS).filter((k) => !(k in s.tested))), targets: [{ id: 'gap1', label: 'Gap in the circuit' }], controls: [] };
    if (i < 2) return { items: [{ id: 'wire', label: 'Wire' }], targets: ['gap1', 'gap2'].filter((g) => !s.gaps[g]).map((g) => ({ id: g, label: g === 'gap1' ? 'First gap' : 'Second gap' })), controls: [] };
    if (i === 2) return { items: [], targets: [], controls: [{ id: 'switch', label: 'Close the switch' }] };
    if (i === 3) return { items: [{ id: 'bulb', label: 'Second bulb' }], targets: [{ id: 'socket2', label: 'Empty bulb holder' }], controls: [] };
    return { items: [], targets: [], controls: [{ id: 'answer-brighter', label: 'Brighter' }, { id: 'answer-dimmer', label: 'Dimmer' }, { id: 'answer-same', label: 'The same' }] };
  },
  apply(s0, a) {
    const s = clone(s0);
    if (a.type === 'drop' && s.lv === 2) {
      const it = CONDUCTORS[a.item];
      if (!it || a.target !== 'gap1') return R(s0, false, 'Put an object into the gap.');
      if (a.item in s.tested) return R(s0, false, 'You tested that one already.');
      s.tested[a.item] = it.conducts;
      const msg = it.conducts
        ? `The bulb lights! ${it.material === 'metal' ? 'Metal' : it.material[0].toUpperCase() + it.material.slice(1)} lets electricity flow. It is a conductor.`
        : `No light. ${it.material[0].toUpperCase() + it.material.slice(1)} does not let electricity through. It is an insulator.`;
      return R(s, true, msg, [{ type: 'test', item: a.item, conducts: it.conducts }]);
    }
    if (a.type === 'drop' && a.item === 'wire') {
      if (!(a.target in s.gaps)) return R(s0, false, 'Put the wire into a gap.');
      if (s.gaps[a.target]) return R(s0, false, 'That gap is already filled.');
      s.gaps[a.target] = 'wire';
      return R(s, true, s.gaps.gap1 && s.gaps.gap2 ? 'Both gaps are filled. The loop is nearly complete.' : 'One gap filled.', [{ type: 'gap', gap: a.target }]);
    }
    if (a.type === 'control' && a.id === 'switch') {
      if (!s.gaps.gap1 || !s.gaps.gap2) return R(s0, false, 'There is still a gap. Electricity needs a complete loop.');
      if (s.on) return R(s0, false, 'The switch is already closed.');
      s.on = true;
      return R(s, true, 'The bulb lights up! Electricity flows all the way round the loop.', [{ type: 'light', level: 1 }]);
    }
    if (a.type === 'drop' && a.item === 'bulb') {
      if (s.lv !== 3 || this.step(s) < 3) return R(s0, false, 'Light the first bulb before adding another.');
      if (a.target !== 'socket2') return R(s0, false, 'Put the bulb into the empty bulb holder.');
      s.bulb2 = true;
      return R(s, true, 'Two bulbs are glowing now. Look closely at how bright they are.', [{ type: 'light', level: 0.45, bulb2: true }]);
    }
    if (a.type === 'control' && a.id.startsWith('answer-')) {
      if (s.lv !== 3 || this.step(s) < 4) return R(s0, false, 'Add the second bulb first.');
      if (a.id !== 'answer-dimmer') return R(s0, false, 'Look again: compare them with how bright one bulb was.');
      s.answer = 'dimmer';
      return R(s, true, 'Yes! Two bulbs share the same battery, so each one gets less and glows dimmer.');
    }
    return R(s0, false, 'Try the next step.');
  },
});

// ================================================================ food chain
export const ORGANISMS = {
  sun: { label: 'Sun', look: 'sun' },
  grass: { label: 'Grass', look: 'plant' },
  rabbit: { label: 'Rabbit', look: 'rabbit' },
  fox: { label: 'Fox', look: 'fox' },
  algae: { label: 'Algae', look: 'algae' },
  fish: { label: 'Small fish', look: 'fish' },
  shark: { label: 'Shark', look: 'shark' },
  leaves: { label: 'Oak leaves', look: 'leaves' },
  caterpillar: { label: 'Caterpillar', look: 'caterpillar' },
  bird: { label: 'Bird', look: 'bird' },
};
export const CHAINS = { 1: ['sun', 'grass', 'rabbit', 'fox'], 2: ['sun', 'algae', 'fish', 'shark'], 3: ['sun', 'leaves', 'caterpillar', 'bird'] };
const WHAT_IF = {
  q1: { prompt: 'If all the caterpillars disappeared, what would happen to the birds?', options: [['q1-less', 'They would have less food'], ['q1-bigger', 'They would grow bigger'], ['q1-none', 'Nothing would change']], answer: 'q1-less', fact: 'Right! The birds would have less to eat, so there would be fewer birds.', hint: 'What do the birds eat?' },
  q2: { prompt: 'And what would happen to the oak leaves?', options: [['q2-more', 'More leaves would grow'], ['q2-gone', 'The leaves would disappear'], ['q2-stop', 'The tree would stop growing']], answer: 'q2-more', fact: 'Yes! With no caterpillars eating them, more leaves would be left on the tree.', hint: 'Who was eating the leaves?' },
};

const foodChain = define({
  id: 'food-chain',
  init: (lv) => ({ slots: [null, null, null, null], answers: {}, order: shuffle(CHAINS[lv]) }),
  steps(s) {
    const build = { id: 'build', prompt: 'Put the food chain in order, starting with where the energy comes from.' };
    if (s.lv !== 3) return [build];
    return [build, { id: 'q1', prompt: WHAT_IF.q1.prompt }, { id: 'q2', prompt: WHAT_IF.q2.prompt }];
  },
  step(s) {
    if (s.slots.includes(null)) return 0;
    if (s.lv !== 3) return 1;
    if (!s.answers.q1) return 1;
    if (!s.answers.q2) return 2;
    return 3;
  },
  predictions: {
    2: [{ at: 0, id: 'top', q: 'Before you build it: which ocean animal will be at the end of the chain?', options: ['Small fish', 'Shark', 'Algae'], answer: 1, why: 'The shark eats the fish, and nothing in this chain eats the shark.' }],
  },
  options(s) {
    const i = this.step(s);
    if (i === 0) {
      return {
        items: s.order.filter((k) => !s.slots.includes(k)).map((id) => ({ id, label: ORGANISMS[id].label })),
        targets: s.slots.map((v, k) => (v ? null : { id: `slot${k + 1}`, label: `Box ${k + 1}` })).filter(Boolean),
        controls: [],
      };
    }
    const q = WHAT_IF[i === 1 ? 'q1' : 'q2'];
    return { items: [], targets: [], controls: q.options.map(([id, label]) => ({ id, label })) };
  },
  apply(s0, a) {
    const s = clone(s0);
    const chain = CHAINS[s.lv];
    if (a.type === 'drop') {
      const k = Number(String(a.target).replace('slot', '')) - 1;
      if (!(k >= 0 && k < 4)) return R(s0, false, 'Put it in one of the four boxes.');
      if (!chain.includes(a.item) || s.slots.includes(a.item)) return R(s0, false, 'Pick something from the tray.');
      if (s.slots[k]) return R(s0, false, 'That box is full. Try another.');
      if (chain[k] !== a.item) {
        const hint = k === 0 ? 'A food chain starts with where the energy comes from.'
          : k === 1 ? 'Box 2 needs a living thing that makes its own food from sunlight.'
            : `Box ${k + 1} needs an animal that eats the ${ORGANISMS[chain[k - 1]].label.toLowerCase()}.`;
        return R(s0, false, `Not there. ${hint}`);
      }
      s.slots[k] = a.item;
      const L = ORGANISMS[a.item].label;
      const msg = k === 0 ? 'The sun is where the energy starts.'
        : k === 1 ? `${L} ${a.item === 'leaves' ? 'make' : 'makes'} food from sunlight.`
          : `The ${L.toLowerCase()} eats the ${ORGANISMS[chain[k - 1]].label.toLowerCase()}.`;
      const events = [{ type: 'place', slot: k, item: a.item }];
      if (!s.slots.includes(null)) events.push({ type: 'chain-done' });
      return R(s, true, s.slots.includes(null) ? msg : `${msg} The food chain is complete!`, events);
    }
    if (a.type === 'control' && /^q[12]-/.test(a.id)) {
      const i = this.step(s);
      const key = i === 1 ? 'q1' : i === 2 ? 'q2' : null;
      if (!key || !a.id.startsWith(key)) return R(s0, false, 'Finish the food chain first.');
      const q = WHAT_IF[key];
      if (a.id !== q.answer) return R(s0, false, `Think again. ${q.hint}`);
      s.answers[key] = a.id;
      return R(s, true, q.fact);
    }
    return R(s0, false, 'Drag a living thing into a box.');
  },
});

export const LOGIC = Object.fromEntries([colourChange, density, statesOfMatter, ramps, magnets, circuits, plants, waterCycle, foodChain].map((e) => [e.id, e]));
