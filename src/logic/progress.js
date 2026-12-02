// Save data: plain JSON, versioned, validated on load. Pure functions only.
import { EXPERIMENTS, SCIENCES } from '../data/content.js';
import { LOGIC } from './experiments.js';

export const SAVE_VERSION = 1;

export function emptySave() {
  // The child's name for certificates is deliberately NOT part of the save:
  // it stays on the device and is never sent to Playvora (see main.js).
  return { version: SAVE_VERSION, completed: {}, inProgress: null, sound: true };
}

/** Accepts anything (corrupt storage, an older version) and returns a valid save. */
export function migrate(raw) {
  const s = emptySave();
  if (!raw || typeof raw !== 'object') return s;
  if (raw.completed && typeof raw.completed === 'object') {
    for (const e of EXPERIMENTS) {
      const c = raw.completed[e.id];
      if (c && Number.isInteger(c.stars) && c.stars >= 0 && c.stars <= 3) s.completed[e.id] = { stars: c.stars };
    }
  }
  const ip = raw.inProgress;
  if (ip && LOGIC[ip.id] && ip.state && typeof ip.state === 'object') {
    // Only keep the saved state if the logic accepts it.
    try {
      LOGIC[ip.id].step(ip.state);
      LOGIC[ip.id].options(ip.state);
      s.inProgress = { id: ip.id, state: ip.state, phase: ip.phase === 'quiz' ? 'quiz' : 'lab' };
    } catch {
      s.inProgress = null;
    }
  }
  if (typeof raw.sound === 'boolean') s.sound = raw.sound;
  return s;
}

export function scoreQuiz(quiz, answers) {
  return quiz.reduce((n, q, i) => n + (answers[i] === q.answer ? 1 : 0), 0);
}

/** Records a finished experiment, keeping the best star count. */
export function complete(save, id, stars) {
  const prev = save.completed[id]?.stars ?? -1;
  return {
    ...save,
    completed: { ...save.completed, [id]: { stars: Math.max(prev, stars) } },
    inProgress: save.inProgress?.id === id ? null : save.inProgress,
  };
}

export function scienceDone(save, scienceId) {
  return EXPERIMENTS.filter((e) => e.science === scienceId).every((e) => e.id in save.completed);
}

export function allDone(save) {
  return SCIENCES.every((sc) => scienceDone(save, sc.id));
}

export function totalStars(save) {
  return Object.values(save.completed).reduce((n, c) => n + c.stars, 0);
}

/** Certificates earned: one per science, plus a Master Scientist one for all six. */
export function certificates(save) {
  const list = SCIENCES.filter((sc) => scienceDone(save, sc.id)).map((sc) => ({ id: sc.id, title: `${sc.label} Explorer` }));
  if (allDone(save)) list.push({ id: 'master', title: 'Master Scientist' });
  return list;
}
