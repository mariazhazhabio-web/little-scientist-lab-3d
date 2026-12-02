// Circuit Rush: every tile holds a piece of wire. Tap to turn it. Join the
// battery to every bulb before time runs out. Pure logic.
//
// Wire sides are bits: N=1, E=2, S=4, W=8. A puzzle is built from a random
// tree that reaches every tile, so a solution always exists, then each tile
// is turned a random amount.
import { makeRng } from './rng.js';

export const N = 1;
export const E = 2;
export const S = 4;
export const W = 8;
const DIRS = [[N, -1, 0, S], [E, 0, 1, W], [S, 1, 0, N], [W, 0, -1, E]];

export const rotate = (mask, times = 1) => {
  let m = mask;
  for (let i = 0; i < ((times % 4) + 4) % 4; i++) m = ((m << 1) | (m >> 3)) & 15;
  return m;
};

const lv = (n, rows, cols, bulbs, seconds) => ({ n, rows, cols, bulbs, seconds });
export const CIRCUIT_LEVELS = [
  lv(1, 3, 3, 1, 60), lv(2, 3, 4, 1, 60), lv(3, 4, 4, 1, 70), lv(4, 4, 4, 2, 70), lv(5, 4, 5, 2, 80),
  lv(6, 5, 5, 2, 90), lv(7, 5, 5, 3, 90), lv(8, 5, 6, 2, 100), lv(9, 5, 6, 3, 100), lv(10, 6, 6, 3, 110),
  lv(11, 6, 6, 4, 115), lv(12, 6, 7, 3, 120), lv(13, 6, 7, 4, 125), lv(14, 7, 7, 4, 135), lv(15, 7, 7, 5, 150),
];

/** Builds a level: { rows, cols, tiles: [[{mask, turns}]], battery: row, bulbs: [rows], seconds }. */
export function newCircuit(levelN, seed = Date.now()) {
  const L = CIRCUIT_LEVELS[levelN - 1];
  const rng = makeRng(seed);
  const { rows, cols } = L;
  const masks = Array.from({ length: rows }, () => Array(cols).fill(0));
  // Randomised depth-first spanning tree.
  const seen = Array.from({ length: rows }, () => Array(cols).fill(false));
  const stack = [[rng.int(rows), rng.int(cols)]];
  seen[stack[0][0]][stack[0][1]] = true;
  while (stack.length) {
    const [r, c] = stack[stack.length - 1];
    const options = DIRS.filter(([, dr, dc]) => r + dr >= 0 && r + dr < rows && c + dc >= 0 && c + dc < cols && !seen[r + dr][c + dc]);
    if (!options.length) { stack.pop(); continue; }
    const [bit, dr, dc, back] = options[rng.int(options.length)];
    masks[r][c] |= bit;
    masks[r + dr][c + dc] |= back;
    seen[r + dr][c + dc] = true;
    stack.push([r + dr, c + dc]);
  }
  const battery = rng.int(rows);
  masks[battery][0] |= W;
  const bulbRows = [];
  const pool = Array.from({ length: rows }, (_, i) => i);
  for (let i = 0; i < Math.min(L.bulbs, rows); i++) bulbRows.push(pool.splice(rng.int(pool.length), 1)[0]);
  bulbRows.sort((a, b) => a - b);
  for (const r of bulbRows) masks[r][cols - 1] |= E;
  // Scramble, making sure the start is not already solved.
  let tiles;
  do {
    tiles = masks.map((row) => row.map((m) => {
      const turns = rng.int(4);
      return { mask: rotate(m, turns), solved: m, turns: (4 - turns) % 4 };
    }));
  } while (lit(tiles, battery, bulbRows).allBulbs);
  return { level: levelN, rows, cols, tiles, battery, bulbs: bulbRows, seconds: L.seconds, left: L.seconds, taps: 0, over: false, won: false };
}

/** Which tiles carry power from the battery, and which bulbs are lit. */
export function lit(tiles, battery, bulbs) {
  const rows = tiles.length;
  const cols = tiles[0].length;
  const on = Array.from({ length: rows }, () => Array(cols).fill(false));
  if (!(tiles[battery][0].mask & W)) return { on, bulbsLit: [], allBulbs: false };
  const q = [[battery, 0]];
  on[battery][0] = true;
  while (q.length) {
    const [r, c] = q.shift();
    for (const [bit, dr, dc, back] of DIRS) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nc < 0 || nr >= rows || nc >= cols || on[nr][nc]) continue;
      if (tiles[r][c].mask & bit && tiles[nr][nc].mask & back) {
        on[nr][nc] = true;
        q.push([nr, nc]);
      }
    }
  }
  const bulbsLit = bulbs.filter((r) => on[r][cols - 1] && tiles[r][cols - 1].mask & E);
  return { on, bulbsLit, allBulbs: bulbsLit.length === bulbs.length };
}

/** Turn one tile a quarter turn clockwise. */
export function turnTile(c0, r, c) {
  if (c0.over) return c0;
  const g = { ...c0, tiles: c0.tiles.map((row) => row.map((t) => ({ ...t }))) };
  const t = g.tiles[r]?.[c];
  if (!t) return c0;
  t.mask = rotate(t.mask, 1);
  t.turns = (t.turns + 3) % 4;
  g.taps += 1;
  const L = lit(g.tiles, g.battery, g.bulbs);
  if (L.allBulbs) { g.won = true; g.over = true; }
  return g;
}

export function tickCircuit(c0, dt) {
  if (c0.over) return c0;
  const left = Math.max(0, c0.left - dt);
  return { ...c0, left, over: left <= 0 };
}

export function circuitStars(g) {
  if (!g.won) return 0;
  const f = g.left / g.seconds;
  return f >= 0.5 ? 3 : f >= 0.25 ? 2 : 1;
}

/** The taps still needed on each tile to reach the built-in solution (for tests and hints). */
export function solutionTaps(g) {
  const out = [];
  g.tiles.forEach((row, r) => row.forEach((t, c) => {
    // Tiles like straight wires look the same after two turns: count the fewest taps to match.
    for (let k = 0; k < 4; k++) if (rotate(t.mask, k) === t.solved) { if (k) out.push({ r, c, taps: k }); break; }
  }));
  return out;
}
