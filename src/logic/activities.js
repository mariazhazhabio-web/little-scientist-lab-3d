// Fun activities outside the lessons: Potion Mixer and Rocket Launch (3D
// sandboxes), Family Quiz Duel, Daily Mystery and the Sticker Book.
// Pure functions only, like experiments.js.
import { EXPERIMENTS } from '../data/content.js';

const clone = (o) => JSON.parse(JSON.stringify(o));
const R = (state, ok, feedback, events = []) => ({ state, ok, feedback, events });

// ================================================================ Potion Mixer
export const INGREDIENTS = {
  cabbage: { label: 'Cabbage juice', colour: '#6d3fa6' },
  vinegar: { label: 'Vinegar', colour: '#f6f0d8' },
  lemon: { label: 'Lemon juice', colour: '#ffe066' },
  soda: { label: 'Baking soda', colour: '#ffffff' },
  soap: { label: 'Dish soap', colour: '#3fbf5a' },
  water: { label: 'Water', colour: '#9fd2ff' },
  milk: { label: 'Milk', colour: '#fffaf0' },
};

/** Every discovery: the ingredients that make it (any extra ingredient spoils it), and what happens. */
export const REACTIONS = [
  { id: 'volcano', needs: [['soap', 'vinegar', 'soda']], name: 'Foam Volcano', colour: '#a9e34b', effect: 'foam', fact: 'Acid + base make carbon dioxide gas, and the soap traps it in a tower of foam!' },
  { id: 'colourflip', needs: [['cabbage', 'vinegar', 'soda'], ['cabbage', 'lemon', 'soda']], name: 'Colour Flip Fizz', colour: '#4dabf7', effect: 'fizz', fact: 'The acid turns it pink, the base flips it back towards blue-green, and the two fizz as they meet.' },
  { id: 'fizz', needs: [['vinegar', 'soda']], name: 'Fizz Bomb', colour: '#f8f9fa', effect: 'fizz', fact: 'Vinegar (an acid) and baking soda (a base) react and make bubbles of carbon dioxide gas.' },
  { id: 'lemonfizz', needs: [['lemon', 'soda']], name: 'Lemon Sherbet Fizz', colour: '#ffe066', effect: 'fizz', fact: 'Lemon juice is an acid too, so it fizzes with baking soda. That is how sherbet sweets fizz on your tongue!' },
  { id: 'pink', needs: [['cabbage', 'vinegar'], ['cabbage', 'lemon']], name: 'Pink Potion', colour: '#e8459b', effect: 'swirl', fact: 'Acids turn red cabbage juice pink.' },
  { id: 'green', needs: [['cabbage', 'soda']], name: 'Goblin Green', colour: '#2fb37c', effect: 'swirl', fact: 'Bases turn red cabbage juice green.' },
  { id: 'teal', needs: [['cabbage', 'soap']], name: 'Mermaid Teal', colour: '#20c997', effect: 'swirl', fact: 'Soap is a weak base, so it turns cabbage juice blue-green.' },
  { id: 'curds', needs: [['milk', 'vinegar'], ['milk', 'lemon']], name: 'Curdled Clouds', colour: '#fff4e6', effect: 'lumps', fact: 'Acid makes the proteins in milk clump together into curds. People once made glue and buttons this way!' },
  { id: 'bubbles', needs: [['soap', 'water']], name: 'Bubble Bath', colour: '#d0ebff', effect: 'bubbles', fact: 'Soap stretches water into a thin skin that can hold air: bubbles!' },
  { id: 'cloudy', needs: [['soda', 'water']], name: 'Cloudy Water', colour: '#e9ecef', effect: 'swirl', fact: 'Baking soda dissolves in water and turns it slightly cloudy. It is still there, just spread out.' },
];

const same = (a, b) => a.length === b.length && a.every((x) => b.includes(x));
/** What a set of ingredients makes, or null. */
export function reactionFor(contents) {
  return REACTIONS.find((r) => r.needs.some((n) => same(n, contents))) ?? null;
}

export const potionMixer = {
  id: 'potion-mixer',
  sandbox: true,
  init: () => ({ lv: 1, pot: [], found: [], last: null }),
  steps: () => [{ id: 'mix', prompt: 'Drop up to three ingredients into the cauldron. What can you discover?' }],
  step: () => 0,
  pending: () => null,
  prompt: (s) => `Discoveries: ${s.found.length} of ${REACTIONS.length}. Drop up to three ingredients into the cauldron.`,
  done: () => false,
  options(s) {
    return {
      items: s.pot.length < 3 ? Object.keys(INGREDIENTS).filter((k) => !s.pot.includes(k)).map((id) => ({ id, label: INGREDIENTS[id].label })) : [],
      targets: s.pot.length < 3 ? [{ id: 'cauldron', label: 'Cauldron' }] : [],
      controls: s.pot.length ? [{ id: 'empty', label: 'Empty the cauldron' }] : [],
    };
  },
  apply(s0, a) {
    const s = clone(s0);
    if (a.type === 'control' && a.id === 'empty') {
      if (!s.pot.length) return R(s0, false, 'The cauldron is already empty.');
      s.pot = [];
      s.last = null;
      return R(s, true, 'Clean and ready for a new potion.', [{ type: 'empty' }]);
    }
    if (a.type !== 'drop' || a.target !== 'cauldron' || !INGREDIENTS[a.item]) return R(s0, false, 'Drop an ingredient into the cauldron.');
    if (s.pot.includes(a.item)) return R(s0, false, 'That is already in the cauldron.');
    if (s.pot.length >= 3) return R(s0, false, 'The cauldron is full. Empty it to try again.');
    s.pot.push(a.item);
    const r = reactionFor(s.pot);
    s.last = r?.id ?? null;
    if (!r) {
      const msg = s.pot.length === 1 ? `${INGREDIENTS[a.item].label} is in. Add something else!` : s.pot.length === 3 ? 'Nothing exciting happened. Empty the cauldron and try another mix.' : 'Nothing happened… yet. Try adding one more thing.';
      return R(s, true, msg, [{ type: 'add', item: a.item, colour: null }]);
    }
    const isNew = !s.found.includes(r.id);
    if (isNew) s.found.push(r.id);
    return R(s, true, `${isNew ? 'New discovery: ' : ''}${r.name}! ${r.fact}`, [{ type: 'add', item: a.item, colour: r.colour }, { type: 'reaction', id: r.id, effect: r.effect, colour: r.colour, isNew }]);
  },
};

// ================================================================ Rocket Launch
export const ROCKET_PARTS = {
  fuel: [{ id: 1, label: 'Small fuel' }, { id: 2, label: 'Medium fuel' }, { id: 3, label: 'Big fuel' }],
  fins: [{ id: 0, label: 'No fins' }, { id: 3, label: '3 fins' }, { id: 4, label: '4 fins' }],
  nose: [{ id: 'flat', label: 'Flat nose' }, { id: 'round', label: 'Round nose' }, { id: 'pointy', label: 'Pointy nose' }],
  angle: [{ id: 0, label: 'Straight up' }, { id: 20, label: 'Tilted 20°' }, { id: 45, label: 'Tilted 45°' }],
};
export const MEDALS = [{ id: 'bronze', label: 'Bronze', height: 25 }, { id: 'silver', label: 'Silver', height: 45 }, { id: 'gold', label: 'Gold', height: 68 }];

/**
 * Peak height in metres. Fuel adds push but also weight; without fins the
 * rocket wobbles and wastes most of it; a pointy nose cuts air drag; tilting
 * spends the push sideways. Big fuel needs fins to pay off.
 */
export function rocketFlight({ fuel, fins, nose, angle }) {
  const thrust = { 1: 30, 2: 52, 3: 70 }[fuel];
  const stability = fins === 0 ? (fuel === 3 ? 0.3 : 0.55) : fins === 3 ? 0.9 : 1.0;
  const drag = { flat: 0.72, round: 0.86, pointy: 1.0 }[nose];
  const up = Math.cos((angle * Math.PI) / 180);
  const height = Math.round(thrust * stability * drag * up);
  const wobble = fins === 0;
  let tip;
  if (wobble) tip = 'It wobbled! Fins keep a rocket flying straight.';
  else if (nose !== 'pointy') tip = 'A pointier nose would slice through the air with less drag.';
  else if (angle !== 0) tip = 'Tilted rockets spend some push going sideways. Try straight up.';
  else if (fuel < 3) tip = 'More fuel gives more push. Your fins can handle it!';
  else tip = 'Perfect design: big fuel, fins, pointy nose, straight up!';
  return { height, wobble, tip };
}
export const medalFor = (h) => [...MEDALS].reverse().find((m) => h >= m.height) ?? null;

export const rocketLaunch = {
  id: 'rocket-launch',
  sandbox: true,
  init: () => ({ lv: 1, fuel: 1, fins: 0, nose: 'round', angle: 0, flights: 0, last: null, best: 0 }),
  steps: () => [{ id: 'design', prompt: 'Design your rocket, then launch it!' }],
  step: () => 0,
  pending: () => null,
  prompt: (s) => (s.best ? `Best height: ${s.best} m. Gold medal at ${MEDALS[2].height} m. Change the design and launch again!` : 'Design your rocket: pick fuel, fins, nose and angle. Then launch!'),
  done: () => false,
  options(s) {
    const c = (kind, prefix) => ROCKET_PARTS[kind].map((p) => ({ id: `${prefix}-${p.id}`, label: p.label, pressed: s[kind] === p.id }));
    return { items: [], targets: [], controls: [...c('fuel', 'fuel'), ...c('fins', 'fins'), ...c('nose', 'nose'), ...c('angle', 'angle'), { id: 'launch', label: '🚀 Launch!' }] };
  },
  apply(s0, a) {
    if (a.type !== 'control') return R(s0, false, 'Use the buttons to design the rocket.');
    const s = clone(s0);
    const m = a.id.match(/^(fuel|fins|nose|angle)-(.+)$/);
    if (m) {
      const part = ROCKET_PARTS[m[1]].find((p) => String(p.id) === m[2]);
      if (!part) return R(s0, false, 'Pick one of the options.');
      s[m[1]] = part.id;
      return R(s, true, `${part.label}.`, [{ type: 'design' }]);
    }
    if (a.id === 'launch') {
      const f = rocketFlight(s);
      s.flights += 1;
      const record = f.height > s.best;
      s.best = Math.max(s.best, f.height);
      s.last = f.height;
      const medal = medalFor(f.height);
      const msg = `${f.height} metres${record && s.flights > 1 ? ', a new record' : ''}!${medal ? ` ${medal.label} medal!` : ''} ${f.tip}`;
      return R(s, true, msg, [{ type: 'launch', height: f.height, wobble: f.wobble, medal: medal?.id ?? null, record }]);
    }
    return R(s0, false, 'Try another button.');
  },
};

// ================================================================ Family Quiz Duel
export const GROWNUP_QUESTIONS = [
  ['What gas do plants take in to make their food?', ['Oxygen', 'Carbon dioxide', 'Nitrogen'], 1, 'Plants turn carbon dioxide and water into sugar using sunlight.'],
  ['Roughly how long does sunlight take to reach Earth?', ['8 seconds', '8 minutes', '8 hours'], 1, 'About 8 minutes and 20 seconds.'],
  ['What is the pH of pure water?', ['0', '7', '14'], 1, 'pH 7 is neutral; below is acidic, above is basic.'],
  ['Which planet has the shortest year?', ['Mercury', 'Venus', 'Mars'], 0, 'Mercury orbits the Sun in about 88 days.'],
  ['What is the hardest natural substance?', ['Gold', 'Diamond', 'Quartz'], 1, 'Diamond is pure carbon in a very strong crystal.'],
  ['How many bones are in an adult human body?', ['106', '206', '306'], 1, 'Babies start with around 300 that fuse over time.'],
  ['Which metal is liquid at room temperature?', ['Mercury', 'Tin', 'Lead'], 0, 'Mercury melts at −39 °C.'],
  ['Sound travels fastest through…', ['Air', 'Water', 'Steel'], 2, 'Sound moves about 15 times faster in steel than in air.'],
  ['What part of a cell holds its DNA?', ['Nucleus', 'Membrane', 'Ribosome'], 0, 'In plants and animals, DNA sits in the nucleus.'],
  ['What force keeps the Moon in orbit around Earth?', ['Magnetism', 'Gravity', 'Friction'], 1, 'Gravity constantly pulls the Moon towards Earth as it moves sideways.'],
  ['Which colour of visible light has the longest wavelength?', ['Violet', 'Green', 'Red'], 2, 'Red light has the longest wavelength we can see.'],
  ['What is the chemical symbol for sodium?', ['So', 'Na', 'Sd'], 1, 'From its Latin name, natrium.'],
  ['Which blood cells fight infection?', ['Red cells', 'White cells', 'Platelets'], 1, 'White blood cells are part of the immune system.'],
  ['What is the most common gas in Earth’s air?', ['Oxygen', 'Nitrogen', 'Carbon dioxide'], 1, 'About 78% of air is nitrogen.'],
  ['A lightning bolt is hotter than…', ['A candle flame only', 'The surface of the Sun', 'Boiling water only'], 1, 'Lightning can reach about 30,000 °C, around five times the Sun’s surface.'],
  ['Which animal is a mammal?', ['Shark', 'Dolphin', 'Penguin'], 1, 'Dolphins breathe air and feed their young milk.'],
  ['What does a seismometer measure?', ['Earthquakes', 'Wind speed', 'Rainfall'], 0, 'It records shaking of the ground.'],
  ['What is the boiling point of water at the top of Mount Everest?', ['About 70 °C', 'Exactly 100 °C', 'About 130 °C'], 0, 'Lower air pressure lets water boil at about 70 °C.'],
  ['Which of these is NOT a renewable energy source?', ['Wind', 'Coal', 'Solar'], 1, 'Coal takes millions of years to form.'],
  ['How many hearts does an octopus have?', ['One', 'Two', 'Three'], 2, 'Two pump blood through the gills, one through the body.'],
  ['What makes the sky look blue?', ['Reflected oceans', 'Air scattering blue light', 'Blue gas in the air'], 1, 'Tiny air molecules scatter short blue wavelengths more than red.'],
  ['Which particle has a negative charge?', ['Proton', 'Neutron', 'Electron'], 2, 'Electrons carry negative charge; protons positive.'],
  ['What is the largest organ of the human body?', ['Liver', 'Skin', 'Brain'], 1, 'Skin covers about 2 square metres in an adult.'],
  ['What causes the seasons on Earth?', ['Distance from the Sun', 'The tilt of Earth’s axis', 'The Moon'], 1, 'The tilt changes how directly sunlight hits each half of the planet.'],
  ['Which is the closest star to Earth?', ['Polaris', 'Sirius', 'The Sun'], 2, 'The Sun is a star, about 150 million km away.'],
  ['What do bees collect to make honey?', ['Pollen', 'Nectar', 'Sap'], 1, 'Bees turn flower nectar into honey.'],
  ['Which instrument measures air pressure?', ['Barometer', 'Thermometer', 'Hygrometer'], 0, 'Falling pressure often means bad weather is coming.'],
  ['What is absolute zero in Celsius?', ['−100 °C', '−273 °C', '−459 °C'], 1, 'About −273.15 °C, the coldest anything can be.'],
  ['Which vitamin does your skin make in sunlight?', ['Vitamin C', 'Vitamin D', 'Vitamin K'], 1, 'Sunlight helps skin make vitamin D.'],
  ['What is a group of stars forming a pattern called?', ['A galaxy', 'A constellation', 'A nebula'], 1, 'Like Orion or the Southern Cross.'],
].map(([q, options, answer, explain]) => ({ q, options, answer, explain }));

/** Kid questions come from every level quiz in the game. */
export const KID_QUESTIONS = EXPERIMENTS.flatMap((e) => e.levels.flatMap((l) => l.quiz));

export const DUEL_ROUNDS = 5;
export const DUEL_SECONDS = 15;

/** Points for an answer: 100 for right, plus up to 50 for speed. */
export function duelPoints(correct, secondsLeft) {
  if (!correct) return 0;
  return 100 + Math.round((Math.max(0, Math.min(DUEL_SECONDS, secondsLeft)) / DUEL_SECONDS) * 50);
}

function pickQuestions(bank, n, rand) {
  const idx = bank.map((_, i) => i);
  for (let i = idx.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  return idx.slice(0, n);
}

/** A new duel: each player gets their own questions at their own difficulty. */
export function newDuel(players, rand = Math.random) {
  return {
    players: players.map((p) => ({ name: p.name, level: p.level, score: 0, qs: pickQuestions(p.level === 'grown-up' ? GROWNUP_QUESTIONS : KID_QUESTIONS, DUEL_ROUNDS, rand), answers: [] })),
    turn: 0, // whose go: alternates 0,1,0,1…
  };
}
export const duelQuestion = (d) => {
  const p = d.players[d.turn];
  const bank = p.level === 'grown-up' ? GROWNUP_QUESTIONS : KID_QUESTIONS;
  return bank[p.qs[p.answers.length]];
};
export const duelOver = (d) => d.players.every((p) => p.answers.length >= DUEL_ROUNDS);
export function duelAnswer(d0, choice, secondsLeft) {
  const d = clone(d0);
  const p = d.players[d.turn];
  const q = duelQuestion(d0);
  const correct = choice === q.answer;
  const pts = duelPoints(correct, secondsLeft);
  p.score += pts;
  p.answers.push({ choice, correct, pts });
  d.turn = d.players[1 - d.turn].answers.length < DUEL_ROUNDS ? 1 - d.turn : d.turn;
  return { duel: d, correct, pts, q };
}
export function duelWinner(d) {
  const [a, b] = d.players;
  if (a.score === b.score) return null;
  return a.score > b.score ? 0 : 1;
}

// ================================================================ Daily Mystery
export const MYSTERIES = [
  ['Will a peeled orange sink or float?', ['Float', 'Sink'], 1, 'The peel is full of air pockets that act like a life jacket. Without it, the orange sinks!'],
  ['Which melts faster on a sunny day: an ice cube on a black plate or a white plate?', ['Black plate', 'White plate'], 0, 'Dark colours soak up more sunlight and get warmer.'],
  ['You rub a balloon on your hair. What happens to small bits of paper near it?', ['They jump to the balloon', 'Nothing'], 0, 'Rubbing moves electrons and gives the balloon static electricity.'],
  ['Which falls faster in a room with no air: a feather or a hammer?', ['The hammer', 'They land together'], 1, 'Without air, everything falls at the same rate. Astronauts tested it on the Moon!'],
  ['A raisin is dropped into fizzy water. What does it do?', ['Sinks and stays down', 'Dances up and down'], 1, 'Bubbles stick to it and lift it, then pop at the top so it sinks again.'],
  ['What happens to a balloon put in the freezer?', ['It shrinks', 'It grows'], 0, 'Cold air takes up less space.'],
  ['Can you make a paper cup of water boil over a candle without the cup burning?', ['Yes', 'No'], 0, 'The water soaks up the heat and keeps the paper below its burning point. (Only try with a grown-up!)'],
  ['Does a tomato float in very salty water?', ['Yes', 'No'], 0, 'Salt makes water denser, so more things float in it. That is why swimming in the Dead Sea is so easy.'],
  ['Which is heavier: a kilogram of feathers or a kilogram of rocks?', ['Rocks', 'They weigh the same'], 1, 'A kilogram is a kilogram! The feathers just take up more space.'],
  ['A spoon is put in a glass of water. Why does it look bent?', ['Light bends as it enters water', 'The water bends the spoon'], 0, 'Light changes speed in water and bends. This is called refraction.'],
  ['If you shout in space, can an astronaut nearby hear you?', ['Yes', 'No'], 1, 'Sound needs air (or something) to travel through. Space is almost empty.'],
  ['Which keeps a drink cold longer: a metal cup or a foam cup?', ['Metal', 'Foam'], 1, 'Foam is full of trapped air, a great insulator.'],
  ['You blow across the top of a bottle. What happens when you add water to it?', ['The note gets higher', 'The note gets lower'], 0, 'Less air inside means a shorter air column and a higher note.'],
  ['Will a magnet pick up a coin made of aluminium?', ['Yes', 'No'], 1, 'Aluminium is not magnetic.'],
  ['Do plants grow towards or away from light?', ['Towards', 'Away'], 0, 'Plant cells on the shady side grow longer, bending the stem to the light.'],
  ['What happens if you put an egg in vinegar for two days?', ['The shell dissolves', 'It turns into a chick'], 0, 'Vinegar’s acid dissolves the shell, leaving a bouncy egg!'],
  ['Which way does water drain in a bathtub?', ['Always clockwise', 'It depends on the tub'], 1, 'The shape of the tub and how the water moves matter far more than Earth’s spin.'],
  ['Can a paper bridge hold a coin if you fold it like a fan?', ['Yes', 'No'], 0, 'Folds make paper much stiffer. Engineers use the same trick in cardboard.'],
  ['Which is warmer to touch on a cold day: wood or metal?', ['Wood', 'Metal'], 0, 'They are the same temperature, but metal pulls heat from your hand faster, so it feels colder.'],
  ['What colour do you see if you mix red and green light?', ['Brown', 'Yellow'], 1, 'Mixing light is different from mixing paint. Red + green light makes yellow!'],
  ['A glass upside down over a candle: what happens to the flame?', ['It goes out', 'It grows'], 0, 'The flame uses up the oxygen in the glass. (Only with a grown-up!)'],
  ['Does hot water or cold water dissolve sugar faster?', ['Hot water', 'Cold water'], 0, 'Faster-moving hot water molecules break up the sugar quicker.'],
  ['Why do onions make you cry?', ['They release a gas', 'They are spicy juice'], 0, 'Cutting onions releases a gas that stings your eyes, so they make tears to wash it away.'],
  ['How many legs does a spider have?', ['Six', 'Eight'], 1, 'Spiders are arachnids, not insects. Insects have six.'],
  ['Can you hear the sea in a seashell?', ['Yes, it is the sea', 'No, it is echoing room noise'], 1, 'The shell echoes the sounds around you, which sounds like waves.'],
  ['Where is the hottest part of a candle flame?', ['The blue part', 'The yellow part'], 0, 'The blue part at the bottom burns with the most oxygen and is the hottest.'],
  ['Which travels faster: light or sound?', ['Light', 'Sound'], 0, 'That is why you see lightning before you hear thunder.'],
  ['What do caterpillars turn into inside a chrysalis?', ['Butterflies or moths', 'Beetles'], 0, 'This change is called metamorphosis.'],
].map(([q, options, answer, explain]) => ({ q, options, answer, explain }));

/** Local calendar day as YYYY-MM-DD. */
export function dayKey(date = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`;
}
const dayNumber = (key) => Math.floor(Date.UTC(+key.slice(0, 4), +key.slice(5, 7) - 1, +key.slice(8, 10)) / 86400000);
export const mysteryFor = (key) => MYSTERIES[dayNumber(key) % MYSTERIES.length];

/** Records today's answer. Streak counts consecutive days answered (right or wrong). */
export function answerDaily(daily, key, choice) {
  const d = { ...daily };
  if (d.last === key) return { daily: d, already: true, correct: d.lastCorrect };
  const m = mysteryFor(key);
  const correct = choice === m.answer;
  d.streak = d.last && dayNumber(key) - dayNumber(d.last) === 1 ? d.streak + 1 : 1;
  d.best = Math.max(d.best || 0, d.streak);
  d.last = key;
  d.lastCorrect = correct;
  d.solved = (d.solved || 0) + (correct ? 1 : 0);
  return { daily: d, already: false, correct };
}

// ================================================================ Sticker Book
const EXP_ART = { 'colour-change': '🧪', 'density-tower': '🌈', 'states-of-matter': '🧊', ramps: '🎢', magnets: '🧲', circuits: '💡', 'plant-growth': '🌱', 'water-cycle': '🌧️', 'food-chain': '🦊' };
export const STICKERS = [
  ...EXPERIMENTS.flatMap((e) => e.levels.map((l, i) => ({ id: `${e.id}-l${i + 1}`, art: EXP_ART[e.id], name: l.name, fact: l.goal, how: `Finish ${e.title}, level ${i + 1}.` }))),
  { id: 'potion-5', art: '⚗️', name: 'Potion Apprentice', fact: 'Five discoveries in the Potion Mixer.', how: 'Make 5 discoveries in the Potion Mixer.' },
  { id: 'potion-all', art: '🧙', name: 'Potion Master', fact: 'Every potion discovered!', how: `Make all ${REACTIONS.length} discoveries in the Potion Mixer.` },
  { id: 'rocket-bronze', art: '🥉', name: 'Lift-off', fact: `A rocket above ${MEDALS[0].height} m.`, how: `Launch a rocket above ${MEDALS[0].height} m.` },
  { id: 'rocket-silver', art: '🥈', name: 'Sky High', fact: `A rocket above ${MEDALS[1].height} m.`, how: `Launch a rocket above ${MEDALS[1].height} m.` },
  { id: 'rocket-gold', art: '🚀', name: 'Rocket Scientist', fact: 'The perfect rocket design.', how: `Launch a rocket above ${MEDALS[2].height} m.` },
  { id: 'duel', art: '🏆', name: 'Quiz Champion', fact: 'Won a Family Quiz Duel.', how: 'Win a Family Quiz Duel.' },
  { id: 'daily-1', art: '🔍', name: 'Mystery Solver', fact: 'Solved a Daily Mystery.', how: 'Answer a Daily Mystery correctly.' },
  { id: 'daily-3', art: '📅', name: 'Three-Day Streak', fact: 'Three days of mysteries in a row.', how: 'Play the Daily Mystery 3 days in a row.' },
  { id: 'daily-7', art: '🌟', name: 'Week of Wonder', fact: 'Seven days of mysteries in a row.', how: 'Play the Daily Mystery 7 days in a row.' },
  { id: 'arcade-match', art: '⚛️', name: 'Element Master', fact: 'Every Element Match level cleared.', how: 'Clear all 15 Element Match levels.' },
  { id: 'arcade-orbit', art: '🛰️', name: 'Space Navigator', fact: 'Every Orbit Slingshot level cleared.', how: 'Reach the station in all 12 Orbit Slingshot levels.' },
  { id: 'arcade-germs', art: '🦠', name: 'Immune Hero', fact: 'Held off 10 waves of germs.', how: 'Clear wave 10 in Germ Defender.' },
  { id: 'arcade-circuit', art: '⚡', name: 'Spark Engineer', fact: 'Every Circuit Rush level lit up.', how: 'Light up all 15 Circuit Rush levels.' },
];

export function emptyActivities() {
  return { potions: [], rocketBest: 0, duelWins: 0, daily: { last: null, streak: 0, best: 0, solved: 0, lastCorrect: false } };
}

/** Which stickers are earned, from the whole save. */
export function stickersEarned(save) {
  const a = save.activities || emptyActivities();
  const got = new Set();
  for (const [id, levels] of Object.entries(save.completed || {})) for (const lv of Object.keys(levels)) got.add(`${id}-l${lv}`);
  if (a.potions.length >= 5) got.add('potion-5');
  if (a.potions.length >= REACTIONS.length) got.add('potion-all');
  for (const m of MEDALS) if (a.rocketBest >= m.height) got.add(`rocket-${m.id}`);
  if (a.duelWins > 0) got.add('duel');
  if (a.daily.solved > 0) got.add('daily-1');
  if (a.daily.best >= 3) got.add('daily-3');
  if (a.daily.best >= 7) got.add('daily-7');
  const ar = save.arcade;
  if (ar) {
    const cleared = (g, n) => Object.values(ar.games[g].levels).filter((v) => v > 0).length >= n;
    if (cleared('match', 15)) got.add('arcade-match');
    if (cleared('orbit', 12)) got.add('arcade-orbit');
    if (ar.games.germs.stars >= 3) got.add('arcade-germs');
    if (cleared('circuit', 15)) got.add('arcade-circuit');
  }
  return STICKERS.filter((s) => got.has(s.id)).map((s) => s.id);
}

/** Cleans activity data from storage. */
export function migrateActivities(raw) {
  const a = emptyActivities();
  if (!raw || typeof raw !== 'object') return a;
  if (Array.isArray(raw.potions)) a.potions = raw.potions.filter((p) => REACTIONS.some((r) => r.id === p));
  if (Number.isFinite(raw.rocketBest)) a.rocketBest = Math.max(0, Math.min(200, Math.round(raw.rocketBest)));
  if (Number.isInteger(raw.duelWins) && raw.duelWins >= 0) a.duelWins = raw.duelWins;
  const d = raw.daily;
  if (d && typeof d === 'object') {
    if (typeof d.last === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d.last)) a.daily.last = d.last;
    for (const k of ['streak', 'best', 'solved']) if (Number.isInteger(d[k]) && d[k] >= 0) a.daily[k] = d[k];
    a.daily.lastCorrect = !!d.lastCorrect;
  }
  return a;
}

export const ACTIVITY_LOGIC = { [potionMixer.id]: potionMixer, [rocketLaunch.id]: rocketLaunch };
