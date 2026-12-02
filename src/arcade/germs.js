// Germ Defender: germs drift in towards a body cell; tap them before they
// reach it. Waves get bigger and faster. Pure logic, stepped by the screen.
import { makeRng } from './rng.js';

export const WORLD = 800;
export const CELL = { x: 400, y: 400, r: 74 };
export const START_HEALTH = 5;
export const GERM_TYPES = {
  bacteria: { label: 'Bacteria', r: 26, speed: 42, hp: 1, points: 10, colour: '#51cf66', fact: 'Bacteria are tiny living cells. Most are harmless, and some even help you digest food.' },
  virus: { label: 'Virus', r: 20, speed: 72, hp: 1, points: 15, colour: '#cc5de8', fact: 'Viruses are much smaller than bacteria. They need your cells to make copies of themselves.' },
  armored: { label: 'Armoured bacteria', r: 30, speed: 30, hp: 2, points: 25, colour: '#ff922b', fact: 'Some bacteria have a tough outer coat, so your body has to hit them twice.' },
  splitter: { label: 'Splitting bacteria', r: 28, speed: 40, hp: 1, points: 15, colour: '#339af0', fact: 'Bacteria multiply by splitting in two. That is why infections can grow fast.' },
  mini: { label: 'Small bacteria', r: 16, speed: 60, hp: 1, points: 5, colour: '#74c0fc' },
};
export const POWERUPS = {
  antibody: { label: 'Antibody burst', colour: '#ffd43b', fact: 'Antibodies stick to germs and mark them for destruction.' },
  shield: { label: 'Vaccine shield', colour: '#63e6be', fact: 'Vaccines train your body to recognise a germ before it arrives.' },
  slow: { label: 'Fever slow-down', colour: '#ff8787', fact: 'A fever makes your body a harder place for many germs to grow.' },
};
export const WAVE_STARS = [3, 6, 10];

/** What wave n contains: how many germs and which kinds may appear. */
export function waveSpec(n) {
  const kinds = ['bacteria'];
  if (n >= 2) kinds.push('virus');
  if (n >= 3) kinds.push('splitter');
  if (n >= 4) kinds.push('armored');
  return { count: 5 + n * 3, kinds, interval: Math.max(0.35, 1.5 - n * 0.11), speedUp: 1 + (n - 1) * 0.07 };
}

export function newGermGame(seed = Date.now()) {
  return {
    seed, rngState: seed >>> 0, t: 0, wave: 1, toSpawn: waveSpec(1).count, spawnTimer: 0.8, breakTimer: 0,
    germs: [], powerups: [], nextId: 1, health: START_HEALTH, score: 0, combo: 0, comboTimer: 0, bestCombo: 0,
    shield: 0, slow: 0, powerTimer: 9, over: false, zapped: 0, events: [],
  };
}

function rng(g) {
  const r = makeRng(g.rngState);
  return { r, save: () => { g.rngState = r.state(); } };
}

function spawnGerm(g, kind, R, at) {
  const t = GERM_TYPES[kind];
  const ang = at ? 0 : R.r() * Math.PI * 2;
  const dist = WORLD * 0.62;
  const x = at ? at.x : CELL.x + Math.cos(ang) * dist;
  const y = at ? at.y : CELL.y + Math.sin(ang) * dist;
  const sp = t.speed * waveSpec(g.wave).speedUp * (0.85 + R.r() * 0.3);
  g.germs.push({ id: g.nextId++, kind, x, y, r: t.r, hp: t.hp, speed: sp, wob: R.r() * 6, born: g.t });
}

/** Advance the game by dt seconds. Collects screen events in g.events. */
export function stepGerms(g, dt) {
  if (g.over) return g;
  const R = rng(g);
  g.t += dt;
  g.comboTimer -= dt;
  if (g.comboTimer <= 0) g.combo = 0;
  if (g.shield > 0) g.shield -= dt;
  if (g.slow > 0) g.slow -= dt;

  // Wave flow: spawn, then a short break when the wave is cleared.
  if (g.breakTimer > 0) {
    g.breakTimer -= dt;
    if (g.breakTimer <= 0) {
      g.wave += 1;
      g.toSpawn = waveSpec(g.wave).count;
      g.spawnTimer = 0.6;
      g.events.push({ type: 'wave', wave: g.wave });
    }
  } else if (g.toSpawn > 0) {
    g.spawnTimer -= dt;
    if (g.spawnTimer <= 0) {
      const spec = waveSpec(g.wave);
      spawnGerm(g, spec.kinds[Math.floor(R.r() * spec.kinds.length)], R);
      g.toSpawn -= 1;
      g.spawnTimer = spec.interval * (0.7 + R.r() * 0.6);
    }
  } else if (!g.germs.length) {
    g.breakTimer = 2.2;
    g.score += g.wave * 50;
    g.events.push({ type: 'wave-clear', wave: g.wave, bonus: g.wave * 50 });
  }

  // Power-ups float in now and then.
  g.powerTimer -= dt;
  if (g.powerTimer <= 0) {
    const kinds = Object.keys(POWERUPS);
    const ang = R.r() * Math.PI * 2;
    g.powerups.push({ id: g.nextId++, kind: kinds[Math.floor(R.r() * kinds.length)], x: CELL.x + Math.cos(ang) * 250, y: CELL.y + Math.sin(ang) * 250, life: 5 });
    g.powerTimer = 11 + R.r() * 6;
  }
  for (const p of g.powerups) p.life -= dt;
  g.powerups = g.powerups.filter((p) => p.life > 0);

  // Germs creep towards the cell.
  const slow = g.slow > 0 ? 0.45 : 1;
  for (const m of g.germs) {
    const dx = CELL.x - m.x;
    const dy = CELL.y - m.y;
    const d = Math.hypot(dx, dy);
    const wob = Math.sin(g.t * 3 + m.wob) * 0.35;
    const ux = dx / d;
    const uy = dy / d;
    m.x += (ux - uy * wob) * m.speed * slow * dt;
    m.y += (uy + ux * wob) * m.speed * slow * dt;
    if (d < CELL.r + m.r * 0.6) {
      m.hit = true;
      if (g.shield > 0) g.events.push({ type: 'blocked', x: m.x, y: m.y });
      else {
        g.health -= 1;
        g.combo = 0;
        g.events.push({ type: 'hurt', x: m.x, y: m.y, health: g.health });
      }
    }
  }
  g.germs = g.germs.filter((m) => !m.hit);
  if (g.health <= 0) {
    g.over = true;
    g.events.push({ type: 'over' });
  }
  R.save();
  return g;
}

/** A tap at (x, y): zaps the germ under it, collects a power-up, or misses. */
export function tapGerms(g, x, y) {
  if (g.over) return { kind: 'none' };
  const R = rng(g);
  const pu = g.powerups.find((p) => Math.hypot(p.x - x, p.y - y) < 40);
  if (pu) {
    g.powerups = g.powerups.filter((p) => p !== pu);
    if (pu.kind === 'antibody') {
      for (const m of g.germs) {
        g.score += GERM_TYPES[m.kind].points;
        g.events.push({ type: 'zap', x: m.x, y: m.y, kind: m.kind, points: GERM_TYPES[m.kind].points, kill: true });
      }
      g.zapped += g.germs.length;
      g.germs = [];
    }
    if (pu.kind === 'shield') g.shield = 6;
    if (pu.kind === 'slow') g.slow = 6;
    g.events.push({ type: 'power', kind: pu.kind, x: pu.x, y: pu.y });
    R.save();
    return { kind: 'power', power: pu.kind };
  }
  // Forgiving touch: nearest germ within its radius + 22.
  let best = null;
  let bestD = Infinity;
  for (const m of g.germs) {
    const d = Math.hypot(m.x - x, m.y - y) - (m.r + 22);
    if (d < 0 && d < bestD) { best = m; bestD = d; }
  }
  if (!best) {
    g.combo = 0;
    g.events.push({ type: 'miss', x, y });
    return { kind: 'miss' };
  }
  best.hp -= 1;
  g.combo += 1;
  g.comboTimer = 1.4;
  g.bestCombo = Math.max(g.bestCombo, g.combo);
  const mult = Math.min(5, 1 + Math.floor(g.combo / 4));
  if (best.hp > 0) {
    g.events.push({ type: 'zap', x: best.x, y: best.y, kind: best.kind, points: 0, kill: false });
    R.save();
    return { kind: 'hit', id: best.id };
  }
  const pts = GERM_TYPES[best.kind].points * mult;
  g.score += pts;
  g.zapped += 1;
  g.germs = g.germs.filter((m) => m !== best);
  if (best.kind === 'splitter') {
    for (const s of [-1, 1]) spawnGerm(g, 'mini', R, { x: best.x + s * 24, y: best.y - s * 10 });
  }
  g.events.push({ type: 'zap', x: best.x, y: best.y, kind: best.kind, points: pts, kill: true, mult });
  R.save();
  return { kind: 'kill', id: best.id, points: pts, mult };
}

export function germStars(g) {
  const reached = g.wave - (g.breakTimer > 0 ? 0 : 1); // waves fully cleared
  return WAVE_STARS.filter((w) => reached >= w).length;
}
export const wavesCleared = (g) => g.wave - (g.breakTimer > 0 ? 0 : 1);
