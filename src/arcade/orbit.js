// Orbit Slingshot: fling a probe past planets whose gravity bends its path,
// collect stardust, and reach the space station. Pure, deterministic physics.
import { ORBIT_LEVELS } from './orbit-levels.js';

export { ORBIT_LEVELS };
export const WORLD = 800;
export const VMAX = 560; // px/s at full power
export const DT = 1 / 120;
export const MAX_TIME = 9;
const G = 1;

/** Initial velocity for an aim (angle in radians, power 0..1). */
export const launchVelocity = (angle, power) => ({ x: Math.cos(angle) * VMAX * power, y: Math.sin(angle) * VMAX * power });

/** A fresh flight for a level. */
export function newFlight(level, angle, power) {
  const v = launchVelocity(angle, power);
  return { x: level.launch.x, y: level.launch.y, vx: v.x, vy: v.y, t: 0, dust: [], status: 'flying', usedWorm: -1, wormCool: 0, path: [] };
}

/** Advance a flight by one fixed step. Returns the same object, updated. */
export function stepFlight(level, f) {
  if (f.status !== 'flying') return f;
  let ax = 0;
  let ay = 0;
  for (const p of level.planets) {
    const dx = p.x - f.x;
    const dy = p.y - f.y;
    const d2 = Math.max(dx * dx + dy * dy, (p.r * 0.9) ** 2);
    const d = Math.sqrt(d2);
    const a = (G * p.m) / d2;
    ax += (a * dx) / d;
    ay += (a * dy) / d;
  }
  f.vx += ax * DT;
  f.vy += ay * DT;
  f.x += f.vx * DT;
  f.y += f.vy * DT;
  f.t += DT;
  if (f.wormCool > 0) f.wormCool -= DT;
  const hit = (o, r) => (f.x - o.x) ** 2 + (f.y - o.y) ** 2 < r * r;
  for (const p of level.planets) if (hit(p, p.r)) { f.status = 'crash'; f.hitPlanet = p; return f; }
  for (const a of level.asteroids || []) if (hit(a, a.r + 6)) { f.status = 'crash'; return f; }
  (level.dust || []).forEach((d, i) => { if (!f.dust.includes(i) && hit(d, 24)) f.dust.push(i); });
  if (f.wormCool <= 0) {
    (level.worms || []).forEach((w, i) => {
      if (f.wormCool > 0) return;
      if (hit(w.a, 26)) { f.x = w.b.x; f.y = w.b.y; f.wormCool = 0.4; f.usedWorm = i; f.warped = (f.warped || 0) + 1; }
      else if (hit(w.b, 26)) { f.x = w.a.x; f.y = w.a.y; f.wormCool = 0.4; f.usedWorm = i; f.warped = (f.warped || 0) + 1; }
    });
  }
  if (hit(level.target, level.target.r + 8)) { f.status = 'win'; return f; }
  if (f.x < -80 || f.y < -80 || f.x > WORLD + 80 || f.y > WORLD + 80) { f.status = 'lost'; return f; }
  if (f.t >= MAX_TIME) f.status = 'lost';
  return f;
}

/** Fly a whole shot. With keepPath, records points for drawing or placing dust. */
export function simulate(level, angle, power, { keepPath = false, maxTime = MAX_TIME } = {}) {
  const f = newFlight(level, angle, power);
  let n = 0;
  while (f.status === 'flying' && f.t < maxTime) {
    stepFlight(level, f);
    if (keepPath && n++ % 3 === 0) f.path.push({ x: f.x, y: f.y });
  }
  if (f.status === 'flying') f.status = 'timeout';
  return f;
}

/** Points of the first `seconds` of a shot, for the aiming guide. */
export function previewPath(level, angle, power, seconds) {
  const lv = { ...level, target: { x: -1e6, y: -1e6, r: 0 }, dust: [] }; // the guide never 'arrives'
  const f = newFlight(lv, angle, power);
  const pts = [];
  let n = 0;
  while (f.status === 'flying' && f.t < seconds) {
    stepFlight(lv, f);
    if (n++ % 4 === 0) pts.push({ x: f.x, y: f.y });
  }
  return pts;
}

export function orbitStars(f) {
  if (f.status !== 'win') return 0;
  return f.dust.length >= 3 ? 3 : f.dust.length === 2 ? 2 : 1;
}

/** Turns a drag (from the probe, in world units) into an aim: pull back to shoot forward. */
export function aimFromDrag(dx, dy) {
  const len = Math.hypot(dx, dy);
  return { angle: Math.atan2(-dy, -dx), power: Math.min(1, len / 170) };
}
