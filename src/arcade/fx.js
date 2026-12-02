// Juice for the arcade: particles, floating text, screen shake and flashes.
export function createFx() {
  const parts = [];
  const texts = [];
  let shakeT = 0;
  let shakeMag = 0;
  let flashT = 0;
  let flashColour = '#fff';
  return {
    burst(x, y, colour, n = 14, speed = 220, size = 7) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const v = speed * (0.4 + Math.random() * 0.8);
        parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.5 + Math.random() * 0.4, max: 0.9, size: size * (0.5 + Math.random()), colour, grav: 260 });
      }
    },
    sparkle(x, y, colour, n = 8) {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        parts.push({ x, y, vx: Math.cos(a) * 160, vy: Math.sin(a) * 160, life: 0.45, max: 0.45, size: 4, colour, grav: 0, star: true });
      }
    },
    trail(x, y, colour, size = 5) {
      parts.push({ x, y, vx: (Math.random() - 0.5) * 30, vy: (Math.random() - 0.5) * 30, life: 0.5, max: 0.5, size, colour, grav: 0 });
    },
    text(x, y, str, colour = '#fff', size = 34) {
      texts.push({ x, y, str, colour, size, life: 1.1, max: 1.1 });
    },
    shake(mag = 10, t = 0.25) { shakeMag = Math.max(shakeMag, mag); shakeT = Math.max(shakeT, t); },
    flash(colour = '#fff', t = 0.2) { flashColour = colour; flashT = t; },
    update(dt) {
      for (const p of parts) {
        p.life -= dt;
        p.vy += p.grav * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.98;
      }
      for (let i = parts.length - 1; i >= 0; i--) if (parts[i].life <= 0) parts.splice(i, 1);
      for (const t of texts) { t.life -= dt; t.y -= 60 * dt; }
      for (let i = texts.length - 1; i >= 0; i--) if (texts[i].life <= 0) texts.splice(i, 1);
      shakeT = Math.max(0, shakeT - dt);
      flashT = Math.max(0, flashT - dt);
    },
    offset() {
      if (shakeT <= 0) return { x: 0, y: 0 };
      const m = shakeMag * (shakeT / 0.25);
      return { x: (Math.random() - 0.5) * m * 2, y: (Math.random() - 0.5) * m * 2 };
    },
    draw(g) {
      for (const p of parts) {
        const a = Math.max(0, p.life / p.max);
        g.globalAlpha = a;
        g.fillStyle = p.colour;
        if (p.star) {
          g.save();
          g.translate(p.x, p.y);
          g.rotate(p.life * 8);
          g.fillRect(-p.size, -p.size / 3, p.size * 2, p.size / 1.5);
          g.fillRect(-p.size / 3, -p.size, p.size / 1.5, p.size * 2);
          g.restore();
        } else {
          g.beginPath();
          g.arc(p.x, p.y, p.size * (0.4 + a * 0.6), 0, Math.PI * 2);
          g.fill();
        }
      }
      g.globalAlpha = 1;
      for (const t of texts) {
        const a = Math.min(1, t.life / 0.4);
        const pop = 1 + Math.max(0, (t.life - t.max + 0.15) / 0.15) * 0.4;
        g.globalAlpha = a;
        g.font = `900 ${t.size * pop}px Nunito, 'Trebuchet MS', system-ui, sans-serif`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.lineWidth = 6;
        g.strokeStyle = 'rgba(20,24,60,.85)';
        g.strokeText(t.str, t.x, t.y);
        g.fillStyle = t.colour;
        g.fillText(t.str, t.x, t.y);
      }
      g.globalAlpha = 1;
    },
    drawFlash(g, w, h) {
      if (flashT <= 0) return;
      g.globalAlpha = Math.min(0.5, flashT * 2.5);
      g.fillStyle = flashColour;
      g.fillRect(0, 0, w, h);
      g.globalAlpha = 1;
    },
    get busy() { return parts.length + texts.length; },
  };
}

/** Rounded rectangle path. */
export function rr(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
