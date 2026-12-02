// Pure experiment logic. No Babylon, no DOM: every function takes a plain JSON
// state and returns a new one, so progress can be saved mid-experiment and
// every rule can be unit-tested.
//
// Each experiment exposes:
//   init()                 -> state
//   steps                  -> [{ id, prompt }]
//   step(state)            -> index of the current step (steps.length when done)
//   options(state)         -> { items, targets, controls } usable right now
//   apply(state, action)   -> { state, ok, feedback, events }
//   done(state)            -> boolean
//
// Actions: { type: 'drop', item, target } | { type: 'control', id }

const clone = (o) => JSON.parse(JSON.stringify(o));
const result = (state, ok, feedback, events = []) => ({ state, ok, feedback, events });

// ---------------------------------------------------------------- colour change
export const COLOURS = {
  empty: null,
  purple: '#6d3fa6',
  pink: '#e8459b',
  green: '#2fb37c',
};

const colourChange = {
  id: 'colour-change',
  steps: [
    { id: 'juice', prompt: 'Pour purple cabbage juice into all three cups.' },
    { id: 'vinegar', prompt: 'Add vinegar to cup 1.' },
    { id: 'water', prompt: 'Add water to cup 2.' },
    { id: 'soda', prompt: 'Add baking soda to cup 3.' },
  ],
  init: () => ({ cups: ['empty', 'empty', 'empty'], added: [[], [], []] }),
  step(s) {
    if (s.cups.some((c) => c === 'empty')) return 0;
    if (!s.added[0].includes('vinegar')) return 1;
    if (!s.added[1].includes('water')) return 2;
    if (!s.added[2].includes('soda')) return 3;
    return 4;
  },
  options(s) {
    const i = this.step(s);
    const items = [
      { id: 'juice', label: 'Cabbage juice' },
      { id: 'vinegar', label: 'Vinegar' },
      { id: 'water', label: 'Water' },
      { id: 'soda', label: 'Baking soda' },
    ];
    const targets = [
      { id: 'cup1', label: 'Cup 1' },
      { id: 'cup2', label: 'Cup 2' },
      { id: 'cup3', label: 'Cup 3' },
    ];
    return i >= 4 ? { items: [], targets: [], controls: [] } : { items, targets, controls: [] };
  },
  apply(s0, a) {
    const s = clone(s0);
    if (a.type !== 'drop') return result(s0, false, 'Drag a bottle onto a cup.');
    const cup = { cup1: 0, cup2: 1, cup3: 2 }[a.target];
    if (cup === undefined) return result(s0, false, 'Pour it into one of the cups.');
    const i = this.step(s);
    if (a.item === 'juice') {
      if (s.cups[cup] !== 'empty') return result(s0, false, 'That cup already has juice. Try an empty cup.');
      s.cups[cup] = 'purple';
      return result(s, true, 'The juice is purple.', [{ type: 'colour', cup, colour: 'purple' }]);
    }
    if (i === 0) return result(s0, false, 'First fill every cup with cabbage juice.');
    const want = { vinegar: 0, water: 1, soda: 2 }[a.item];
    if (want === undefined) return result(s0, false, 'Pick a bottle.');
    if (cup !== want) {
      return result(s0, false, `For this test, the ${this.options(s).items.find((x) => x.id === a.item).label.toLowerCase()} goes in cup ${want + 1}.`);
    }
    if (s.added[cup].includes(a.item)) return result(s0, false, 'You already added that. Try the next step.');
    s.added[cup].push(a.item);
    if (a.item === 'vinegar') {
      s.cups[cup] = 'pink';
      return result(s, true, 'Pink! Vinegar is an acid.', [{ type: 'colour', cup, colour: 'pink' }]);
    }
    if (a.item === 'water') {
      return result(s, true, 'Still purple. Water is neutral.', [{ type: 'colour', cup, colour: 'purple' }]);
    }
    s.cups[cup] = 'green';
    return result(s, true, 'Green! Baking soda is a base.', [{ type: 'colour', cup, colour: 'green' }, { type: 'fizz', cup }]);
  },
  done(s) {
    return this.step(s) >= 4;
  },
};

// ---------------------------------------------------------------- density tower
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
};

/** Liquids in the jar, ordered bottom to top by density (heaviest first). */
export function settle(poured) {
  return [...poured].sort((a, b) => LIQUIDS[b].density - LIQUIDS[a].density);
}

/**
 * Where an object comes to rest. Returns the index (bottom = 0) of the layer it
 * floats on top of, or -1 if it sinks to the bottom of the jar, or the number of
 * layers if it floats on the very top.
 */
export function restingLayer(layers, density) {
  // Walk down from the top: the object sinks through every layer lighter than it.
  for (let i = layers.length - 1; i >= 0; i--) {
    if (LIQUIDS[layers[i]].density > density) return i + 1;
  }
  return -1;
}

const density = {
  id: 'density-tower',
  steps: [
    { id: 'pour', prompt: 'Pour all four liquids into the tall jar, in any order you like.' },
    { id: 'drop', prompt: 'Drop the cork, the bead and the metal nut into the jar.' },
  ],
  init: () => ({ poured: [], dropped: {} }),
  step(s) {
    if (s.poured.length < 4) return 0;
    if (Object.keys(s.dropped).length < 3) return 1;
    return 2;
  },
  options(s) {
    const i = this.step(s);
    if (i === 0) {
      return {
        items: Object.keys(LIQUIDS).filter((k) => !s.poured.includes(k)).map((id) => ({ id, label: LIQUIDS[id].label })),
        targets: [{ id: 'jar', label: 'Tall jar' }],
        controls: [],
      };
    }
    if (i === 1) {
      return {
        items: Object.keys(FLOATERS).filter((k) => !(k in s.dropped)).map((id) => ({ id, label: FLOATERS[id].label })),
        targets: [{ id: 'jar', label: 'Tall jar' }],
        controls: [],
      };
    }
    return { items: [], targets: [], controls: [] };
  },
  apply(s0, a) {
    if (a.type !== 'drop' || a.target !== 'jar') return result(s0, false, 'Drop it into the tall jar.');
    const s = clone(s0);
    if (a.item in LIQUIDS) {
      if (s.poured.includes(a.item)) return result(s0, false, 'That one is already in the jar.');
      s.poured.push(a.item);
      const layers = settle(s.poured);
      const where = layers.indexOf(a.item);
      const msg =
        layers.length === 1
          ? `${LIQUIDS[a.item].label} is in.`
          : where === 0
            ? `${LIQUIDS[a.item].label} sank to the bottom. It is the heaviest so far.`
            : where === layers.length - 1
              ? `${LIQUIDS[a.item].label} floats on top. It is the lightest so far.`
              : `${LIQUIDS[a.item].label} settled in the middle.`;
      return result(s, true, msg, [{ type: 'layers', layers }]);
    }
    if (a.item in FLOATERS) {
      if (this.step(s) < 1) return result(s0, false, 'Pour all four liquids first.');
      if (a.item in s.dropped) return result(s0, false, 'That is already in the jar.');
      const layers = settle(s.poured);
      const at = restingLayer(layers, FLOATERS[a.item].density);
      s.dropped[a.item] = at;
      const label = FLOATERS[a.item].label;
      const msg =
        at === -1
          ? `The ${label.toLowerCase()} sank all the way to the bottom. It is denser than every liquid.`
          : at >= layers.length
            ? `The ${label.toLowerCase()} floats on the very top.`
            : `The ${label.toLowerCase()} stopped on the ${LIQUIDS[layers[at - 1]].label.toLowerCase()} layer.`;
      return result(s, true, msg, [{ type: 'object', item: a.item, at }]);
    }
    return result(s0, false, 'Pick something to pour or drop.');
  },
  done(s) {
    return this.step(s) >= 2;
  },
};

// ---------------------------------------------------------------- ramps
export const RAMP_LENGTH_M = 1.2;
export const ANGLES = [10, 20, 30];

/** Seconds for a solid ball to roll from rest down a ramp of the given angle. */
export function rollTime(angleDeg, length = RAMP_LENGTH_M) {
  const a = (5 / 7) * 9.81 * Math.sin((angleDeg * Math.PI) / 180); // rolling without slipping
  return Math.sqrt((2 * length) / a);
}

const ramps = {
  id: 'ramps',
  steps: [
    { id: 'low', prompt: 'Set the ramp to 10° and roll the ball.' },
    { id: 'high', prompt: 'Now set the ramp to 30° and roll the ball again.' },
    { id: 'compare', prompt: 'Which roll was faster? Tap your answer.' },
  ],
  init: () => ({ angle: 20, runs: [], answer: null }),
  step(s) {
    if (!s.runs.some((r) => r.angle === 10)) return 0;
    if (!s.runs.some((r) => r.angle === 30)) return 1;
    if (s.answer !== 'steep') return 2;
    return 3;
  },
  options(s) {
    const i = this.step(s);
    if (i >= 3) return { items: [], targets: [], controls: [] };
    if (i === 2) {
      return {
        items: [],
        targets: [],
        controls: [
          { id: 'answer-gentle', label: '10° was faster' },
          { id: 'answer-steep', label: '30° was faster' },
        ],
      };
    }
    return {
      items: [],
      targets: [],
      controls: [
        ...ANGLES.map((d) => ({ id: `angle-${d}`, label: `${d}°`, pressed: s.angle === d })),
        { id: 'roll', label: 'Roll the ball' },
      ],
    };
  },
  apply(s0, a) {
    if (a.type !== 'control') return result(s0, false, 'Use the buttons to set the angle and roll.');
    const s = clone(s0);
    if (a.id.startsWith('angle-')) {
      const d = Number(a.id.slice(6));
      if (!ANGLES.includes(d)) return result(s0, false, 'Pick 10°, 20° or 30°.');
      s.angle = d;
      return result(s, true, `Ramp set to ${d}°.`, [{ type: 'angle', angle: d }]);
    }
    if (a.id === 'roll') {
      const t = Math.round(rollTime(s.angle) * 100) / 100;
      s.runs.push({ angle: s.angle, time: t });
      return result(s, true, `At ${s.angle}° the ball took ${t.toFixed(2)} seconds.`, [{ type: 'roll', angle: s.angle, time: t }]);
    }
    if (a.id === 'answer-steep' || a.id === 'answer-gentle') {
      if (this.step(s) < 2) return result(s0, false, 'Roll at 10° and at 30° first.');
      if (a.id === 'answer-gentle') return result(s0, false, 'Look at the times again. The smaller number is faster.');
      s.answer = 'steep';
      return result(s, true, 'Right! A steeper ramp pulls the ball down harder, so it speeds up faster.');
    }
    return result(s0, false, 'Try another button.');
  },
  done(s) {
    return this.step(s) >= 3;
  },
};

// ---------------------------------------------------------------- magnets
export const MAGNET_ITEMS = {
  paperclip: { label: 'Paper clip', material: 'steel', magnetic: true },
  nail: { label: 'Iron nail', material: 'iron', magnetic: true },
  bolt: { label: 'Steel bolt', material: 'steel', magnetic: true },
  foil: { label: 'Aluminium foil', material: 'aluminium', magnetic: false },
  eraser: { label: 'Rubber eraser', material: 'rubber', magnetic: false },
  wire: { label: 'Copper wire', material: 'copper', magnetic: false },
};

const magnets = {
  id: 'magnets',
  steps: [{ id: 'test', prompt: 'Touch each object to the magnet to see if it sticks.' }],
  init: () => ({ tested: {} }),
  step(s) {
    return Object.keys(s.tested).length < Object.keys(MAGNET_ITEMS).length ? 0 : 1;
  },
  options(s) {
    if (this.step(s) >= 1) return { items: [], targets: [], controls: [] };
    return {
      items: Object.keys(MAGNET_ITEMS).filter((k) => !(k in s.tested)).map((id) => ({ id, label: MAGNET_ITEMS[id].label })),
      targets: [{ id: 'magnet', label: 'Magnet' }],
      controls: [],
    };
  },
  apply(s0, a) {
    if (a.type !== 'drop' || a.target !== 'magnet') return result(s0, false, 'Bring the object to the magnet.');
    const it = MAGNET_ITEMS[a.item];
    if (!it) return result(s0, false, 'Pick an object from the tray.');
    if (a.item in s0.tested) return result(s0, false, 'You tested that one already.');
    const s = clone(s0);
    s.tested[a.item] = it.magnetic;
    const msg = it.magnetic
      ? `It sticks! The ${it.label.toLowerCase()} has ${it.material} in it.`
      : `No pull. ${it.material[0].toUpperCase() + it.material.slice(1)} is not magnetic.`;
    return result(s, true, msg, [{ type: 'magnet', item: a.item, sticks: it.magnetic }]);
  },
  done(s) {
    return this.step(s) >= 1;
  },
};

// ---------------------------------------------------------------- plant growth
export const POTS = {
  potA: { label: 'Pot A', light: true },
  potB: { label: 'Pot B', light: false },
  potC: { label: 'Pot C', light: true },
};
export const GROW_DAYS = 7;

/** Height in cm and look of a bean seedling after `day` days. */
export function plantAt(day, light, water) {
  if (day <= 0) return { height: 0, colour: 'soil', wilted: false };
  if (!water) return { height: Math.min(1, 0.4 * day), colour: 'brown', wilted: day >= 3 };
  if (!light) return { height: +(1.3 * day).toFixed(1), colour: 'pale', wilted: false }; // tall, thin, yellow
  return { height: +(1.1 * day).toFixed(1), colour: 'green', wilted: false };
}

const plants = {
  id: 'plant-growth',
  steps: [
    { id: 'water', prompt: 'Water Pot A and Pot B. Leave Pot C dry.' },
    { id: 'dark', prompt: 'Put the dark box over Pot B.' },
    { id: 'grow', prompt: `Tap “Next day” until a week has passed.` },
    { id: 'pick', prompt: 'Which plant is the healthiest? Tap its pot.' },
  ],
  init: () => ({ watered: [], boxed: false, day: 0, pick: null }),
  step(s) {
    if (!(s.watered.includes('potA') && s.watered.includes('potB'))) return 0;
    if (!s.boxed) return 1;
    if (s.day < GROW_DAYS) return 2;
    if (s.pick !== 'potA') return 3;
    return 4;
  },
  options(s) {
    const i = this.step(s);
    if (i === 0) {
      return {
        items: [{ id: 'can', label: 'Watering can' }],
        targets: Object.keys(POTS).filter((p) => !s.watered.includes(p)).map((id) => ({ id, label: POTS[id].label })),
        controls: [],
      };
    }
    if (i === 1) return { items: [{ id: 'box', label: 'Dark box' }], targets: Object.keys(POTS).map((id) => ({ id, label: POTS[id].label })), controls: [] };
    if (i === 2) return { items: [], targets: [], controls: [{ id: 'next-day', label: 'Next day' }] };
    if (i === 3) return { items: [], targets: [], controls: Object.keys(POTS).map((id) => ({ id: `pick-${id}`, label: POTS[id].label })) };
    return { items: [], targets: [], controls: [] };
  },
  lightFor(s, pot) {
    return pot === 'potB' ? !s.boxed : POTS[pot].light;
  },
  apply(s0, a) {
    const s = clone(s0);
    const i = this.step(s);
    if (a.type === 'drop' && a.item === 'can') {
      if (!(a.target in POTS)) return result(s0, false, 'Water one of the pots.');
      if (a.target === 'potC') return result(s0, false, 'Pot C stays dry. It shows what happens without water.');
      if (s.watered.includes(a.target)) return result(s0, false, 'That pot is already watered.');
      if (s.day > 0) return result(s0, false, 'The test has started. Keep everything the same.');
      s.watered.push(a.target);
      return result(s, true, `${POTS[a.target].label} is watered.`, [{ type: 'water', pot: a.target }]);
    }
    if (a.type === 'drop' && a.item === 'box') {
      if (i < 1) return result(s0, false, 'Water Pot A and Pot B first.');
      if (a.target !== 'potB') return result(s0, false, 'The dark box goes over Pot B, so we can compare light and no light.');
      if (s.boxed) return result(s0, false, 'Pot B is already covered.');
      s.boxed = true;
      return result(s, true, 'Pot B is in the dark now.', [{ type: 'box' }]);
    }
    if (a.type === 'control' && a.id === 'next-day') {
      if (i < 2) return result(s0, false, 'Set up all three pots first.');
      if (s.day >= GROW_DAYS) return result(s0, false, 'A week has passed. Look at your plants!');
      s.day += 1;
      // Keep watering A and B every day: the dry pot stays dry.
      const heights = Object.fromEntries(Object.keys(POTS).map((p) => [p, plantAt(s.day, this.lightFor(s, p), s.watered.includes(p))]));
      const msg = s.day === GROW_DAYS ? 'Day 7. A week has passed. Compare the plants.' : `Day ${s.day}.`;
      return result(s, true, msg, [{ type: 'grow', day: s.day, plants: heights }]);
    }
    if (a.type === 'control' && a.id.startsWith('pick-')) {
      if (i < 3) return result(s0, false, 'Let the plants grow for a week first.');
      const pot = a.id.slice(5);
      if (pot === 'potB') return result(s0, false, 'Pot B is tall, but its leaves are pale and thin. Plants need light to make food.');
      if (pot === 'potC') return result(s0, false, 'Pot C wilted. Plants need water too.');
      s.pick = 'potA';
      return result(s, true, 'Yes! Pot A had light and water, so it grew strong and green.');
    }
    return result(s0, false, 'Try the next step.');
  },
  done(s) {
    return this.step(s) >= 4;
  },
};

// ---------------------------------------------------------------- water cycle
export const CYCLE = ['evaporation', 'condensation', 'precipitation', 'collection'];
const CYCLE_HINT = {
  evaporation: { target: 'sun', fact: 'The sun warms the sea. Water turns into vapour and rises. That is evaporation.' },
  condensation: { target: 'sky', fact: 'High up the air is cold. The vapour cools into tiny drops and makes a cloud. That is condensation.' },
  precipitation: { target: 'cloud', fact: 'The drops join and get heavy, so they fall as rain. That is precipitation.' },
  collection: { target: 'river', fact: 'Rain runs into rivers and back to the sea. That is collection. Then it starts again!' },
};

const waterCycle = {
  id: 'water-cycle',
  steps: [
    { id: 'evaporation', prompt: 'Tap the sun to warm the sea.' },
    { id: 'condensation', prompt: 'Tap the cold sky above the mountain to cool the vapour.' },
    { id: 'precipitation', prompt: 'Tap the cloud when it is heavy.' },
    { id: 'collection', prompt: 'Tap the river to send the rain back to the sea.' },
  ],
  init: () => ({ stage: 0 }),
  step: (s) => s.stage,
  options(s) {
    if (s.stage >= 4) return { items: [], targets: [], controls: [] };
    return {
      items: [],
      targets: [],
      controls: [
        { id: 'sun', label: 'Sun' },
        { id: 'sky', label: 'Cold sky' },
        { id: 'cloud', label: 'Cloud' },
        { id: 'river', label: 'River' },
      ],
    };
  },
  apply(s0, a) {
    if (a.type !== 'control') return result(s0, false, 'Tap part of the picture.');
    if (s0.stage >= 4) return result(s0, false, 'The cycle is complete.');
    const name = CYCLE[s0.stage];
    const want = CYCLE_HINT[name];
    if (a.id !== want.target) {
      const hint = this.steps[s0.stage].prompt;
      return result(s0, false, `Not yet. ${hint}`);
    }
    const s = { stage: s0.stage + 1 };
    return result(s, true, want.fact, [{ type: 'cycle', stage: name }]);
  },
  done: (s) => s.stage >= 4,
};

export const LOGIC = {
  [colourChange.id]: colourChange,
  [density.id]: density,
  [ramps.id]: ramps,
  [magnets.id]: magnets,
  [plants.id]: plants,
  [waterCycle.id]: waterCycle,
};
