// Playvora adapter. The game only ever talks to this object.
//
// When the game runs inside Playvora, the host page provides `window.Playvora`
// (player, cloud save, achievements). When it is absent — a store build, a
// plain browser tab, a test — every call falls back to the device.
//
// Kids' title rules (Game 02): no analytics, no ads, no accounts required.
// `track()` is therefore a no-op, and `getPlayer()` never asks for sign-in.

export const GAME_ID = 'little-scientist-lab-3d';
const LOCAL_KEY = `playvora.${GAME_ID}.save`;
const ACH_KEY = `playvora.${GAME_ID}.achievements`;

function safeStorage() {
  try {
    const k = '__lsl_probe__';
    window.localStorage.setItem(k, '1');
    window.localStorage.removeItem(k);
    return window.localStorage;
  } catch {
    // Private mode or storage blocked: keep data in memory for this session.
    const mem = new Map();
    return { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
  }
}

export function createPlayvora(host = typeof window !== 'undefined' ? window.Playvora : undefined) {
  const store = safeStorage();
  const hosted = !!(host && typeof host === 'object');

  return {
    hosted,
    async getPlayer() {
      if (hosted && typeof host.getPlayer === 'function') {
        try {
          const p = await host.getPlayer();
          if (p) return { id: String(p.id), displayName: p.displayName ?? '', guest: !!p.guest };
        } catch { /* fall through to guest */ }
      }
      return { id: 'guest', displayName: '', guest: true };
    },
    async load() {
      if (hosted && typeof host.load === 'function') {
        try {
          const data = await host.load(GAME_ID);
          if (data) return data;
        } catch { /* fall back to device */ }
      }
      try {
        return JSON.parse(store.getItem(LOCAL_KEY) || 'null');
      } catch {
        return null;
      }
    },
    async save(data) {
      // Always keep a device copy so the game resumes offline.
      store.setItem(LOCAL_KEY, JSON.stringify(data));
      if (hosted && typeof host.save === 'function') {
        try { await host.save(GAME_ID, data); } catch { /* device copy is enough */ }
      }
    },
    async clear() {
      store.removeItem(LOCAL_KEY);
      store.removeItem(ACH_KEY);
      if (hosted && typeof host.save === 'function') {
        try { await host.save(GAME_ID, null); } catch { /* ignore */ }
      }
    },
    async unlockAchievement(id) {
      const got = new Set(JSON.parse(store.getItem(ACH_KEY) || '[]'));
      if (got.has(id)) return false;
      got.add(id);
      store.setItem(ACH_KEY, JSON.stringify([...got]));
      if (hosted && typeof host.unlockAchievement === 'function') {
        try { await host.unlockAchievement(GAME_ID, id); } catch { /* ignore */ }
      }
      return true;
    },
    achievements() {
      try { return JSON.parse(store.getItem(ACH_KEY) || '[]'); } catch { return []; }
    },
    // Kids' title: analytics are switched off entirely.
    track() {},
  };
}
