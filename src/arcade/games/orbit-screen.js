// Orbit Slingshot on screen: starfield, glowing planets, aiming guide, flight trail.
import { ORBIT_LEVELS, newFlight, stepFlight, previewPath, orbitStars, aimFromDrag, DT } from '../orbit.js';

const LOOKS = {
  earth: ['#74c0fc', '#1c7ed6', '#69db7c'],
  moon: ['#e9ecef', '#adb5bd', '#868e96'],
  mars: ['#ffa94d', '#d9480f', '#e8590c'],
  ice: ['#e3fafc', '#66d9e8', '#99e9f2'],
  jupiter: ['#ffe8cc', '#e8590c', '#fab005'],
  rocky: ['#ced4da', '#868e96', '#adb5bd'],
};

const STARS = Array.from({ length: 140 }, (_, i) => ({ x: (i * 137.5) % 1, y: (i * 71.3) % 1, s: 0.6 + ((i * 13) % 10) / 6, p: i }));
function background(g, w, h, t) {
  const grd = g.createRadialGradient(w * 0.7, h * 0.3, 10, w / 2, h / 2, Math.max(w, h));
  grd.addColorStop(0, '#2b1f5c');
  grd.addColorStop(1, '#060818');
  g.fillStyle = grd;
  g.fillRect(0, 0, w, h);
  for (const s of STARS) {
    g.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(t * 0.8 + s.p));
    g.fillStyle = '#fff';
    g.fillRect(s.x * w, s.y * h, s.s, s.s);
  }
  g.globalAlpha = 1;
}

function drawPlanet(g, p, t) {
  const [hi, base, band] = LOOKS[p.look] || LOOKS.rocky;
  // Gravity field: faint rings.
  g.strokeStyle = 'rgba(160,180,255,.10)';
  g.lineWidth = 2;
  for (let k = 1; k <= 3; k++) {
    g.beginPath();
    g.arc(p.x, p.y, p.r + k * 26 + ((t * 14) % 26), 0, Math.PI * 2);
    g.stroke();
  }
  const glow = g.createRadialGradient(p.x, p.y, p.r * 0.8, p.x, p.y, p.r * 1.5);
  glow.addColorStop(0, `${base}66`);
  glow.addColorStop(1, `${base}00`);
  g.fillStyle = glow;
  g.beginPath();
  g.arc(p.x, p.y, p.r * 1.5, 0, Math.PI * 2);
  g.fill();
  const grd = g.createRadialGradient(p.x - p.r * 0.4, p.y - p.r * 0.4, p.r * 0.1, p.x, p.y, p.r);
  grd.addColorStop(0, hi);
  grd.addColorStop(0.6, base);
  grd.addColorStop(1, '#0b0d22');
  g.fillStyle = grd;
  g.beginPath();
  g.arc(p.x, p.y, p.r, 0, Math.PI * 2);
  g.fill();
  g.save();
  g.beginPath();
  g.arc(p.x, p.y, p.r, 0, Math.PI * 2);
  g.clip();
  g.globalAlpha = 0.35;
  g.fillStyle = band;
  if (p.look === 'jupiter') for (let k = -2; k <= 2; k++) g.fillRect(p.x - p.r, p.y + k * p.r * 0.32, p.r * 2, p.r * 0.12);
  else if (p.look === 'earth') { g.beginPath(); g.ellipse(p.x - p.r * 0.2, p.y + p.r * 0.1, p.r * 0.4, p.r * 0.25, 0.5, 0, Math.PI * 2); g.fill(); g.beginPath(); g.ellipse(p.x + p.r * 0.35, p.y - p.r * 0.3, p.r * 0.25, p.r * 0.15, -0.3, 0, Math.PI * 2); g.fill(); }
  else for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(p.x + Math.cos(k * 2.1) * p.r * 0.45, p.y + Math.sin(k * 1.7) * p.r * 0.4, p.r * 0.14, 0, Math.PI * 2); g.fill(); }
  g.restore();
  g.globalAlpha = 1;
  if (p.look === 'jupiter') {
    g.strokeStyle = 'rgba(255,224,170,.6)';
    g.lineWidth = 5;
    g.beginPath();
    g.ellipse(p.x, p.y, p.r * 1.6, p.r * 0.35, -0.3, Math.PI * 0.95, Math.PI * 2.05);
    g.stroke();
  }
}

function drawStation(g, s, t, lit) {
  g.save();
  g.translate(s.x, s.y);
  g.rotate(Math.sin(t) * 0.1);
  g.fillStyle = '#4dabf7';
  g.fillRect(-s.r * 1.6, -8, s.r * 0.9, 16);
  g.fillRect(s.r * 0.7, -8, s.r * 0.9, 16);
  g.strokeStyle = '#1864ab';
  g.lineWidth = 2;
  for (const x of [-s.r * 1.6, s.r * 0.7]) for (let k = 1; k < 4; k++) { g.beginPath(); g.moveTo(x + (k * s.r * 0.9) / 4, -8); g.lineTo(x + (k * s.r * 0.9) / 4, 8); g.stroke(); }
  const grd = g.createRadialGradient(-6, -6, 2, 0, 0, s.r * 0.8);
  grd.addColorStop(0, '#fff');
  grd.addColorStop(1, '#adb5bd');
  g.fillStyle = grd;
  g.beginPath();
  g.arc(0, 0, s.r * 0.75, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = lit || Math.sin(t * 5) > 0 ? '#69db7c' : '#2b8a3e';
  g.beginPath();
  g.arc(0, -s.r * 0.75, 6, 0, Math.PI * 2);
  g.fill();
  g.restore();
  // Landing ring.
  g.strokeStyle = 'rgba(105,219,124,.6)';
  g.lineWidth = 3;
  g.setLineDash([8, 8]);
  g.lineDashOffset = t * 20;
  g.beginPath();
  g.arc(s.x, s.y, s.r + 8, 0, Math.PI * 2);
  g.stroke();
  g.setLineDash([]);
}

function drawStar(g, x, y, r, t, alpha = 1) {
  g.save();
  g.translate(x, y);
  g.rotate(t * 1.5);
  g.globalAlpha = alpha;
  const glow = g.createRadialGradient(0, 0, 2, 0, 0, r * 2);
  glow.addColorStop(0, 'rgba(255,236,153,.9)');
  glow.addColorStop(1, 'rgba(255,236,153,0)');
  g.fillStyle = glow;
  g.beginPath();
  g.arc(0, 0, r * 2, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#ffe066';
  g.beginPath();
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2 - Math.PI / 2;
    const rr = k % 2 ? r * 0.45 : r;
    g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  g.closePath();
  g.fill();
  g.restore();
  g.globalAlpha = 1;
}

function drawProbe(g, x, y, angle, scale = 1) {
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  g.scale(scale, scale);
  g.fillStyle = '#f8f9fa';
  g.beginPath();
  g.moveTo(20, 0);
  g.lineTo(-10, -10);
  g.lineTo(-6, 0);
  g.lineTo(-10, 10);
  g.closePath();
  g.fill();
  g.fillStyle = '#fa5252';
  g.beginPath();
  g.arc(4, 0, 5, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

function create(env) {
  const { fx, sfx } = env;
  const L = ORBIT_LEVELS[env.level - 1];
  let clock = 0;
  let aim = null; // { angle, power, from }
  let flight = null;
  let acc = 0;
  let attempts = 0;
  let ended = false;
  let resetAt = 0;
  let bestStars = 0;
  const trail = [];

  function launch(a) {
    attempts += 1;
    flight = newFlight(L, a.angle, a.power);
    trail.length = 0;
    sfx.whoosh();
    fx.burst(L.launch.x, L.launch.y, '#ffa94d', 16, 200, 6);
  }

  function endFlight() {
    const f = flight;
    if (f.status === 'win') {
      const stars = orbitStars(f);
      bestStars = Math.max(bestStars, stars);
      fx.flash('#69db7c', 0.25);
      fx.sparkle(L.target.x, L.target.y, '#69db7c', 16);
      for (let k = 0; k < 5; k++) fx.burst(L.target.x, L.target.y, ['#ffd43b', '#69db7c', '#4dabf7'][k % 3], 18, 320, 7);
      fx.text(L.target.x, L.target.y - 50, 'Docked!', '#69db7c', 44);
      sfx.good();
      if (!ended) {
        ended = true;
        env.end({ stars, win: true, score: stars * 1000 + Math.max(0, 500 - attempts * 50), attempts, dust: f.dust.length, fact: FACTS[(env.level - 1) % FACTS.length] });
      }
    } else {
      if (f.status === 'crash') {
        fx.burst(f.x, f.y, '#ff922b', 30, 300, 8);
        fx.shake(12, 0.3);
        fx.text(f.x, f.y - 30, 'Crash!', '#ff8787', 34);
        sfx.hurt();
      } else {
        fx.text(400, 400, 'Lost in space!', '#a5d8ff', 40);
        sfx.nope();
      }
      resetAt = clock + 0.9;
    }
  }

  return {
    update(dt) {
      clock += dt;
      if (flight && flight.status === 'flying') {
        acc += dt;
        while (acc >= DT && flight.status === 'flying') {
          const had = flight.dust.length;
          const warped = flight.warped || 0;
          stepFlight(L, flight);
          acc -= DT;
          if (flight.dust.length > had) {
            const d = L.dust[flight.dust.at(-1)];
            fx.sparkle(d.x, d.y, '#ffe066', 12);
            fx.text(d.x, d.y - 30, `★ ${flight.dust.length}/3`, '#ffe066', 30);
            sfx.coin();
          }
          if ((flight.warped || 0) > warped) {
            fx.flash('#b197fc', 0.2);
            fx.sparkle(flight.x, flight.y, '#d0bfff', 14);
            sfx.whoosh();
            trail.push(null);
          }
        }
        trail.push({ x: flight.x, y: flight.y });
        if (trail.length > 160) trail.shift();
        if (Math.random() < 0.7) fx.trail(flight.x, flight.y, Math.random() < 0.5 ? '#ffa94d' : '#ffe066', 4);
        if (flight.status !== 'flying') endFlight();
      }
      if (resetAt && clock >= resetAt) {
        resetAt = 0;
        flight = null;
        trail.length = 0;
      }
    },
    draw(g) {
      const t = clock;
      for (const w of L.worms || []) {
        for (const p of [w.a, w.b]) {
          for (let k = 0; k < 4; k++) {
            g.strokeStyle = `rgba(177,151,252,${0.8 - k * 0.18})`;
            g.lineWidth = 4;
            g.beginPath();
            g.arc(p.x, p.y, 10 + k * 7, t * (3 - k * 0.5) + k, t * (3 - k * 0.5) + k + Math.PI * 1.4);
            g.stroke();
          }
        }
        g.strokeStyle = 'rgba(177,151,252,.18)';
        g.setLineDash([4, 10]);
        g.beginPath();
        g.moveTo(w.a.x, w.a.y);
        g.lineTo(w.b.x, w.b.y);
        g.stroke();
        g.setLineDash([]);
      }
      for (const a of L.asteroids || []) {
        g.save();
        g.translate(a.x, a.y);
        g.rotate(t * 0.6 + a.x);
        g.fillStyle = '#868e96';
        g.beginPath();
        for (let k = 0; k < 7; k++) {
          const ang = (k / 7) * Math.PI * 2;
          const rr = a.r * (0.75 + ((k * 37 + a.x) % 10) / 30);
          g.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
        }
        g.closePath();
        g.fill();
        g.fillStyle = '#495057';
        g.beginPath();
        g.arc(a.r * 0.2, -a.r * 0.1, a.r * 0.25, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }
      for (const p of L.planets) drawPlanet(g, p, t);
      L.dust.forEach((d, i) => {
        const got = flight?.dust.includes(i);
        drawStar(g, d.x, d.y + Math.sin(t * 2 + i) * 4, 16, t + i, got ? 0.15 : 1);
      });
      drawStation(g, L.target, t, flight?.status === 'win');
      // Launch pad.
      g.fillStyle = 'rgba(255,255,255,.15)';
      g.beginPath();
      g.arc(L.launch.x, L.launch.y, 34, 0, Math.PI * 2);
      g.fill();
      // Trail.
      g.lineWidth = 3;
      g.strokeStyle = 'rgba(255,212,59,.6)';
      g.beginPath();
      let pen = false;
      for (const p of trail) {
        if (!p) { pen = false; continue; }
        if (!pen) { g.moveTo(p.x, p.y); pen = true; } else g.lineTo(p.x, p.y);
      }
      g.stroke();
      if (flight && flight.status === 'flying') drawProbe(g, flight.x, flight.y, Math.atan2(flight.vy, flight.vx));
      else if (!flight || resetAt) {
        const a = aim || { angle: -0.6, power: 0 };
        drawProbe(g, L.launch.x, L.launch.y, a.angle, 1.4);
      }
      // Aiming guide.
      if (aim && !flight) {
        const pts = previewPath(L, aim.angle, aim.power, L.preview);
        pts.forEach((p, k) => {
          g.globalAlpha = 1 - k / pts.length;
          g.fillStyle = '#fff';
          g.beginPath();
          g.arc(p.x, p.y, 4, 0, Math.PI * 2);
          g.fill();
        });
        g.globalAlpha = 1;
        // Power arc.
        g.strokeStyle = aim.power > 0.85 ? '#ff6b6b' : aim.power > 0.5 ? '#ffd43b' : '#69db7c';
        g.lineWidth = 8;
        g.beginPath();
        g.arc(L.launch.x, L.launch.y, 48, -Math.PI / 2, -Math.PI / 2 + aim.power * Math.PI * 2);
        g.stroke();
        // Rubber band back to the finger.
        g.strokeStyle = 'rgba(255,255,255,.5)';
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(L.launch.x, L.launch.y);
        g.lineTo(aim.fx, aim.fy);
        g.stroke();
      }
      if (!flight && !aim && attempts === 0) {
        g.fillStyle = 'rgba(255,255,255,.85)';
        g.font = '800 24px Nunito, system-ui, sans-serif';
        g.textAlign = 'center';
        g.fillText('Drag back from the probe, then let go!', 400, 770);
      }
    },
    down(x, y) {
      if (flight || ended) return;
      aim = { angle: 0, power: 0, sx: x, sy: y, fx: x, fy: y };
    },
    move(x, y) {
      if (!aim) return;
      const a = aimFromDrag(x - aim.sx, y - aim.sy);
      aim = { ...aim, ...a, fx: L.launch.x + (x - aim.sx), fy: L.launch.y + (y - aim.sy) };
    },
    up(x, y) {
      if (!aim) return;
      const a = aimFromDrag(x - aim.sx, y - aim.sy);
      aim = null;
      if (a.power < 0.12) return;
      launch(a);
    },
    hud: () => [
      { label: 'Level', value: `${env.level} · ${L.name}` },
      { label: 'Stardust', value: `${flight ? flight.dust.length : 0} / 3` },
      { label: 'Tries', value: attempts },
    ],
    debug: () => ({ level: env.level, flying: flight?.status === 'flying', status: flight?.status ?? null, attempts, bestStars, solution: L.solution, launch: L.launch }),
  };
}

const FACTS = [
  'Real space probes use planets’ gravity to speed up and change direction. It is called a gravity assist.',
  'The Voyager probes used gravity assists from Jupiter and Saturn and have now left our solar system.',
  'The Moon’s gravity is about one sixth of Earth’s.',
  'Heavier planets pull harder. Jupiter’s gravity is about two and a half times Earth’s.',
];

export const orbitScreen = { create, background };
