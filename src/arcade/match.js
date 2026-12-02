// Element Match: a match-3 puzzle with chemical elements. Pure logic.
//
// A move swaps two neighbouring tiles. Lines of 3+ of the same element clear.
// Line of 4 makes a Spark (clears its whole row or column when cleared);
// an L or T shape makes a Blast (clears a 3×3 area); a line of 5 makes a
// Nucleus, which swapped with any tile clears every tile of that element.
// Cleared tiles fall and new ones drop in; each cascade raises the combo.
import { makeRng } from './rng.js';

export const SIZE = 7;
export const ELEMENTS = [
  { sym: 'H', name: 'Hydrogen', colour: '#4dabf7', fact: 'Hydrogen is the lightest element and fuels the Sun.' },
  { sym: 'O', name: 'Oxygen', colour: '#ff6b6b', fact: 'Oxygen makes up about a fifth of the air we breathe.' },
  { sym: 'C', name: 'Carbon', colour: '#495057', fact: 'Carbon is in every living thing, and in diamonds and pencil lead.' },
  { sym: 'N', name: 'Nitrogen', colour: '#845ef7', fact: 'Nitrogen is most of the air: about 78%.' },
  { sym: 'Na', name: 'Sodium', colour: '#fab005', fact: 'Sodium plus chlorine makes table salt.' },
  { sym: 'Fe', name: 'Iron', colour: '#e8590c', fact: 'Iron is in your blood, carrying oxygen around your body.' },
];

const L = (n, types, moves, goals, stars) => ({ n, types, moves, goals, stars });
/** 15 levels: goals are element counts to collect; stars are score thresholds once the goal is met. */
export const MATCH_LEVELS = [
  L(1, 4, 15, { 0: 15 }, [0, 2200, 3600]),
  L(2, 4, 15, { 1: 18 }, [0, 2400, 3800]),
  L(3, 4, 14, { 0: 14, 1: 14 }, [0, 2400, 3600]),
  L(4, 5, 16, { 2: 16 }, [0, 2000, 2900]),
  L(5, 5, 16, { 0: 14, 2: 14 }, [0, 2000, 2800]),
  L(6, 5, 15, { 3: 18 }, [0, 2100, 3100]),
  L(7, 5, 16, { 1: 16, 3: 16 }, [0, 2200, 3100]),
  L(8, 5, 16, { 0: 14, 1: 14, 2: 14 }, [0, 2400, 3400]),
  L(9, 6, 19, { 4: 16 }, [0, 1800, 2600]),
  L(10, 6, 18, { 4: 14, 0: 14 }, [0, 1900, 2600]),
  L(11, 6, 17, { 5: 17 }, [0, 1700, 2300]),
  L(12, 6, 18, { 5: 14, 1: 14 }, [0, 2000, 2800]),
  L(13, 6, 18, { 2: 15, 3: 15 }, [0, 1900, 2600]),
  L(14, 6, 20, { 0: 12, 4: 12, 5: 12 }, [0, 2100, 2800]),
  L(15, 6, 22, { 1: 13, 2: 13, 3: 13, 5: 13 }, [0, 2500, 3300]),
];

const clone = (g) => g.map((row) => row.map((t) => (t ? { ...t } : null)));

export function newMatchGame(levelN, seed = Date.now()) {
  const level = MATCH_LEVELS[levelN - 1];
  const rng = makeRng(seed);
  let id = 1;
  const tile = (t) => ({ id: id++, t, s: null });
  const grid = [];
  for (let r = 0; r < SIZE; r++) {
    grid.push([]);
    for (let c = 0; c < SIZE; c++) {
      let t;
      do t = rng.int(level.types);
      while ((c >= 2 && grid[r][c - 1].t === t && grid[r][c - 2].t === t) || (r >= 2 && grid[r - 1][c].t === t && grid[r - 2][c].t === t));
      grid[r].push(tile(t));
    }
  }
  const g = { level: levelN, types: level.types, grid, moves: level.moves, score: 0, collected: {}, nextId: id, seed: rng.state(), over: false, won: false, bestCombo: 0 };
  if (!hasMove(g.grid)) return newMatchGame(levelN, seed + 1);
  return g;
}

function rngFor(g) {
  const r = makeRng(g.seed);
  return r;
}

const inside = (r, c) => r >= 0 && c >= 0 && r < SIZE && c < SIZE;
export const adjacent = (a, b) => Math.abs(a.r - b.r) + Math.abs(a.c - b.c) === 1;

/** All runs of 3+ matching (non-Nucleus) tiles. */
export function findRuns(grid) {
  const runs = [];
  for (let r = 0; r < SIZE; r++) {
    let c = 0;
    while (c < SIZE) {
      const t = grid[r][c]?.t;
      let e = c;
      while (e + 1 < SIZE && t !== undefined && t !== -1 && grid[r][e + 1]?.t === t) e++;
      if (t !== undefined && t !== -1 && e - c + 1 >= 3) runs.push({ dir: 'h', t, cells: Array.from({ length: e - c + 1 }, (_, k) => ({ r, c: c + k })) });
      c = e + 1;
    }
  }
  for (let c = 0; c < SIZE; c++) {
    let r = 0;
    while (r < SIZE) {
      const t = grid[r][c]?.t;
      let e = r;
      while (e + 1 < SIZE && t !== undefined && t !== -1 && grid[e + 1][c]?.t === t) e++;
      if (t !== undefined && t !== -1 && e - r + 1 >= 3) runs.push({ dir: 'v', t, cells: Array.from({ length: e - r + 1 }, (_, k) => ({ r: r + k, c })) });
      r = e + 1;
    }
  }
  return runs;
}

function swapCells(grid, a, b) {
  const t = grid[a.r][a.c];
  grid[a.r][a.c] = grid[b.r][b.c];
  grid[b.r][b.c] = t;
}

/** Is there at least one move that makes a match (or uses a Nucleus)? */
export function hasMove(grid) {
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      if (grid[r][c]?.s === 'nucleus') return true;
      for (const [dr, dc] of [[0, 1], [1, 0]]) {
        const b = { r: r + dr, c: c + dc };
        if (!inside(b.r, b.c)) continue;
        const g = clone(grid);
        swapCells(g, { r, c }, b);
        if (findRuns(g).length) return true;
      }
    }
  }
  return false;
}

/** A move that works (used for hints and tests). */
export function findMove(grid) {
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      for (const [dr, dc] of [[0, 1], [1, 0]]) {
        const a = { r, c };
        const b = { r: r + dr, c: c + dc };
        if (!inside(b.r, b.c)) continue;
        if (grid[r][c]?.s === 'nucleus' || grid[b.r][b.c]?.s === 'nucleus') return [a, b];
        const g = clone(grid);
        swapCells(g, a, b);
        if (findRuns(g).length) return [a, b];
      }
    }
  }
  return null;
}

/** Cells a special tile clears when it goes off. */
function specialArea(grid, r, c, s) {
  const out = [];
  if (s === 'row') for (let k = 0; k < SIZE; k++) out.push({ r, c: k });
  if (s === 'col') for (let k = 0; k < SIZE; k++) out.push({ r: k, c });
  if (s === 'blast') for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if (inside(r + dr, c + dc)) out.push({ r: r + dr, c: c + dc });
  return out;
}

/**
 * Plays a move. Returns { ok, game, steps } where each step is
 * { cleared: [{id,r,c,t,s}], created: [{id,r,c,s}], grid, combo, gained }
 * so the screen can animate pops and falls in order.
 */
export function playMove(g0, a, b) {
  if (g0.over) return { ok: false, game: g0, steps: [] };
  if (!adjacent(a, b) || !inside(a.r, a.c) || !inside(b.r, b.c)) return { ok: false, game: g0, steps: [] };
  const g = { ...g0, grid: clone(g0.grid), collected: { ...g0.collected } };
  const rng = rngFor(g);
  const A = g.grid[a.r][a.c];
  const B = g.grid[b.r][b.c];
  swapCells(g.grid, a, b);
  const steps = [];
  let combo = 0;
  let forced = null; // cells cleared by a Nucleus swap

  if (A.s === 'nucleus' || B.s === 'nucleus') {
    const other = A.s === 'nucleus' ? B : A;
    const target = other.s === 'nucleus' ? null : other.t;
    forced = [];
    for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) {
      const t = g.grid[r][c];
      if (t.s === 'nucleus' && (t.id === A.id || t.id === B.id)) forced.push({ r, c });
      else if (target === null || t.t === target) forced.push({ r, c });
    }
  } else if (!findRuns(g.grid).length) {
    return { ok: false, game: g0, steps: [] }; // no match: the swap bounces back
  }

  g.moves -= 1;
  // Resolve cascades.
  for (;;) {
    const runs = forced ? [] : findRuns(g.grid);
    if (!runs.length && !forced) break;
    combo += 1;
    const clear = new Map(); // "r,c" -> cell
    const add = (r, c) => clear.set(`${r},${c}`, { r, c });
    const created = [];
    if (forced) forced.forEach(({ r, c }) => add(r, c));
    // Decide specials from run shapes (only on the first cascade, at the swapped cell when it is part of the run).
    const keyOf = (p) => `${p.r},${p.c}`;
    const inRun = new Map();
    for (const run of runs) for (const p of run.cells) inRun.set(keyOf(p), (inRun.get(keyOf(p)) || 0) + 1);
    const used = new Set();
    for (const run of runs) {
      run.cells.forEach((p) => add(p.r, p.c));
      const cross = run.cells.find((p) => inRun.get(keyOf(p)) > 1);
      const pivot = [b, a].find((p) => run.cells.some((q) => q.r === p.r && q.c === p.c)) ?? run.cells[Math.floor(run.cells.length / 2)];
      let s = null;
      let at = pivot;
      if (run.cells.length >= 5) s = 'nucleus';
      else if (cross) { s = 'blast'; at = cross; }
      else if (run.cells.length === 4) s = run.dir === 'h' ? 'row' : 'col';
      if (s && !used.has(keyOf(at))) {
        used.add(keyOf(at));
        created.push({ r: at.r, c: at.c, s, t: s === 'nucleus' ? -1 : run.t });
      }
    }
    // Specials caught in the clear go off, possibly chaining.
    const queue = [...clear.values()];
    const fired = new Set();
    while (queue.length) {
      const { r, c } = queue.pop();
      const t = g.grid[r][c];
      if (!t || !t.s || t.s === 'nucleus' || fired.has(t.id)) continue;
      fired.add(t.id);
      for (const p of specialArea(g.grid, r, c, t.s)) {
        if (!clear.has(keyOf(p))) {
          add(p.r, p.c);
          queue.push(p);
        }
      }
    }
    const cleared = [];
    for (const { r, c } of clear.values()) {
      const t = g.grid[r][c];
      if (!t) continue;
      if (created.some((x) => x.r === r && x.c === c)) continue; // becomes the new special instead
      cleared.push({ ...t, r, c });
      if (t.t >= 0) g.collected[t.t] = (g.collected[t.t] || 0) + 1;
      g.grid[r][c] = null;
    }
    const madeSpecials = [];
    for (const cr of created) {
      const old = g.grid[cr.r][cr.c];
      if (old && old.t >= 0) g.collected[old.t] = (g.collected[old.t] || 0) + 1;
      const t = { id: g.nextId++, t: cr.t, s: cr.s };
      g.grid[cr.r][cr.c] = t;
      madeSpecials.push({ id: t.id, r: cr.r, c: cr.c, s: cr.s });
    }
    const gained = cleared.length * 10 * combo + madeSpecials.length * 50;
    g.score += gained;
    // Gravity and refill.
    for (let c = 0; c < SIZE; c++) {
      const col = [];
      for (let r = SIZE - 1; r >= 0; r--) if (g.grid[r][c]) col.push(g.grid[r][c]);
      for (let r = SIZE - 1, k = 0; r >= 0; r--, k++) {
        g.grid[r][c] = col[k] ?? { id: g.nextId++, t: rng.int(g.types), s: null };
      }
    }
    steps.push({ cleared, created: madeSpecials, grid: clone(g.grid), combo, gained });
    forced = null;
    if (steps.length > 40) break; // safety
  }
  g.bestCombo = Math.max(g.bestCombo, combo);
  g.seed = rng.state();
  // No moves left on the board: shuffle (keeps the game going, never a dead end).
  let shuffled = false;
  if (!hasMove(g.grid)) {
    for (let tries = 0; tries < 50 && !hasMove(g.grid); tries++) {
      const all = g.grid.flat();
      for (let i = all.length - 1; i > 0; i--) {
        const j = rng.int(i + 1);
        [all[i], all[j]] = [all[j], all[i]];
      }
      g.grid = Array.from({ length: SIZE }, (_, r) => all.slice(r * SIZE, r * SIZE + SIZE));
    }
    g.seed = rng.state();
    shuffled = true;
  }
  const level = MATCH_LEVELS[g.level - 1];
  g.won = goalsMet(g);
  if (g.won) g.score += g.moves * 60; // leftover moves become bonus points
  g.over = g.won || g.moves <= 0;
  return { ok: true, game: g, steps, shuffled, bonus: g.won ? g.moves * 60 : 0, level };
}

export function goalsMet(g) {
  const goals = MATCH_LEVELS[g.level - 1].goals;
  return Object.entries(goals).every(([t, n]) => (g.collected[t] || 0) >= n);
}

export function matchStars(g) {
  if (!g.won) return 0;
  const th = MATCH_LEVELS[g.level - 1].stars;
  return g.score >= th[2] ? 3 : g.score >= th[1] ? 2 : 1;
}
