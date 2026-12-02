// Generated sound effects (no audio files, nothing downloaded).
let ctx = null;
let enabled = true;

export function setSound(on) {
  enabled = on;
}

function audio() {
  if (!enabled) return null;
  try {
    ctx ??= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(freq, start, dur, type = 'sine', vol = 0.12) {
  const a = audio();
  if (!a) return;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.value = freq;
  const t = a.currentTime + start;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + dur + 0.05);
}

export const sfx = {
  tap: () => tone(660, 0, 0.08, 'triangle', 0.06),
  good: () => { tone(660, 0, 0.15); tone(880, 0.1, 0.22); },
  nope: () => tone(220, 0, 0.2, 'triangle', 0.08),
  done: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.12, 0.3, 'triangle', 0.1)),
  // Arcade: pops climb in pitch with the combo, so long chains sound exciting.
  pop: (combo = 1) => tone(420 * 2 ** (Math.min(combo, 8) / 6), 0, 0.1, 'triangle', 0.08),
  zap: () => { tone(1200, 0, 0.05, 'square', 0.03); tone(600, 0.03, 0.08, 'triangle', 0.05); },
  swap: () => tone(500, 0, 0.05, 'sine', 0.05),
  whoosh: () => [300, 380, 460, 560].forEach((f, i) => tone(f, i * 0.04, 0.1, 'sawtooth', 0.02)),
  coin: () => { tone(988, 0, 0.08, 'square', 0.04); tone(1319, 0.07, 0.18, 'square', 0.04); },
  star: (n = 1) => tone(660 * 2 ** (n / 4), 0, 0.25, 'triangle', 0.1),
  hurt: () => { tone(160, 0, 0.18, 'sawtooth', 0.06); tone(120, 0.08, 0.2, 'sawtooth', 0.05); },
  lose: () => [392, 330, 262].forEach((f, i) => tone(f, i * 0.15, 0.3, 'triangle', 0.08)),
  tick: () => tone(1500, 0, 0.03, 'square', 0.02),
};
