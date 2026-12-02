// Arcade progress and rewards: per-game levels and bests, Lab Coins, daily
// quests, the Lab Shop and the grown-ups' break reminder. Pure functions.
//
// Healthy-play rules for a kids' title: coins are only earned by playing,
// never bought; nothing is random-for-reward; quests reset daily but missing
// a day costs nothing; the shop sells looks only, never advantages.
import { MATCH_LEVELS } from './match.js';
import { ORBIT_LEVELS } from './orbit.js';
import { CIRCUIT_LEVELS } from './circuit.js';
import { WAVE_STARS } from './germs.js';

export const GAMES = {
  match: { title: 'Element Match', levels: MATCH_LEVELS.length },
  orbit: { title: 'Orbit Slingshot', levels: ORBIT_LEVELS.length },
  germs: { title: 'Germ Defender', levels: 0 },
  circuit: { title: 'Circuit Rush', levels: CIRCUIT_LEVELS.length },
};

export function emptyArcade() {
  return {
    coins: 0,
    games: { match: { levels: {}, best: {} }, orbit: { levels: {} }, germs: { best: 0, bestWave: 0, stars: 0 }, circuit: { levels: {}, best: {} } },
    owned: [],
    quests: { day: null, list: [], bonus: false },
    reminder: 0, // minutes of play before a break reminder; 0 = off
  };
}

const int = (n, max = 1e9) => (Number.isInteger(n) && n >= 0 ? Math.min(n, max) : 0);
export function migrateArcade(raw) {
  const a = emptyArcade();
  if (!raw || typeof raw !== 'object') return a;
  a.coins = int(raw.coins, 1e6);
  for (const g of ['match', 'orbit', 'circuit']) {
    const src = raw.games?.[g]?.levels;
    if (src && typeof src === 'object') for (const [k, v] of Object.entries(src)) if (+k >= 1 && +k <= GAMES[g].levels && [0, 1, 2, 3].includes(v)) a.games[g].levels[k] = v;
    const best = raw.games?.[g]?.best;
    if (best && typeof best === 'object' && g !== 'orbit') for (const [k, v] of Object.entries(best)) if (+k >= 1 && +k <= GAMES[g].levels) a.games[g].best[k] = int(v);
  }
  const gm = raw.games?.germs;
  if (gm) { a.games.germs.best = int(gm.best); a.games.germs.bestWave = int(gm.bestWave, 999); a.games.germs.stars = int(gm.stars, 3); }
  if (Array.isArray(raw.owned)) a.owned = raw.owned.filter((id) => SHOP.some((s) => s.id === id));
  if (raw.quests && typeof raw.quests.day === 'string' && Array.isArray(raw.quests.list)) {
    a.quests = { day: raw.quests.day, list: raw.quests.list.filter((q) => QUESTS[q.id]).map((q) => ({ id: q.id, progress: int(q.progress), claimed: !!q.claimed })), bonus: !!raw.quests.bonus };
  }
  if ([0, 20, 30, 45, 60].includes(raw.reminder)) a.reminder = raw.reminder;
  return a;
}

// ------------------------------------------------------------ levels & rewards
export const levelUnlockedArcade = (a, game, n) => n === 1 || a.games[game].levels[n - 1] > 0;
export const gameStars = (a, game) => (game === 'germs' ? a.games.germs.stars : Object.values(a.games[game].levels).reduce((x, y) => x + y, 0));
export const maxGameStars = (game) => (game === 'germs' ? WAVE_STARS.length : GAMES[game].levels * 3);

/**
 * Records a finished round. result: { game, level?, stars, score?, wave? }.
 * Coins: 10 per newly earned star (+5 for a first clear), 2 for a replay that
 * clears, 1 for trying. Germ Defender: 3 per wave cleared, up to 45.
 */
export function recordRound(a0, result) {
  const a = JSON.parse(JSON.stringify(a0));
  let coins = 0;
  let newBest = false;
  if (result.game === 'germs') {
    const g = a.games.germs;
    newBest = result.score > g.best;
    g.best = Math.max(g.best, result.score);
    g.bestWave = Math.max(g.bestWave, result.wave);
    const before = g.stars;
    g.stars = Math.max(g.stars, result.stars);
    coins = Math.min(45, result.wave * 3) + (g.stars - before) * 10;
  } else {
    const g = a.games[result.game];
    const prev = g.levels[result.level];
    if (result.stars > (prev ?? 0)) coins = (result.stars - (prev ?? 0)) * 10 + (prev ? 0 : 5);
    else coins = result.stars > 0 ? 2 : 1;
    if (result.stars > 0 || prev !== undefined) g.levels[result.level] = Math.max(prev ?? 0, result.stars);
    if (g.best && result.score !== undefined) {
      newBest = result.score > (g.best[result.level] ?? -1);
      g.best[result.level] = Math.max(g.best[result.level] ?? 0, result.score);
    }
  }
  a.coins += coins;
  return { arcade: a, coins, newBest };
}

// ------------------------------------------------------------ daily quests
export const QUESTS = {
  'match-score': { text: 'Score 2,000 in one Element Match level', event: 'match-score', target: 2000, measure: 'max' },
  'match-combo': { text: 'Make a ×3 combo in Element Match', event: 'match-combo', target: 3, measure: 'max' },
  'orbit-dust': { text: 'Collect 6 stardust in Orbit Slingshot', event: 'orbit-dust', target: 6, measure: 'sum' },
  'orbit-3star': { text: 'Earn 3 stars on any Orbit level', event: 'orbit-stars', target: 3, measure: 'max' },
  'germ-wave': { text: 'Reach wave 4 in Germ Defender', event: 'germ-wave', target: 4, measure: 'max' },
  'germ-zap': { text: 'Zap 40 germs', event: 'germ-zap', target: 40, measure: 'sum' },
  'circuit-win': { text: 'Light up 2 Circuit Rush levels', event: 'circuit-win', target: 2, measure: 'sum' },
  'arcade-3': { text: 'Play 3 arcade rounds', event: 'arcade-round', target: 3, measure: 'sum' },
  'lab-level': { text: 'Finish any lab level', event: 'lab-level', target: 1, measure: 'sum' },
  potion: { text: 'Make a potion in the Potion Mixer', event: 'potion', target: 1, measure: 'sum' },
  daily: { text: 'Solve today’s Daily Mystery', event: 'daily', target: 1, measure: 'sum' },
};
export const QUEST_COINS = 30;
export const QUEST_BONUS = 20;

const dayNum = (key) => Math.floor(Date.UTC(+key.slice(0, 4), +key.slice(5, 7) - 1, +key.slice(8, 10)) / 86400000);
/** Three quests for a day, the same all day, always from three different kinds. */
export function questsFor(day) {
  const ids = Object.keys(QUESTS);
  const n = dayNum(day);
  const picks = [];
  let k = n * 7;
  while (picks.length < 3) {
    const id = ids[((k % ids.length) + ids.length) % ids.length];
    const kind = id.split('-')[0];
    if (!picks.some((p) => p.split('-')[0] === kind)) picks.push(id);
    k += 5;
  }
  return picks;
}

/** Makes sure today's quests are loaded (yesterday's simply disappear: no penalty). */
export function ensureQuests(a0, day) {
  if (a0.quests.day === day) return a0;
  return { ...a0, quests: { day, list: questsFor(day).map((id) => ({ id, progress: 0, claimed: false })), bonus: false } };
}

/** Feeds a game event to today's quests. Returns { arcade, completed: [quest ids] }. */
export function questEvent(a0, day, event, value = 1) {
  const a = ensureQuests(a0, day);
  const completed = [];
  const list = a.quests.list.map((q) => {
    const Q = QUESTS[q.id];
    if (Q.event !== event || q.progress >= Q.target) return q;
    const progress = Math.min(Q.target, Q.measure === 'max' ? Math.max(q.progress, value) : q.progress + value);
    if (progress >= Q.target) completed.push(q.id);
    return { ...q, progress };
  });
  return { arcade: { ...a, quests: { ...a.quests, list } }, completed };
}

export function claimQuest(a0, id) {
  const q = a0.quests.list.find((x) => x.id === id);
  if (!q || q.claimed || q.progress < QUESTS[id].target) return { arcade: a0, coins: 0 };
  const list = a0.quests.list.map((x) => (x.id === id ? { ...x, claimed: true } : x));
  let coins = QUEST_COINS;
  let bonus = a0.quests.bonus;
  if (!bonus && list.every((x) => x.claimed)) { coins += QUEST_BONUS; bonus = true; }
  return { arcade: { ...a0, coins: a0.coins + coins, quests: { ...a0.quests, list, bonus } }, coins };
}

// ------------------------------------------------------------ Lab Shop (looks only)
export const SHOP = [
  { id: 'coat-ruby', kind: 'coat', label: 'Ruby red coat', colour: '#e03131', price: 60 },
  { id: 'coat-neon', kind: 'coat', label: 'Neon green coat', colour: '#94d82d', price: 90 },
  { id: 'coat-galaxy', kind: 'coat', label: 'Galaxy coat', colour: '#5f3dc4', price: 140 },
  { id: 'bench-candy', kind: 'bench', label: 'Candy bench', colour: '#ff8787', price: 80 },
  { id: 'bench-midnight', kind: 'bench', label: 'Midnight bench', colour: '#1c2541', price: 150 },
  { id: 'crystal', kind: 'gadget', label: 'Giant crystal', price: 100 },
  { id: 'volcano', kind: 'gadget', label: 'Volcano model', price: 160 },
  { id: 'dino', kind: 'gadget', label: 'Dinosaur skeleton', price: 220 },
];

export function buy(a0, id) {
  const item = SHOP.find((s) => s.id === id);
  if (!item || a0.owned.includes(id)) return { arcade: a0, ok: false, reason: 'owned' };
  if (a0.coins < item.price) return { arcade: a0, ok: false, reason: 'coins' };
  return { arcade: { ...a0, coins: a0.coins - item.price, owned: [...a0.owned, id] }, ok: true };
}
