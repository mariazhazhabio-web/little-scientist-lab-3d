// The arcade shell: a full-screen canvas over the lab, a HUD, level maps,
// pause and results. Each game screen draws into an 800×800 world that is
// scaled to fit any screen.
import { createFx } from './fx.js';
import { GAMES, levelUnlockedArcade, gameStars, maxGameStars } from './meta.js';
import { WAVE_STARS } from './germs.js';
import { h } from '../ui/dom.js';
import { sfx } from '../ui/sound.js';
import { matchScreen } from './games/match-screen.js';
import { orbitScreen } from './games/orbit-screen.js';
import { germScreen } from './games/germ-screen.js';
import { circuitScreen } from './games/circuit-screen.js';
import { MATCH_LEVELS, ELEMENTS } from './match.js';
import { ORBIT_LEVELS } from './orbit.js';
import { CIRCUIT_LEVELS } from './circuit.js';

export const WORLD = 800;
const SCREENS = { match: matchScreen, orbit: orbitScreen, germs: germScreen, circuit: circuitScreen };
const ART = { match: '⚛️', orbit: '🛰️', germs: '🦠', circuit: '⚡' };
const INTRO = {
  match: 'Swap two neighbouring elements to line up three or more. Collect the elements shown at the top before your moves run out. Lines of 4 make a Spark, L-shapes make a Blast, and 5 in a row makes a Nucleus!',
  orbit: 'Drag back from the probe and let go to launch. Planets pull the probe with gravity. Reach the space station, and fly through all three stardust for 3 stars.',
  germs: 'Germs are heading for the cell! Tap them before they reach it. Quick taps build a combo. Grab the floating capsules for power-ups.',
  circuit: 'Tap a tile to turn its wire. Connect the battery to every bulb before the clock runs out.',
};
const levelName = (game, n) => (game === 'orbit' ? ORBIT_LEVELS[n - 1].name : game === 'match' ? `Level ${n}` : `Circuit ${n}`);

/**
 * hooks: getArcade() → save.arcade; onRound(game, result) → { coins, newBest,
 * quests: [text], stickers: [text] }; onClose(); onBusy(bool) to pause the 3D lab.
 */
export function createArcade(hooks) {
  let root = null;
  let canvas = null;
  let g2 = null;
  let game = null;
  let fx = null;
  let raf = 0;
  let last = 0;
  let paused = false;
  let view = { scale: 1, ox: 0, oy: 0, cw: 0, ch: 0, dpr: 1 };
  let current = { id: null, level: 1, mode: 'map' };
  let hudEl = null;
  let layer = null;
  let lastHud = '';

  function resize() {
    if (!canvas) return;
    const cw = canvas.clientWidth;
    const ch = canvas.clientHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(cw * dpr);
    canvas.height = Math.round(ch * dpr);
    // Keep the playfield clear of the top bar.
    const top = (root?.querySelector('.arcade-top')?.offsetHeight || 56) + 4;
    const scale = Math.min(cw / WORLD, (ch - top - 6) / WORLD);
    view = { scale, ox: (cw - WORLD * scale) / 2, oy: top + (ch - top - WORLD * scale) / 2, cw, ch, dpr };
  }

  const toWorld = (ev) => {
    const r = canvas.getBoundingClientRect();
    return { x: (ev.clientX - r.left - view.ox) / view.scale, y: (ev.clientY - r.top - view.oy) / view.scale };
  };

  function frame(t) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (t - (last || t)) / 1000);
    last = t;
    if (!g2) return;
    if (game && !paused && current.mode === 'play') {
      game.update(dt * (game.speed || 1));
      fx.update(dt);
    } else if (fx) fx.update(dt * 0.5);
    const { dpr, scale, ox, oy, cw, ch } = view;
    g2.setTransform(dpr, 0, 0, dpr, 0, 0);
    g2.clearRect(0, 0, cw, ch);
    (game || SCREENS[current.id]).background?.(g2, cw, ch, t / 1000);
    if (game) {
      const o = fx.offset();
      g2.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * (ox + o.x), dpr * (oy + o.y));
      game.draw(g2);
      fx.draw(g2);
      g2.setTransform(dpr, 0, 0, dpr, 0, 0);
      fx.drawFlash(g2, cw, ch);
      const hud = JSON.stringify(game.hud());
      if (hud !== lastHud) {
        lastHud = hud;
        renderHud(game.hud());
      }
    }
  }

  function renderHud(chips) {
    hudEl.replaceChildren(...chips.map((c) => h(`span.ahud${c.cls ? `.${c.cls}` : ''}`, {}, c.label ? h('small', {}, c.label) : null, h('b', {}, String(c.value)))));
    const tb = root?.querySelector('.arcade-top')?.offsetHeight;
    if (tb && tb !== lastTop) { lastTop = tb; resize(); }
  }
  let lastTop = 0;

  function build() {
    root = h('div', { id: 'arcade', role: 'application', 'aria-label': 'Arcade' });
    canvas = h('canvas.arcade-canvas', { 'aria-label': 'Game board' });
    hudEl = h('div.ahud-row');
    layer = h('div.arcade-layer');
    const top = h('div.arcade-top', {},
      h('button.ghost', { 'data-test': 'arcade-back', 'aria-label': 'Back', onclick: () => (current.mode === 'play' ? pause() : current.mode === 'map' ? close() : showMap(current.id)) }, '‹'),
      hudEl,
      h('button.ghost', { 'data-test': 'arcade-pause', 'aria-label': 'Pause', onclick: () => (current.mode === 'play' ? pause() : null) }, 'II'));
    root.append(canvas, top, layer);
    document.body.append(root);
    g2 = canvas.getContext('2d');
    window.addEventListener('resize', resize);
    canvas.addEventListener('pointerdown', (ev) => { if (game && !paused && current.mode === 'play') { canvas.setPointerCapture(ev.pointerId); const p = toWorld(ev); game.down?.(p.x, p.y); } });
    canvas.addEventListener('pointermove', (ev) => { if (game && !paused && current.mode === 'play') { const p = toWorld(ev); game.move?.(p.x, p.y); } });
    canvas.addEventListener('pointerup', (ev) => { if (game && !paused && current.mode === 'play') { const p = toWorld(ev); game.up?.(p.x, p.y); } });
    document.addEventListener('visibilitychange', onVisibility);
    resize();
    last = 0;
    raf = requestAnimationFrame(frame);
  }
  function onVisibility() { if (document.hidden && current.mode === 'play' && !paused) pause(); }

  function setLayer(content) {
    layer.replaceChildren(...(content ? [content] : []));
    layer.hidden = !content;
  }

  function open(id) {
    hooks.onBusy?.(true);
    if (!root) build();
    root.dataset.game = id;
    showMap(id);
  }

  function close() {
    cancelAnimationFrame(raf);
    window.removeEventListener('resize', resize);
    document.removeEventListener('visibilitychange', onVisibility);
    root?.remove();
    root = null;
    game = null;
    current = { id: null, level: 1, mode: 'map' };
    hooks.onBusy?.(false);
    hooks.onClose?.();
  }

  // ------------------------------------------------------------ level map
  function showMap(id) {
    game = null;
    paused = false;
    current = { id, level: 1, mode: 'map' };
    const a = hooks.getArcade();
    renderHud([{ label: GAMES[id].title, value: `★ ${gameStars(a, id)} / ${maxGameStars(id)}` }, { label: 'Coins', value: `● ${a.coins}`, cls: 'coins' }]);
    lastHud = '';
    if (id === 'germs') {
      const gm = a.games.germs;
      setLayer(h('div.amap', {},
        h('div.amap-art', { 'aria-hidden': 'true' }, ART[id]),
        h('h2', {}, GAMES[id].title),
        h('p', {}, INTRO[id]),
        h('div.amap-stats', {}, h('span', {}, h('small', {}, 'Best score'), h('b', {}, gm.best)), h('span', {}, h('small', {}, 'Best wave'), h('b', {}, gm.bestWave))),
        h('p.small', {}, `Stars: clear wave ${WAVE_STARS.join(', ')}.`),
        h('button.primary.big', { 'data-test': 'arcade-play', onclick: () => start(id, 1) }, 'Play!')));
      return;
    }
    const levels = id === 'match' ? MATCH_LEVELS : id === 'orbit' ? ORBIT_LEVELS : CIRCUIT_LEVELS;
    setLayer(h('div.amap', {},
      h('div.amap-art', { 'aria-hidden': 'true' }, ART[id]),
      h('h2', {}, GAMES[id].title),
      h('p', {}, INTRO[id]),
      h('div.amap-grid', {}, levels.map((L) => {
        const n = L.n;
        const st = a.games[id].levels[n];
        const open = levelUnlockedArcade(a, id, n);
        return h(`button.alevel${open ? '' : '.locked'}${st ? '.done' : ''}`, { 'data-alevel': n, disabled: !open, onclick: () => start(id, n), 'aria-label': `Level ${n}${st ? `, ${st} stars` : open ? '' : ', locked'}` },
          h('b', {}, open ? n : '🔒'),
          h('span.astars', { 'aria-hidden': 'true' }, [1, 2, 3].map((k) => h(`i${st >= k ? '.on' : ''}`, {}, '★'))));
      }))));
  }

  // ------------------------------------------------------------ play
  function start(id, n) {
    sfx.tap();
    fx = createFx();
    paused = false;
    current = { id, level: n, mode: 'play' };
    setLayer(null);
    lastHud = '';
    const env = {
      level: n,
      seed: Date.now() + n,
      fx,
      sfx,
      end: (result) => setTimeout(() => finish({ ...result, game: id, level: n }), 900),
      banner: (text) => showBanner(text),
    };
    game = SCREENS[id].create(env);
    window.__arcade.current = { id, level: n };
    showBanner(id === 'orbit' ? ORBIT_LEVELS[n - 1].name : id === 'germs' ? 'Wave 1' : id === 'match' ? goalText(n) : `Circuit ${n}: light ${CIRCUIT_LEVELS[n - 1].bulbs} bulb${CIRCUIT_LEVELS[n - 1].bulbs > 1 ? 's' : ''}!`);
  }
  const goalText = (n) => `Collect ${Object.entries(MATCH_LEVELS[n - 1].goals).map(([t, k]) => `${k} ${ELEMENTS[t].sym}`).join(' + ')}`;

  function showBanner(text) {
    const b = h('div.abanner', { role: 'status' }, text);
    root.append(b);
    setTimeout(() => b.classList.add('show'), 20);
    setTimeout(() => { b.classList.remove('show'); setTimeout(() => b.remove(), 400); }, 1600);
  }

  function pause() {
    paused = true;
    setLayer(h('div.apanel', {},
      h('h2', {}, 'Paused'),
      h('div.acol', {},
        h('button.primary.big', { 'data-test': 'arcade-resume', onclick: () => { paused = false; setLayer(null); last = 0; } }, 'Keep playing'),
        h('button.ghost', { onclick: () => start(current.id, current.level) }, 'Restart'),
        h('button.ghost', { onclick: () => showMap(current.id) }, 'Level map'),
        h('button.ghost', { onclick: close }, 'Back to the lab'))));
  }

  function finish(result) {
    if (current.mode !== 'play') return;
    current.mode = 'results';
    const out = hooks.onRound(result.game, result);
    const win = result.stars > 0;
    win ? sfx.done() : sfx.lose();
    const a = hooks.getArcade();
    const levels = result.game === 'match' ? MATCH_LEVELS : result.game === 'orbit' ? ORBIT_LEVELS : result.game === 'circuit' ? CIRCUIT_LEVELS : null;
    const hasNext = levels && result.level < levels.length && levelUnlockedArcade(a, result.game, result.level + 1);
    const title = result.game === 'germs'
      ? (result.stars ? `${result.wave} waves cleared!` : 'The germs got through!')
      : win ? (result.stars === 3 ? 'Perfect!' : 'Level clear!') : (result.reason || 'So close!');
    const starsEl = h('div.astars-big', { 'aria-label': `${result.stars} of 3 stars` }, [1, 2, 3].map((k) => h('i', {}, '★')));
    setLayer(h('div.apanel.results', {},
      h('p.sub', {}, result.game === 'germs' ? GAMES.germs.title : `${GAMES[result.game].title} · ${levelName(result.game, result.level)}`),
      h('h2', {}, title),
      starsEl,
      h('div.amap-stats', {},
        result.score !== undefined ? h('span', {}, h('small', {}, out.newBest ? 'New best!' : 'Score'), h('b', {}, result.score)) : null,
        h('span.coins', {}, h('small', {}, 'Coins'), h('b', {}, `+${out.coins}`))),
      result.fact ? h('p.afact', {}, result.fact) : null,
      ...out.quests.map((q) => h('p.anote', {}, `Quest complete: ${q}`)),
      ...out.stickers.map((q) => h('p.anote', {}, `New sticker: ${q}`)),
      h('div.acol', {},
        hasNext ? h('button.primary.big', { 'data-test': 'arcade-next', onclick: () => start(result.game, result.level + 1) }, 'Next level') : null,
        h(`button.${hasNext ? 'ghost' : 'primary.big'}`, { 'data-test': 'arcade-retry', onclick: () => start(result.game, result.level) }, result.game === 'germs' ? 'Play again' : 'Try again'),
        h('button.ghost', { 'data-test': 'arcade-map', onclick: () => showMap(result.game) }, result.game === 'germs' ? 'Game menu' : 'Level map'))));
    // Stars pop in one by one.
    starsEl.querySelectorAll('i').forEach((el, k) => {
      if (k < result.stars) setTimeout(() => { el.classList.add('on'); sfx.star(k + 1); }, 350 + k * 320);
    });
    if (out.coins) setTimeout(() => sfx.coin(), 350 + result.stars * 320);
  }

  // Test hooks: the same input path a finger uses, in world units.
  window.__arcade = {
    current: null,
    mode: () => current.mode,
    state: () => game?.debug?.(),
    down: (x, y) => game?.down?.(x, y),
    move: (x, y) => game?.move?.(x, y),
    up: (x, y) => game?.up?.(x, y),
    worldToScreen: (x, y) => { const r = canvas.getBoundingClientRect(); return { x: r.left + view.ox + x * view.scale, y: r.top + view.oy + y * view.scale }; },
    fast: (k) => { if (game) game.speed = k; },
  };

  return { open, close, get isOpen() { return !!root; } };
}
