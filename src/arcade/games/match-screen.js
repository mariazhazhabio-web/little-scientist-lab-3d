// Element Match on screen: glossy element tiles, swaps, pops, falls and combos.
import { newMatchGame, playMove, findMove, SIZE, ELEMENTS, MATCH_LEVELS, matchStars, adjacent } from '../match.js';
import { rr } from '../fx.js';

const CELL = 100;
const OX = 50;
const OY = 90;
const cellXY = (r, c) => ({ x: OX + c * CELL + CELL / 2, y: OY + r * CELL + CELL / 2 });

function background(g, w, h, t) {
  const grd = g.createLinearGradient(0, 0, 0, h);
  grd.addColorStop(0, '#2b2d6e');
  grd.addColorStop(1, '#5f3dc4');
  g.fillStyle = grd;
  g.fillRect(0, 0, w, h);
  // Floating atoms in the background.
  g.globalAlpha = 0.12;
  g.strokeStyle = '#fff';
  g.lineWidth = 2;
  for (let i = 0; i < 7; i++) {
    const x = ((i * 173 + t * 12) % (w + 200)) - 100;
    const y = (i * 131) % h;
    g.beginPath();
    g.ellipse(x, y, 60, 22, t * 0.3 + i, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.ellipse(x, y, 60, 22, t * 0.3 + i + Math.PI / 3, 0, Math.PI * 2);
    g.stroke();
  }
  g.globalAlpha = 1;
}

function drawTile(g, tile, x, y, scale, t, glow) {
  if (scale <= 0.01) return;
  const R = 40 * scale;
  g.save();
  g.translate(x, y);
  if (tile.s === 'nucleus') {
    const grd = g.createRadialGradient(-10, -10, 4, 0, 0, R);
    grd.addColorStop(0, '#fff');
    grd.addColorStop(0.4, `hsl(${(t * 120) % 360},90%,65%)`);
    grd.addColorStop(1, `hsl(${(t * 120 + 120) % 360},80%,45%)`);
    g.fillStyle = grd;
    g.beginPath();
    g.arc(0, 0, R, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,.85)';
    g.lineWidth = 3;
    for (let k = 0; k < 3; k++) {
      g.beginPath();
      g.ellipse(0, 0, R * 0.9, R * 0.35, t * 2 + (k * Math.PI) / 3, 0, Math.PI * 2);
      g.stroke();
    }
    g.restore();
    return;
  }
  const e = ELEMENTS[tile.t];
  const grd = g.createRadialGradient(-R * 0.35, -R * 0.4, R * 0.1, 0, 0, R);
  grd.addColorStop(0, '#ffffff');
  grd.addColorStop(0.25, e.colour);
  grd.addColorStop(1, shade(e.colour, -0.35));
  if (glow) {
    g.shadowColor = '#fff';
    g.shadowBlur = 24;
  }
  g.fillStyle = grd;
  g.beginPath();
  g.arc(0, 0, R, 0, Math.PI * 2);
  g.fill();
  g.shadowBlur = 0;
  if (tile.s === 'row' || tile.s === 'col') {
    g.save();
    if (tile.s === 'col') g.rotate(Math.PI / 2);
    g.fillStyle = 'rgba(255,255,255,.75)';
    for (const dy of [-R * 0.45, R * 0.45]) g.fillRect(-R * 0.95, dy - 3, R * 1.9, 6);
    g.restore();
  }
  if (tile.s === 'blast') {
    g.strokeStyle = '#fff';
    g.lineWidth = 4;
    g.setLineDash([6, 5]);
    g.lineDashOffset = -t * 30;
    g.beginPath();
    g.arc(0, 0, R * 0.82, 0, Math.PI * 2);
    g.stroke();
    g.setLineDash([]);
  }
  g.fillStyle = '#fff';
  g.font = `900 ${R * (e.sym.length > 1 ? 0.75 : 0.95)}px Nunito, 'Trebuchet MS', system-ui, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineWidth = 4;
  g.strokeStyle = 'rgba(0,0,0,.3)';
  g.strokeText(e.sym, 0, 2);
  g.fillText(e.sym, 0, 2);
  g.restore();
}

function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.max(0, Math.min(255, Math.round(v * (1 + k))));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

function create(env) {
  const { fx, sfx } = env;
  let game = newMatchGame(env.level, env.seed);
  let shown = game.grid; // the grid the tiles are heading to
  const disp = new Map(); // tile id → { x, y, s, a }
  const queue = []; // timed animation steps
  let clock = 0;
  let busy = false;
  let sel = null;
  let downAt = null;
  let idle = 0;
  let hint = null;
  let ended = false;
  let comboShown = 0;

  const place = (grid, fromTop = false) => {
    const counts = Array(SIZE).fill(0);
    for (let r = SIZE - 1; r >= 0; r--) for (let c = 0; c < SIZE; c++) {
      const t = grid[r][c];
      if (!disp.has(t.id)) {
        counts[c]++;
        const p = cellXY(r, c);
        disp.set(t.id, { x: p.x, y: fromTop ? OY - counts[c] * CELL : p.y, s: fromTop ? 1 : 0.2, a: 1 });
      }
    }
  };
  place(shown);

  const later = (dt, fn) => queue.push({ at: clock + dt, fn });
  const cellAt = (x, y) => {
    const c = Math.floor((x - OX) / CELL);
    const r = Math.floor((y - OY) / CELL);
    return r >= 0 && c >= 0 && r < SIZE && c < SIZE ? { r, c } : null;
  };

  function tryMove(a, b) {
    sel = null;
    hint = null;
    idle = 0;
    const res = playMove(game, a, b);
    const A = shown[a.r][a.c];
    const B = shown[b.r][b.c];
    const pa = cellXY(a.r, a.c);
    const pb = cellXY(b.r, b.c);
    busy = true;
    sfx.swap();
    // Slide the two tiles across.
    const dA = disp.get(A.id);
    const dB = disp.get(B.id);
    dA.tx = pb.x; dA.ty = pb.y;
    dB.tx = pa.x; dB.ty = pa.y;
    if (!res.ok) {
      later(0.18, () => { dA.tx = pa.x; dA.ty = pa.y; dB.tx = pb.x; dB.ty = pb.y; fx.shake(4, 0.12); });
      later(0.36, () => { delete dA.tx; delete dB.tx; busy = false; });
      return;
    }
    let at = 0.2;
    comboShown = 0;
    res.steps.forEach((st) => {
      later(at, () => {
        for (const c of st.cleared) {
          const d = disp.get(c.id);
          if (d) d.dying = true;
          const p = cellXY(c.r, c.c);
          fx.burst(p.x, p.y, c.t >= 0 ? ELEMENTS[c.t].colour : '#fff', 9, 260, 7);
        }
        if (st.cleared.length) {
          const p = cellXY(st.cleared[0].r, st.cleared[0].c);
          fx.text(p.x, p.y - 20, `+${st.gained}`, '#ffe066', 30);
        }
        for (const s of st.created) {
          const p = cellXY(s.r, s.c);
          fx.sparkle(p.x, p.y, '#fff', 12);
          fx.text(p.x, p.y + 30, s.s === 'nucleus' ? 'NUCLEUS!' : s.s === 'blast' ? 'BLAST!' : 'SPARK!', '#fff', 28);
        }
        if (st.created.length || st.cleared.length > 9) fx.shake(8, 0.2);
        if (st.combo >= 2 && st.combo > comboShown) {
          comboShown = st.combo;
          fx.text(400, 420, `Combo ×${st.combo}!`, st.combo >= 4 ? '#ff6b6b' : '#ffd43b', 48 + st.combo * 4);
          if (st.combo >= 3) fx.flash('#ffffff', 0.12);
        }
        sfx.pop(st.combo);
      });
      at += 0.16;
      later(at, () => {
        for (const c of st.cleared) disp.delete(c.id);
        shown = st.grid;
        place(shown, true);
        for (const s of st.created) {
          const d = disp.get(s.id);
          const p = cellXY(s.r, s.c);
          if (d) { d.x = p.x; d.y = p.y; d.s = 0.2; }
        }
      });
      at += 0.28;
    });
    later(at, () => {
      for (const d of disp.values()) { delete d.tx; delete d.ty; }
      game = res.game;
      shown = game.grid;
      disp.forEach((d, id) => { if (!shown.flat().some((t) => t.id === id)) disp.delete(id); });
      place(shown, true);
      if (res.shuffled) env.banner('No moves left: shuffle!');
      if (res.bonus) fx.text(400, 360, `Moves bonus +${res.bonus}`, '#63e6be', 38);
      busy = false;
      if (game.over && !ended) {
        ended = true;
        const stars = matchStars(game);
        if (stars) { fx.flash('#ffe066', 0.25); for (let k = 0; k < 6; k++) fx.burst(150 + k * 100, 450, ['#ffd43b', '#ff6b6b', '#4dabf7', '#51cf66'][k % 4], 20, 360, 8); }
        const goal = Object.keys(MATCH_LEVELS[game.level - 1].goals)[0];
        env.end({ stars, score: game.score, win: game.won, reason: game.won ? null : 'Out of moves!', fact: ELEMENTS[goal].fact, combo: game.bestCombo });
      }
    });
  }

  return {
    update(dt) {
      clock += dt;
      idle += dt;
      while (queue.length && queue[0].at <= clock) queue.shift().fn();
      queue.sort((a, b) => a.at - b.at);
      for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) {
        const t = shown[r][c];
        const d = disp.get(t.id);
        if (!d) continue;
        const p = cellXY(r, c);
        const tx = d.tx ?? p.x;
        const ty = d.ty ?? p.y;
        // Slide sideways smoothly; fall at a steady, quick speed.
        d.x += (tx - d.x) * Math.min(1, dt * 18);
        const dy = ty - d.y;
        d.y += Math.sign(dy) * Math.min(Math.abs(dy), 1300 * dt);
        if (!d.dying) d.s += (1 - d.s) * Math.min(1, dt * 10);
      }
      for (const d of disp.values()) if (d.dying) d.s = Math.max(0, d.s - dt * 7);
      if (!busy && !game.over && idle > 6 && !hint) hint = findMove(game.grid);
    },
    draw(g) {
      const t = clock;
      // Goals panel.
      const L = MATCH_LEVELS[game.level - 1];
      const goals = Object.entries(L.goals);
      const gw = goals.length * 150;
      rr(g, 400 - gw / 2, 8, gw, 70, 20);
      g.fillStyle = 'rgba(255,255,255,.14)';
      g.fill();
      goals.forEach(([ti, n], i) => {
        const x = 400 - gw / 2 + 50 + i * 150;
        drawTile(g, { t: +ti, s: null }, x, 43, 0.62, t, false);
        const have = Math.min(n, game.collected[ti] || 0);
        g.fillStyle = have >= n ? '#69db7c' : '#fff';
        g.font = '900 30px Nunito, system-ui, sans-serif';
        g.textAlign = 'left';
        g.textBaseline = 'middle';
        g.fillText(have >= n ? '✓' : `${n - have}`, x + 34, 45);
      });
      // Board.
      rr(g, OX - 10, OY - 10, SIZE * CELL + 20, SIZE * CELL + 20, 26);
      g.fillStyle = 'rgba(10,12,40,.45)';
      g.fill();
      for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) {
        if ((r + c) % 2) continue;
        g.fillStyle = 'rgba(255,255,255,.05)';
        g.fillRect(OX + c * CELL, OY + r * CELL, CELL, CELL);
      }
      g.save();
      rr(g, OX - 10, OY - 10, SIZE * CELL + 20, SIZE * CELL + 20, 26);
      g.clip();
      const hintIds = hint ? hint.map((p) => game.grid[p.r][p.c].id) : [];
      for (const [id, d] of disp) {
        let tile = null;
        for (const row of shown) for (const x of row) if (x.id === id) tile = x;
        if (!tile) {
          // A clearing tile no longer in the grid: draw from memory if dying.
          continue;
        }
        const pulse = hintIds.includes(id) ? 1 + Math.sin(t * 8) * 0.08 : 1;
        const isSel = sel && shown[sel.r][sel.c].id === id;
        drawTile(g, tile, d.x, d.y, d.s * pulse * (isSel ? 1.12 : 1), t, isSel);
      }
      g.restore();
    },
    down(x, y) {
      if (busy || game.over) return;
      const c = cellAt(x, y);
      if (!c) return;
      downAt = { x, y, cell: c };
      if (sel && adjacent(sel, c)) {
        const a = sel;
        downAt = null;
        tryMove(a, c);
        return;
      }
      sel = c;
      sfx.tap();
    },
    move(x, y) {
      if (!downAt || busy) return;
      const dx = x - downAt.x;
      const dy = y - downAt.y;
      if (Math.hypot(dx, dy) < 35) return;
      const a = downAt.cell;
      const b = Math.abs(dx) > Math.abs(dy) ? { r: a.r, c: a.c + Math.sign(dx) } : { r: a.r + Math.sign(dy), c: a.c };
      downAt = null;
      if (b.r >= 0 && b.c >= 0 && b.r < SIZE && b.c < SIZE) tryMove(a, b);
    },
    up() { downAt = null; },
    hud: () => [
      { label: 'Level', value: game.level },
      { label: 'Moves', value: game.moves, cls: game.moves <= 3 ? 'warn' : '' },
      { label: 'Score', value: game.score },
    ],
    debug: () => ({ busy, over: game.over, won: game.won, moves: game.moves, score: game.score, grid: game.grid.map((row) => row.map((t) => ({ t: t.t, s: t.s }))), level: game.level, collected: game.collected }),
    cellCentre: cellXY,
  };
}

export const matchScreen = { create, background };
