// Germ Defender on screen: a pulsing body cell, wriggling germs, zap beams.
import { newGermGame, stepGerms, tapGerms, CELL, GERM_TYPES, POWERUPS, germStars, wavesCleared } from '../germs.js';

const RBC = Array.from({ length: 14 }, (_, i) => ({ x: (i * 211) % 1, y: (i * 97) % 1, r: 18 + ((i * 7) % 14), sp: 8 + (i % 5) * 4, a: i }));
function background(g, w, h, t) {
  const grd = g.createRadialGradient(w / 2, h / 2, 20, w / 2, h / 2, Math.max(w, h) * 0.75);
  grd.addColorStop(0, '#ffe3e3');
  grd.addColorStop(1, '#c92a2a');
  g.fillStyle = grd;
  g.fillRect(0, 0, w, h);
  // Red blood cells drifting past.
  for (const c of RBC) {
    const x = ((c.x * w + t * c.sp) % (w + 80)) - 40;
    const y = c.y * h + Math.sin(t * 0.5 + c.a) * 10;
    g.save();
    g.translate(x, y);
    g.rotate(c.a + t * 0.1);
    g.fillStyle = 'rgba(224,49,49,.35)';
    g.beginPath();
    g.ellipse(0, 0, c.r, c.r * 0.8, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(201,42,42,.35)';
    g.beginPath();
    g.ellipse(0, 0, c.r * 0.45, c.r * 0.35, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
}

function drawGerm(g, m, t) {
  const T = GERM_TYPES[m.kind];
  g.save();
  g.translate(m.x, m.y);
  const wob = Math.sin(t * 6 + m.id) * 0.08;
  g.rotate(Math.atan2(CELL.y - m.y, CELL.x - m.x));
  g.scale(1 + wob, 1 - wob);
  if (m.kind === 'virus') {
    g.strokeStyle = T.colour;
    g.lineWidth = 4;
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2 + t;
      g.beginPath();
      g.moveTo(Math.cos(a) * m.r * 0.8, Math.sin(a) * m.r * 0.8);
      g.lineTo(Math.cos(a) * m.r * 1.35, Math.sin(a) * m.r * 1.35);
      g.stroke();
      g.fillStyle = '#e599f7';
      g.beginPath();
      g.arc(Math.cos(a) * m.r * 1.4, Math.sin(a) * m.r * 1.4, 4, 0, Math.PI * 2);
      g.fill();
    }
  } else {
    // Wriggling hairs (cilia).
    g.strokeStyle = T.colour;
    g.lineWidth = 2;
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      const len = m.r * (0.35 + 0.15 * Math.sin(t * 10 + k));
      g.beginPath();
      g.moveTo(Math.cos(a) * m.r * 0.9, Math.sin(a) * m.r * 0.7);
      g.lineTo(Math.cos(a) * (m.r * 0.9 + len), Math.sin(a) * (m.r * 0.7 + len));
      g.stroke();
    }
  }
  const grd = g.createRadialGradient(-m.r * 0.3, -m.r * 0.3, 2, 0, 0, m.r);
  grd.addColorStop(0, '#ffffff');
  grd.addColorStop(0.35, T.colour);
  grd.addColorStop(1, '#212529');
  g.fillStyle = grd;
  g.beginPath();
  if (m.kind === 'virus') g.arc(0, 0, m.r, 0, Math.PI * 2);
  else g.ellipse(0, 0, m.r * 1.1, m.r * 0.78, 0, 0, Math.PI * 2);
  g.fill();
  if (m.kind === 'armored') {
    g.strokeStyle = m.hp > 1 ? '#fff4e6' : '#ffa94d';
    g.lineWidth = 5;
    g.beginPath();
    g.ellipse(0, 0, m.r * 1.15, m.r * 0.85, 0, 0, Math.PI * 2);
    g.stroke();
    if (m.hp === 1) {
      g.strokeStyle = '#212529';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(-6, -m.r * 0.8);
      g.lineTo(2, -2);
      g.lineTo(-4, m.r * 0.5);
      g.stroke();
    }
  }
  if (m.kind === 'splitter') {
    g.strokeStyle = 'rgba(255,255,255,.7)';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(0, -m.r * 0.7);
    g.lineTo(0, m.r * 0.7);
    g.stroke();
  }
  // Angry little eyes, cartoon-style.
  g.fillStyle = '#fff';
  for (const s of [-1, 1]) { g.beginPath(); g.arc(m.r * 0.35, s * m.r * 0.25, m.r * 0.18, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = '#212529';
  for (const s of [-1, 1]) { g.beginPath(); g.arc(m.r * 0.42, s * m.r * 0.25, m.r * 0.09, 0, Math.PI * 2); g.fill(); }
  g.restore();
}

function create(env) {
  const { fx, sfx } = env;
  const game = newGermGame(env.seed);
  let clock = 0;
  let hurtT = 0;
  const beams = [];
  let ended = false;
  let banner = null;

  return {
    update(dt) {
      clock += dt;
      hurtT = Math.max(0, hurtT - dt);
      stepGerms(game, dt);
      for (const e of game.events) {
        if (e.type === 'hurt') { hurtT = 0.4; fx.shake(14, 0.3); fx.flash('#ff6b6b', 0.2); fx.burst(e.x, e.y, '#ff6b6b', 14, 240); sfx.hurt(); }
        if (e.type === 'blocked') { fx.sparkle(e.x, e.y, '#63e6be', 10); sfx.tap(); }
        if (e.type === 'wave') { banner = { text: `Wave ${e.wave}`, t: 1.5 }; sfx.whoosh(); }
        if (e.type === 'wave-clear') { fx.text(400, 300, `Wave ${e.wave} cleared! +${e.bonus}`, '#63e6be', 40); sfx.good(); }
        if (e.type === 'zap') {
          beams.push({ x: e.x, y: e.y, t: 0.18 });
          if (e.kill) {
            fx.burst(e.x, e.y, GERM_TYPES[e.kind].colour, 16, 280, 8);
            fx.text(e.x, e.y - 24, e.mult > 1 ? `+${e.points} ×${e.mult}` : `+${e.points}`, e.mult > 1 ? '#ffd43b' : '#fff', 26 + (e.mult || 1) * 3);
            sfx.pop(game.combo);
          } else {
            fx.sparkle(e.x, e.y, '#fff', 8);
            sfx.zap();
          }
        }
        if (e.type === 'power') {
          fx.flash(POWERUPS[e.kind].colour, 0.3);
          fx.sparkle(e.x, e.y, POWERUPS[e.kind].colour, 18);
          fx.text(e.x, e.y - 30, POWERUPS[e.kind].label, POWERUPS[e.kind].colour, 32);
          sfx.coin();
        }
        if (e.type === 'miss') sfx.tap();
        if (e.type === 'over' && !ended) {
          ended = true;
          fx.shake(20, 0.5);
          const w = wavesCleared(game);
          const kinds = ['bacteria', 'virus', 'armored', 'splitter'];
          env.end({ stars: germStars(game), score: game.score, wave: w, zapped: game.zapped, combo: game.bestCombo, fact: GERM_TYPES[kinds[Math.min(3, Math.max(0, w - 1))]].fact });
        }
      }
      game.events = [];
      for (const b of beams) b.t -= dt;
      while (beams.length && beams[0].t <= 0) beams.shift();
      if (banner) banner.t -= dt;
    },
    draw(g) {
      const t = clock;
      // The body cell.
      const pulse = 1 + Math.sin(t * 3) * 0.03;
      const R = CELL.r * pulse;
      if (game.shield > 0) {
        g.strokeStyle = `rgba(99,230,190,${0.5 + 0.3 * Math.sin(t * 10)})`;
        g.lineWidth = 10;
        g.beginPath();
        g.arc(CELL.x, CELL.y, R + 22, 0, Math.PI * 2);
        g.stroke();
      }
      const grd = g.createRadialGradient(CELL.x - 20, CELL.y - 20, 10, CELL.x, CELL.y, R);
      grd.addColorStop(0, hurtT > 0 ? '#ffc9c9' : '#fff0f6');
      grd.addColorStop(1, hurtT > 0 ? '#fa5252' : '#f783ac');
      g.fillStyle = grd;
      g.beginPath();
      for (let k = 0; k <= 40; k++) {
        const a = (k / 40) * Math.PI * 2;
        const rr = R + Math.sin(a * 5 + t * 4) * 4;
        g.lineTo(CELL.x + Math.cos(a) * rr, CELL.y + Math.sin(a) * rr);
      }
      g.fill();
      g.fillStyle = '#ae3ec9';
      g.beginPath();
      g.arc(CELL.x + 8, CELL.y - 4, R * 0.35, 0, Math.PI * 2);
      g.fill();
      // Health as hearts around the cell.
      for (let k = 0; k < 5; k++) {
        const a = -Math.PI / 2 + (k - 2) * 0.35;
        g.globalAlpha = k < game.health ? 1 : 0.2;
        heart(g, CELL.x + Math.cos(a) * (R + 46), CELL.y + Math.sin(a) * (R + 46), 13);
      }
      g.globalAlpha = 1;
      // Zap beams from the cell.
      for (const b of beams) {
        g.strokeStyle = `rgba(255,255,255,${b.t * 5})`;
        g.lineWidth = 6;
        g.beginPath();
        g.moveTo(CELL.x, CELL.y);
        const mx = (CELL.x + b.x) / 2 + (Math.random() - 0.5) * 30;
        const my = (CELL.y + b.y) / 2 + (Math.random() - 0.5) * 30;
        g.lineTo(mx, my);
        g.lineTo(b.x, b.y);
        g.stroke();
      }
      for (const p of game.powerups) {
        const P = POWERUPS[p.kind];
        g.save();
        g.translate(p.x, p.y + Math.sin(t * 4 + p.id) * 6);
        g.rotate(Math.sin(t * 2) * 0.3);
        g.globalAlpha = Math.min(1, p.life);
        g.fillStyle = P.colour;
        g.beginPath();
        g.ellipse(0, 0, 30, 18, 0, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#fff';
        g.beginPath();
        g.ellipse(-10, -6, 10, 5, 0, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#212529';
        g.font = '900 20px Nunito, system-ui, sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(p.kind === 'antibody' ? 'Y' : p.kind === 'shield' ? 'V' : 'F', 0, 1);
        g.restore();
      }
      g.globalAlpha = 1;
      for (const m of game.germs) drawGerm(g, m, t);
      if (game.combo >= 4) {
        g.fillStyle = '#fff';
        g.font = '900 30px Nunito, system-ui, sans-serif';
        g.textAlign = 'center';
        g.fillText(`Combo ×${Math.min(5, 1 + Math.floor(game.combo / 4))}`, 400, 790);
      }
      if (banner && banner.t > 0) {
        g.globalAlpha = Math.min(1, banner.t);
        g.fillStyle = '#fff';
        g.strokeStyle = '#862e9c';
        g.lineWidth = 8;
        g.font = '900 64px Nunito, system-ui, sans-serif';
        g.textAlign = 'center';
        g.strokeText(banner.text, 400, 200);
        g.fillText(banner.text, 400, 200);
        g.globalAlpha = 1;
      }
    },
    down(x, y) {
      tapGerms(game, x, y);
    },
    hud: () => [
      { label: 'Wave', value: game.wave },
      { label: 'Score', value: game.score },
      { label: 'Cell', value: '♥'.repeat(Math.max(0, game.health)) || '—', cls: game.health <= 2 ? 'warn' : '' },
    ],
    debug: () => ({ wave: game.wave, score: game.score, health: game.health, over: game.over, germs: game.germs.map((m) => ({ x: m.x, y: m.y, r: m.r })), powerups: game.powerups.map((p) => ({ x: p.x, y: p.y })) }),
  };
}

function heart(g, x, y, s) {
  g.fillStyle = '#e03131';
  g.beginPath();
  g.moveTo(x, y + s * 0.8);
  g.bezierCurveTo(x - s * 1.4, y - s * 0.2, x - s * 0.6, y - s * 1.2, x, y - s * 0.4);
  g.bezierCurveTo(x + s * 0.6, y - s * 1.2, x + s * 1.4, y - s * 0.2, x, y + s * 0.8);
  g.fill();
}

export const germScreen = { create, background };
