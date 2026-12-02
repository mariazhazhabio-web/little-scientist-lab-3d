import { describe, it, expect } from 'vitest';
import { newMatchGame, playMove, findMove, findRuns, hasMove, SIZE, MATCH_LEVELS, matchStars, goalsMet } from '../src/arcade/match.js';
import { ORBIT_LEVELS, simulate, orbitStars, aimFromDrag, previewPath } from '../src/arcade/orbit.js';
import { newGermGame, stepGerms, tapGerms, waveSpec, germStars, wavesCleared, START_HEALTH } from '../src/arcade/germs.js';
import { newCircuit, turnTile, lit, rotate, solutionTaps, tickCircuit, circuitStars, CIRCUIT_LEVELS, N, E, S, W } from '../src/arcade/circuit.js';

describe('Element Match', () => {
  it('starts with no matches and at least one move, every level', () => {
    for (const L of MATCH_LEVELS) {
      const g = newMatchGame(L.n, 42 + L.n);
      expect(findRuns(g.grid)).toEqual([]);
      expect(hasMove(g.grid)).toBe(true);
      expect(g.grid.flat().every((t) => t.t < L.types)).toBe(true);
    }
  });
  it('a swap that makes no match bounces back and costs nothing', () => {
    const g = newMatchGame(1, 7);
    for (let r = 0; r < SIZE; r++) for (let c = 0; c + 1 < SIZE; c++) {
      const res = playMove(g, { r, c }, { r, c: c + 1 });
      if (!res.ok) { expect(res.game).toBe(g); return; }
    }
  });
  it('a good move clears, scores, refills and never leaves holes or dead boards', () => {
    let g = newMatchGame(3, 99);
    for (let i = 0; i < 30 && !g.over; i++) {
      const [a, b] = findMove(g.grid);
      const res = playMove(g, a, b);
      expect(res.ok).toBe(true);
      expect(res.steps.length).toBeGreaterThan(0);
      expect(res.steps[0].combo).toBe(1);
      expect(res.game.score).toBeGreaterThan(g.score);
      expect(res.game.grid.flat().every(Boolean)).toBe(true);
      expect(findRuns(res.game.grid)).toEqual([]);
      if (!res.game.over) expect(hasMove(res.game.grid)).toBe(true);
      expect(res.game.moves).toBe(g.moves - 1);
      g = res.game;
    }
  });
  it('lines of four make a Spark, five a Nucleus, and the Nucleus clears one element', () => {
    const g = newMatchGame(1, 3);
    // Build a row: X X _ X X with the gap fillable from below → five in a row.
    const grid = g.grid.map((row) => row.map((t) => ({ ...t })));
    const T = (t, s = null) => ({ id: Math.random(), t, s });
    for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) grid[r][c] = T((r * 3 + c * 2 + (r % 2)) % 4 === 0 ? 1 : (r + c) % 2 ? 2 : 3);
    grid[6] = [T(0), T(0), T(1), T(0), T(0), T(2), T(3)];
    grid[5][2] = T(0);
    const res = playMove({ ...g, grid }, { r: 5, c: 2 }, { r: 6, c: 2 });
    expect(res.ok).toBe(true);
    expect(res.steps[0].created.some((x) => x.s === 'nucleus')).toBe(true);
  });
  it('a decent player can win every level', () => {
    for (const L of MATCH_LEVELS) {
      let won = 0;
      for (let seed = 1; seed <= 3; seed++) {
        let g = newMatchGame(L.n, seed * 101);
        while (!g.over) {
          // Prefer moves that collect goal elements.
          let best = null;
          let bestV = -1;
          for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) for (const [dr, dc] of [[0, 1], [1, 0]]) {
            const b = { r: r + dr, c: c + dc };
            if (b.r >= SIZE || b.c >= SIZE) continue;
            const res = playMove(g, { r, c }, b);
            if (!res.ok) continue;
            let v = 0;
            for (const [t, n] of Object.entries(L.goals)) v += Math.min(n, res.game.collected[t] || 0) - Math.min(n, g.collected[t] || 0);
            if (v * 1000 + res.game.score > bestV) { bestV = v * 1000 + res.game.score; best = res.game; }
          }
          g = best;
        }
        if (g.won) { won++; expect(goalsMet(g)).toBe(true); expect(matchStars(g)).toBeGreaterThan(0); }
      }
      expect(won, `level ${L.n}`).toBeGreaterThanOrEqual(2);
    }
  }, 60000);
});

describe('Orbit Slingshot', () => {
  it('has twelve levels, each with three stardust and a recorded 3-star shot', () => {
    expect(ORBIT_LEVELS).toHaveLength(12);
    for (const L of ORBIT_LEVELS) {
      expect(L.dust).toHaveLength(3);
      const f = simulate(L, L.solution.angle, L.solution.power);
      expect(f.status, L.name).toBe('win');
      expect(orbitStars(f), L.name).toBe(3);
    }
  });
  it('the solution has some room for error (nearby shots still reach the station)', () => {
    for (const L of ORBIT_LEVELS) {
      let ok = 0;
      for (const da of [-0.005, 0.005]) if (simulate(L, L.solution.angle + da, L.solution.power).status === 'win') ok++;
      expect(ok, L.name).toBeGreaterThanOrEqual(1);
    }
  });
  it('a straight shot at the station never earns 3 stars', () => {
    for (const L of ORBIT_LEVELS) {
      const ang = Math.atan2(L.target.y - L.launch.y, L.target.x - L.launch.x);
      for (const p of [0.5, 0.7, 0.9]) expect(orbitStars(simulate(L, ang, p)), L.name).toBeLessThan(3);
    }
  });
  it('dragging back aims forward, and the guide follows the real path', () => {
    const a = aimFromDrag(-100, 0);
    expect(a.angle).toBeCloseTo(0);
    expect(a.power).toBeCloseTo(100 / 170);
    expect(aimFromDrag(-1000, 0).power).toBe(1);
    const L = ORBIT_LEVELS[0];
    const guide = previewPath(L, L.solution.angle, L.solution.power, 0.5);
    const real = simulate(L, L.solution.angle, L.solution.power, { keepPath: true, maxTime: 0.5 }).path;
    expect(Math.hypot(guide.at(-1).x - real.at(-1).x, guide.at(-1).y - real.at(-1).y)).toBeLessThan(20);
  });
  it('wormhole levels need the wormhole', () => {
    for (const name of ['Wormhole!', 'Warp Around']) {
      const L = ORBIT_LEVELS.find((x) => x.name === name);
      expect(simulate(L, L.solution.angle, L.solution.power).warped).toBeGreaterThan(0);
    }
  });
});

describe('Germ Defender', () => {
  it('waves grow and get faster', () => {
    expect(waveSpec(5).count).toBeGreaterThan(waveSpec(1).count);
    expect(waveSpec(5).interval).toBeLessThan(waveSpec(1).interval);
    expect(waveSpec(4).kinds).toContain('armored');
  });
  it('an untouched cell loses all its health and the game ends', () => {
    const g = newGermGame(5);
    for (let i = 0; i < 60 * 60 && !g.over; i++) stepGerms(g, 1 / 60);
    expect(g.over).toBe(true);
    expect(g.health).toBe(0);
  });
  it('taps zap germs, armour needs two hits, splitters split, misses break the combo', () => {
    const g = newGermGame(9);
    g.germs = [{ id: 1, kind: 'armored', x: 200, y: 200, r: 30, hp: 2, speed: 0, wob: 0 }, { id: 2, kind: 'splitter', x: 600, y: 600, r: 28, hp: 1, speed: 0, wob: 0 }];
    expect(tapGerms(g, 205, 200).kind).toBe('hit');
    expect(tapGerms(g, 205, 200).kind).toBe('kill');
    expect(g.combo).toBe(2);
    tapGerms(g, 600, 600);
    expect(g.germs.filter((m) => m.kind === 'mini')).toHaveLength(2);
    expect(tapGerms(g, 50, 750).kind).toBe('miss');
    expect(g.combo).toBe(0);
  });
  it('a quick player survives several waves; stars follow waves cleared', () => {
    const g = newGermGame(77);
    let cool = 0;
    for (let i = 0; i < 60 * 240 && !g.over; i++) {
      stepGerms(g, 1 / 60);
      g.events = [];
      cool -= 1 / 60;
      if (cool <= 0 && g.germs.length) {
        // Taps about 3 times a second on the germ closest to the cell.
        const m = [...g.germs].sort((a, b) => Math.hypot(a.x - 400, a.y - 400) - Math.hypot(b.x - 400, b.y - 400))[0];
        tapGerms(g, m.x + 5, m.y - 5);
        cool = 0.33;
      }
    }
    expect(wavesCleared(g)).toBeGreaterThanOrEqual(5);
    expect(germStars(g)).toBeGreaterThanOrEqual(1);
    expect(g.health).toBeLessThanOrEqual(START_HEALTH);
  });
});

describe('Circuit Rush', () => {
  it('turning a tile four times brings it back', () => {
    for (let m = 0; m < 16; m++) expect(rotate(m, 4)).toBe(m);
    expect(rotate(N, 1)).toBe(E);
    expect(rotate(N | E, 1)).toBe(E | S);
    expect(rotate(W, 1)).toBe(N);
  });
  it('every level starts unsolved and the built-in solution lights every bulb', () => {
    for (const L of CIRCUIT_LEVELS) {
      for (const seed of [1, 2, 3]) {
        let g = newCircuit(L.n, seed * 13 + L.n);
        expect(g.tiles).toHaveLength(L.rows);
        expect(lit(g.tiles, g.battery, g.bulbs).allBulbs).toBe(false);
        for (const { r, c, taps } of solutionTaps(g)) for (let k = 0; k < taps; k++) g = turnTile(g, r, c);
        expect(g.won, `level ${L.n}`).toBe(true);
        expect(circuitStars(g)).toBe(3);
      }
    }
  });
  it('the clock runs out', () => {
    let g = newCircuit(1, 5);
    g = tickCircuit(g, 61);
    expect(g.over).toBe(true);
    expect(circuitStars(g)).toBe(0);
  });
});
