// Circuit Rush on screen: a board of wire tiles, glowing current, a ticking clock.
import { newCircuit, turnTile, tickCircuit, lit, circuitStars, CIRCUIT_LEVELS, N, E, S, W } from '../circuit.js';
import { rr } from '../fx.js';

function background(g, w, h, t) {
  const grd = g.createLinearGradient(0, 0, w, h);
  grd.addColorStop(0, '#0b3d2e');
  grd.addColorStop(1, '#0b1a33');
  g.fillStyle = grd;
  g.fillRect(0, 0, w, h);
  // Faint circuit-board traces.
  g.strokeStyle = 'rgba(99,230,190,.08)';
  g.lineWidth = 3;
  for (let i = 0; i < 12; i++) {
    const y = ((i * 97) % h);
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo((i * 151) % w, y);
    g.lineTo((i * 151) % w + 40, y + 40);
    g.lineTo(w, y + 40);
    g.stroke();
  }
  g.fillStyle = 'rgba(99,230,190,.18)';
  for (let i = 0; i < 20; i++) {
    const x = (i * 211 + t * 6) % w;
    const y = (i * 131) % h;
    g.fillRect(x, y, 4, 4);
  }
}

function create(env) {
  const { fx, sfx } = env;
  let game = newCircuit(env.level, env.seed);
  const { rows, cols } = game;
  const size = Math.min(620 / cols, 600 / rows, 110);
  const ox = 400 - (cols * size) / 2;
  const oy = 430 - (rows * size) / 2;
  const spin = Array.from({ length: rows }, () => Array(cols).fill(0)); // visual turn lag
  let clock = 0;
  let power = lit(game.tiles, game.battery, game.bulbs);
  let ended = false;
  let lastTick = 0;

  const centre = (r, c) => ({ x: ox + c * size + size / 2, y: oy + r * size + size / 2 });

  function drawWires(g, mask, on, x, y, ang, t) {
    g.save();
    g.translate(x, y);
    g.rotate(ang);
    const arm = size / 2;
    const draw = (w, col) => {
      g.strokeStyle = col;
      g.lineWidth = w;
      g.lineCap = 'round';
      for (const [bit, dx, dy] of [[N, 0, -1], [E, 1, 0], [S, 0, 1], [W, -1, 0]]) {
        if (!(mask & bit)) continue;
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(dx * arm, dy * arm);
        g.stroke();
      }
    };
    if (on) {
      g.shadowColor = '#ffe066';
      g.shadowBlur = 18;
      draw(size * 0.2, '#fcc419');
      g.shadowBlur = 0;
      g.setLineDash([size * 0.12, size * 0.16]);
      g.lineDashOffset = -t * 120;
      draw(size * 0.08, '#fff9db');
      g.setLineDash([]);
    } else {
      draw(size * 0.2, '#495057');
      draw(size * 0.1, '#adb5bd');
    }
    g.fillStyle = on ? '#fff3bf' : '#868e96';
    g.beginPath();
    g.arc(0, 0, size * 0.14, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  function check(prev) {
    power = lit(game.tiles, game.battery, game.bulbs);
    const newly = power.bulbsLit.filter((r) => !prev.bulbsLit.includes(r));
    for (const r of newly) {
      const p = centre(r, cols - 1);
      fx.sparkle(p.x + size * 0.8, p.y, '#ffe066', 16);
      fx.text(p.x + size * 0.3, p.y - 40, 'Lit!', '#ffe066', 30);
      sfx.good();
    }
    let gained = 0;
    power.on.forEach((row, r) => row.forEach((v, c) => { if (v && !prev.on[r][c]) gained++; }));
    if (gained) sfx.zap();
    if (game.won && !ended) {
      ended = true;
      fx.flash('#ffe066', 0.3);
      for (let k = 0; k < 6; k++) fx.burst(150 + k * 100, 420, ['#ffd43b', '#63e6be', '#4dabf7'][k % 3], 20, 340, 8);
      env.end({ stars: circuitStars(game), win: true, score: Math.round(game.left * 10) + 500, left: Math.round(game.left), taps: game.taps, fact: 'Electricity only flows when there is a complete loop from the battery, through the bulbs and back.' });
    }
  }

  return {
    update(dt) {
      clock += dt;
      const prev = game;
      game = tickCircuit(game, dt);
      if (!prev.over && game.over && !game.won && !ended) {
        ended = true;
        sfx.lose();
        fx.shake(10, 0.3);
        env.end({ stars: 0, win: false, reason: 'Out of time!', score: 0, fact: 'Tip: start at the battery and follow the wire one tile at a time.' });
      }
      if (game.left < 10 && !game.over && Math.floor(game.left) !== lastTick) {
        lastTick = Math.floor(game.left);
        sfx.tick();
      }
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) spin[r][c] *= Math.max(0, 1 - dt * 14);
    },
    draw(g) {
      const t = clock;
      // Clock bar.
      const f = game.left / game.seconds;
      rr(g, 100, 40, 600, 24, 12);
      g.fillStyle = 'rgba(255,255,255,.12)';
      g.fill();
      rr(g, 100, 40, Math.max(24, 600 * f), 24, 12);
      g.fillStyle = f < 0.25 ? '#fa5252' : f < 0.5 ? '#fab005' : '#63e6be';
      g.fill();
      // Board.
      rr(g, ox - 12, oy - 12, cols * size + 24, rows * size + 24, 18);
      g.fillStyle = 'rgba(0,0,0,.35)';
      g.fill();
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const p = centre(r, c);
        rr(g, p.x - size / 2 + 3, p.y - size / 2 + 3, size - 6, size - 6, 10);
        g.fillStyle = power.on[r][c] ? 'rgba(252,196,25,.12)' : 'rgba(255,255,255,.06)';
        g.fill();
        drawWires(g, game.tiles[r][c].mask, power.on[r][c], p.x, p.y, -spin[r][c] * (Math.PI / 2), t);
      }
      // Battery.
      const b = centre(game.battery, 0);
      const bx = ox - size * 0.75;
      g.strokeStyle = '#fcc419';
      g.lineWidth = size * 0.2;
      g.beginPath();
      g.moveTo(bx + size * 0.25, b.y);
      g.lineTo(ox, b.y);
      g.stroke();
      rr(g, bx - size * 0.3, b.y - size * 0.32, size * 0.6, size * 0.64, 8);
      g.fillStyle = '#212529';
      g.fill();
      g.fillStyle = '#e67700';
      g.fillRect(bx - size * 0.3, b.y - size * 0.32, size * 0.6, size * 0.2);
      g.fillStyle = '#fff';
      g.font = `900 ${size * 0.26}px Nunito, system-ui, sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('+', bx, b.y + size * 0.12);
      // Bulbs.
      for (const r of game.bulbs) {
        const p = centre(r, cols - 1);
        const x = ox + cols * size + size * 0.45;
        const on = power.bulbsLit.includes(r);
        g.strokeStyle = on ? '#fcc419' : '#495057';
        g.lineWidth = size * 0.16;
        g.beginPath();
        g.moveTo(ox + cols * size, p.y);
        g.lineTo(x - size * 0.2, p.y);
        g.stroke();
        if (on) {
          const glow = g.createRadialGradient(x, p.y, 4, x, p.y, size * 0.9);
          glow.addColorStop(0, 'rgba(255,236,153,.9)');
          glow.addColorStop(1, 'rgba(255,236,153,0)');
          g.fillStyle = glow;
          g.beginPath();
          g.arc(x, p.y, size * 0.9, 0, Math.PI * 2);
          g.fill();
        }
        g.fillStyle = on ? '#fff3bf' : '#dee2e6';
        g.beginPath();
        g.arc(x, p.y, size * 0.3, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = on ? '#e67700' : '#868e96';
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(x - size * 0.1, p.y + size * 0.05);
        g.lineTo(x, p.y - size * 0.1);
        g.lineTo(x + size * 0.1, p.y + size * 0.05);
        g.stroke();
      }
      g.fillStyle = 'rgba(255,255,255,.8)';
      g.font = '800 22px Nunito, system-ui, sans-serif';
      g.textAlign = 'center';
      g.fillText(`Bulbs lit: ${power.bulbsLit.length} / ${game.bulbs.length}`, 400, 95);
    },
    down(x, y) {
      if (game.over) return;
      const c = Math.floor((x - ox) / size);
      const r = Math.floor((y - oy) / size);
      if (r < 0 || c < 0 || r >= rows || c >= cols) return;
      const prev = power;
      game = turnTile(game, r, c);
      spin[r][c] += 1;
      sfx.swap();
      check(prev);
    },
    hud: () => [
      { label: 'Level', value: env.level },
      { label: 'Time', value: `${Math.ceil(game.left)}s`, cls: game.left < 10 ? 'warn' : '' },
      { label: 'Taps', value: game.taps },
    ],
    debug: () => ({ over: game.over, won: game.won, left: game.left, tiles: game.tiles.map((row) => row.map((t) => ({ mask: t.mask, solved: t.solved }))), centres: game.tiles.map((row, r) => row.map((_, c) => centre(r, c))) }),
  };
}

export const circuitScreen = { create, background };
