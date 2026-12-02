// Save data, unlocks, ranks and cosmetics: plain JSON, pure functions only.
import { EXPERIMENTS, SCIENCES } from '../data/content.js';
import { LOGIC } from './experiments.js';
import { emptyActivities, migrateActivities } from './activities.js';
import { emptyArcade, migrateArcade, SHOP } from '../arcade/meta.js';

export const SAVE_VERSION = 2;
export const LEVELS = [1, 2, 3];
export const MAX_STARS = EXPERIMENTS.length * LEVELS.length * 3;

// ------------------------------------------------------------ ranks & cosmetics
export const RANKS = [
  { id: 'helper', title: 'Lab Helper', stars: 0 },
  { id: 'assistant', title: 'Lab Assistant', stars: 6 },
  { id: 'junior', title: 'Junior Scientist', stars: 18 },
  { id: 'scientist', title: 'Scientist', stars: 33 },
  { id: 'senior', title: 'Senior Scientist', stars: 50 },
  { id: 'professor', title: 'Professor', stars: 68 },
];

/** Every cosmetic, and the rank that unlocks it. */
export const COSMETICS = {
  coat: [
    { id: 'white', label: 'Classic white', colour: '#ffffff', rank: 'helper' },
    { id: 'sky', label: 'Sky blue', colour: '#74c0fc', rank: 'assistant' },
    { id: 'mint', label: 'Mint green', colour: '#8ce99a', rank: 'junior' },
    { id: 'violet', label: 'Violet', colour: '#b197fc', rank: 'scientist' },
    { id: 'sunshine', label: 'Sunshine', colour: '#ffd43b', rank: 'senior' },
    { id: 'gold', label: 'Professor gold', colour: '#f08c00', rank: 'professor' },
    ...SHOP.filter((x) => x.kind === 'coat').map((x) => ({ id: x.id, label: x.label, colour: x.colour, price: x.price })),
  ],
  bench: [
    { id: 'blue', label: 'Lab blue', colour: '#7aa2ff', rank: 'helper' },
    { id: 'teal', label: 'Teal', colour: '#38d9a9', rank: 'junior' },
    { id: 'pink', label: 'Bubblegum', colour: '#f783ac', rank: 'scientist' },
    { id: 'wood', label: 'Oak wood', colour: '#c0874f', rank: 'senior' },
    { id: 'space', label: 'Deep space', colour: '#3b3172', rank: 'professor' },
    ...SHOP.filter((x) => x.kind === 'bench').map((x) => ({ id: x.id, label: x.label, colour: x.colour, price: x.price })),
  ],
  gadget: [
    { id: 'microscope', label: 'Microscope', rank: 'assistant' },
    { id: 'globe', label: 'Globe', rank: 'junior' },
    { id: 'telescope', label: 'Telescope', rank: 'scientist' },
    { id: 'robot', label: 'Robot helper', rank: 'senior' },
    { id: 'rocket', label: 'Model rocket', rank: 'professor' },
    ...SHOP.filter((x) => x.kind === 'gadget').map((x) => ({ id: x.id, label: x.label, price: x.price })),
  ],
};

const rankIndex = (id) => RANKS.findIndex((r) => r.id === id);

export function rankFor(stars) {
  let r = RANKS[0];
  for (const x of RANKS) if (stars >= x.stars) r = x;
  return r;
}
export function nextRank(stars) {
  return RANKS.find((r) => r.stars > stars) ?? null;
}
export function unlocked(save, kind, id) {
  const c = COSMETICS[kind].find((x) => x.id === id);
  if (c?.price) return !!save.arcade?.owned?.includes(id); // bought in the Lab Shop with coins
  return !!c && rankIndex(rankFor(totalStars(save)).id) >= rankIndex(c.rank);
}

// ------------------------------------------------------------ save data
export function emptySave() {
  // The child's name for certificates is deliberately NOT part of the save:
  // it stays on the device and is never sent to Playvora (see main.js).
  return {
    version: SAVE_VERSION,
    completed: {}, // { experimentId: { 1: stars, 2: stars, 3: stars } }
    inProgress: null, // { id, level, state, phase }
    cosmetics: { coat: 'white', bench: 'blue', gadgets: [] },
    activities: emptyActivities(), // Potion Mixer, Rocket Launch, Quiz Duel, Daily Mystery
    arcade: emptyArcade(), // Element Match, Orbit Slingshot, Germ Defender, Circuit Rush, coins, quests, shop
    sound: true,
  };
}

const validStars = (n) => Number.isInteger(n) && n >= 0 && n <= 3;

/** Accepts anything (corrupt storage, version 1 saves) and returns a valid save. */
export function migrate(raw) {
  const s = emptySave();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return s;
  if (raw.completed && typeof raw.completed === 'object') {
    for (const e of EXPERIMENTS) {
      const c = raw.completed[e.id];
      if (!c || typeof c !== 'object') continue;
      const levels = {};
      if ('stars' in c) {
        if (validStars(c.stars)) levels[1] = c.stars; // version 1: one level per experiment
      } else {
        for (const lv of LEVELS) if (validStars(c[lv])) levels[lv] = c[lv];
      }
      if (Object.keys(levels).length) s.completed[e.id] = levels;
    }
  }
  const ip = raw.inProgress;
  if (raw.version === SAVE_VERSION && ip && LOGIC[ip.id] && LEVELS.includes(ip.level) && ip.state && typeof ip.state === 'object' && ip.state.lv === ip.level) {
    try {
      LOGIC[ip.id].step(ip.state);
      LOGIC[ip.id].options(ip.state);
      LOGIC[ip.id].prompt(ip.state);
      s.inProgress = { id: ip.id, level: ip.level, state: ip.state, phase: ip.phase === 'quiz' ? 'quiz' : 'lab' };
    } catch {
      s.inProgress = null;
    }
  }
  if (typeof raw.sound === 'boolean') s.sound = raw.sound;
  s.activities = migrateActivities(raw.activities);
  s.arcade = migrateArcade(raw.arcade);
  const c = raw.cosmetics;
  if (c && typeof c === 'object') {
    if (COSMETICS.coat.some((x) => x.id === c.coat)) s.cosmetics.coat = c.coat;
    if (COSMETICS.bench.some((x) => x.id === c.bench)) s.cosmetics.bench = c.bench;
    if (Array.isArray(c.gadgets)) s.cosmetics.gadgets = c.gadgets.filter((g) => COSMETICS.gadget.some((x) => x.id === g));
  }
  // Never keep a cosmetic the stars no longer earn (e.g. after a reset elsewhere).
  if (!unlocked(s, 'coat', s.cosmetics.coat)) s.cosmetics.coat = 'white';
  if (!unlocked(s, 'bench', s.cosmetics.bench)) s.cosmetics.bench = 'blue';
  s.cosmetics.gadgets = s.cosmetics.gadgets.filter((g) => unlocked(s, 'gadget', g));
  return s;
}

export function scoreQuiz(quiz, answers) {
  return quiz.reduce((n, q, i) => n + (answers[i] === q.answer ? 1 : 0), 0);
}

export const levelStars = (save, id, lv) => save.completed[id]?.[lv];
export const levelDone = (save, id, lv) => levelStars(save, id, lv) !== undefined;

/** Records a finished level, keeping the best star count. */
export function complete(save, id, lv, stars) {
  const prev = levelStars(save, id, lv) ?? -1;
  return {
    ...save,
    completed: { ...save.completed, [id]: { ...(save.completed[id] || {}), [lv]: Math.max(prev, stars) } },
    inProgress: save.inProgress?.id === id ? null : save.inProgress,
  };
}

// ------------------------------------------------------------ unlocks
/** The experiments of a science in unlock order. */
export const inScience = (sc) => EXPERIMENTS.filter((e) => e.science === sc);

/** An experiment opens when the one before it in its science has level 1 done. */
export function experimentUnlocked(save, id) {
  const e = EXPERIMENTS.find((x) => x.id === id);
  const list = inScience(e.science);
  const k = list.indexOf(e);
  return k === 0 || levelDone(save, list[k - 1].id, 1);
}
/** A level opens when the level before it is done. */
export function levelUnlocked(save, id, lv) {
  return experimentUnlocked(save, id) && (lv === 1 || levelDone(save, id, lv - 1));
}

export function scienceDone(save, scienceId) {
  return inScience(scienceId).every((e) => levelDone(save, e.id, 1));
}
export function allDone(save) {
  return SCIENCES.every((sc) => scienceDone(save, sc.id));
}
export function everyLevelDone(save) {
  return EXPERIMENTS.every((e) => LEVELS.every((lv) => levelDone(save, e.id, lv)));
}

export function totalStars(save) {
  return Object.values(save.completed).reduce((n, c) => n + Object.values(c).reduce((a, b) => a + b, 0), 0);
}

/** Certificates: one per science, Master Scientist for every experiment, Lab Legend for every level. */
export function certificates(save) {
  const list = SCIENCES.filter((sc) => scienceDone(save, sc.id)).map((sc) => ({ id: sc.id, title: `${sc.label} Explorer` }));
  if (allDone(save)) list.push({ id: 'master', title: 'Master Scientist' });
  if (everyLevelDone(save)) list.push({ id: 'legend', title: 'Lab Legend' });
  return list;
}
