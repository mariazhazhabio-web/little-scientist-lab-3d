// 3D stations for the free-play activities: Potion Mixer and Rocket Launch.
// Same contract as stations.js; these never finish, so there is no quiz.
import { MeshBuilder, Vector3 } from './babylon.js';
import { mat, liveMat, group, bottle, tween, lerpColour, sleep } from './kit.js';
import { INGREDIENTS, REACTIONS, MEDALS } from '../logic/activities.js';

const V = (x, y, z) => new Vector3(x, y, z);

function blobs(scene, root, from, colour, { n = 16, up = 1, spread = 0.5, size = 0.12, seconds = 1.2, alpha = 0.85, fall = false } = {}) {
  const jobs = [];
  for (let i = 0; i < n; i++) {
    const b = MeshBuilder.CreateSphere('blob', { diameter: size * (0.6 + Math.random() * 0.8), segments: 8 }, scene);
    b.material = mat(scene, colour, { alpha, emissive: 0.35 });
    b.isPickable = false;
    b.parent = root;
    const a = from.add(V((Math.random() - 0.5) * spread, 0, (Math.random() - 0.5) * spread * 0.6));
    const drift = V((Math.random() - 0.5) * spread, 0, (Math.random() - 0.5) * 0.3);
    b.position = a.clone();
    b.setEnabled(false);
    jobs.push(sleep(scene, Math.random() * seconds * 0.4).then(() => {
      b.setEnabled(true);
      return tween(scene, seconds * (0.6 + Math.random() * 0.4), (t) => {
        const y = fall ? up * Math.sin(t * Math.PI) : up * t;
        b.position = a.add(drift.scale(t)).add(V(0, y, 0));
        if (!fall) b.visibility = 1 - t * 0.7;
      }, 'out');
    }).then(() => b.dispose()));
  }
  return Promise.all(jobs);
}

// ===================================================================== Potion Mixer
function potionMixer(scene, root) {
  const C = V(0.7, 0, 0.45);
  const pot = group('cauldron', scene, root, [C.x, 0, C.z]);
  const body = MeshBuilder.CreateCylinder('pot-body', { diameterTop: 1.35, diameterBottom: 1.0, height: 0.85, tessellation: 40, cap: 1 }, scene);
  body.position.y = 0.55;
  body.material = mat(scene, '#2b2d42', { specular: 0.5 });
  body.material.backFaceCulling = false;
  body.parent = pot;
  const rim = MeshBuilder.CreateTorus('pot-rim', { diameter: 1.35, thickness: 0.1, tessellation: 40 }, scene);
  rim.position.y = 0.98;
  rim.material = mat(scene, '#495057', { specular: 0.8 });
  rim.parent = pot;
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const leg = MeshBuilder.CreateCylinder('pot-leg', { diameter: 0.1, height: 0.2 }, scene);
    leg.position = V(Math.cos(a) * 0.38, 0.1, Math.sin(a) * 0.38);
    leg.material = rim.material;
    leg.parent = pot;
  }
  const liquid = MeshBuilder.CreateCylinder('pot-liquid', { diameter: 1.22, height: 0.04, tessellation: 40 }, scene);
  liquid.material = liveMat(scene, '#9fd2ff', { alpha: 0.95, emissive: 0.25 });
  liquid.parent = pot;
  const setLevel = (n) => {
    liquid.isVisible = n > 0;
    liquid.position.y = 0.2 + n * 0.22;
  };

  // Ingredients along the front.
  const ids = Object.keys(INGREDIENTS);
  const items = {};
  const homes = {};
  ids.forEach((id, i) => {
    homes[id] = [-2.7 + i * 0.9, 0, -0.95];
    items[id] = bottle(scene, root, id, INGREDIENTS[id].colour, homes[id]);
  });

  // Discovery shelf: one little flask per potion, filled in as you find them.
  const flasks = {};
  REACTIONS.forEach((r, i) => {
    const f = group(`flask-${r.id}`, scene, root, [-2.75 + (i % 5) * 0.42, 0, 0.55 + Math.floor(i / 5) * 0.55]);
    const glass = MeshBuilder.CreateSphere('flask', { diameter: 0.3, segments: 12 }, scene);
    glass.position.y = 0.15;
    glass.material = liveMat(scene, '#dee2e6', { alpha: 0.5 });
    glass.parent = f;
    const neck = MeshBuilder.CreateCylinder('neck', { diameter: 0.1, height: 0.15 }, scene);
    neck.position.y = 0.33;
    neck.material = mat(scene, '#ffffff', { alpha: 0.6 });
    neck.parent = f;
    flasks[r.id] = { node: f, m: glass.material };
  });
  const fillFlask = (id, on) => {
    const r = REACTIONS.find((x) => x.id === id);
    const f = flasks[id];
    lerpColour(f.m, on ? r.colour : '#dee2e6', on ? r.colour : '#dee2e6', 1);
    f.m.alpha = on ? 0.95 : 0.4;
    f.m.emissiveColor = f.m.diffuseColor.scale(on ? 0.35 : 0);
  };

  const mixColour = (s) => {
    if (!s.pot.length) return null;
    const r = REACTIONS.find((x) => x.id === s.last);
    if (r) return r.colour;
    return s.pot.length === 1 ? INGREDIENTS[s.pot[0]].colour : '#b9a37e';
  };

  const st = {
    items,
    targets: { cauldron: pot },
    controls: {},
    pour: new Set(ids),
    labels: [
      { node: pot, dy: 1.25, text: (s) => (s.pot.length ? s.pot.map((k) => INGREDIENTS[k].label).join(' + ') : 'Cauldron') },
      { node: flasks[REACTIONS[0].id].node, dy: 1.25, text: (s) => `Discoveries: ${s.found.length} / ${REACTIONS.length}` },
      ...ids.map((id) => ({ node: items[id], dy: 0.95, text: () => INGREDIENTS[id].label })),
    ],
    home: (id) => homes[id],
    sync(s) {
      for (const [id, n] of Object.entries(items)) {
        n.setEnabled(true);
        n.position = V(...homes[id]);
        n.rotation = V(0, 0, 0);
      }
      setLevel(s.pot.length);
      const c = mixColour(s);
      if (c) lerpColour(liquid.material, c, c, 1);
      for (const r of REACTIONS) fillFlask(r.id, s.found.includes(r.id));
    },
    async play(events, s) {
      const top = V(C.x, 0.25 + s.pot.length * 0.22, C.z);
      for (const e of events) {
        if (e.type === 'empty') {
          await tween(scene, 0.5, (t) => { liquid.position.y = 0.2 + (1 - t) * 0.6; liquid.scaling.x = liquid.scaling.z = 1 - t * 0.3; }, 'in');
          liquid.scaling.x = liquid.scaling.z = 1;
          st.sync(s);
        }
        if (e.type === 'add') {
          const from = liquid.isVisible ? liquid.material.diffuseColor.toHexString() : INGREDIENTS[e.item].colour;
          const to = e.colour ?? mixColour(s);
          liquid.isVisible = true;
          const y0 = liquid.position.y;
          await tween(scene, 0.6, (t) => {
            liquid.position.y = y0 + (0.2 + s.pot.length * 0.22 - y0) * t;
            lerpColour(liquid.material, from, to, t);
          }, 'inOut');
        }
        if (e.type === 'reaction') {
          const jobs = [];
          if (e.effect === 'foam') {
            jobs.push(blobs(scene, root, top, '#d8f5a2', { n: 50, up: 1.3, spread: 0.9, size: 0.22, seconds: 2.4 }));
            jobs.push(blobs(scene, root, V(C.x, 1.0, C.z), '#c0eb75', { n: 26, up: 0.5, spread: 1.6, size: 0.18, seconds: 2.2, fall: true }));
          } else if (e.effect === 'fizz') {
            jobs.push(blobs(scene, root, top, '#ffffff', { n: 40, up: 1.0, spread: 0.8, size: 0.08, seconds: 1.8, alpha: 0.9 }));
          } else if (e.effect === 'bubbles') {
            jobs.push(blobs(scene, root, top, '#e7f5ff', { n: 18, up: 2.2, spread: 1.0, size: 0.3, seconds: 3, alpha: 0.45 }));
          } else if (e.effect === 'lumps') {
            jobs.push(blobs(scene, root, top.add(V(0, -0.05, 0)), '#fff8e1', { n: 14, up: 0.12, spread: 0.8, size: 0.14, seconds: 2, alpha: 1 }));
          } else {
            jobs.push(blobs(scene, root, top, e.colour, { n: 16, up: 0.7, spread: 0.7, size: 0.07, seconds: 1.4 }));
          }
          if (e.isNew) {
            const f = flasks[e.id];
            jobs.push(tween(scene, 0.8, (t) => {
              f.node.scaling.setAll(1 + Math.sin(t * Math.PI) * 0.5);
              fillFlask(e.id, t > 0.3);
            }));
          }
          await Promise.all(jobs);
        }
      }
    },
  };
  return st;
}

// ===================================================================== Rocket Launch
function rocketLaunch(scene, root, { camera }) {
  const PAD = V(0.6, 0, 0.5);
  const pad = group('pad', scene, root, [PAD.x, 0, PAD.z]);
  const base = MeshBuilder.CreateCylinder('pad-base', { diameter: 1.1, height: 0.1, tessellation: 32 }, scene);
  base.position.y = 0.05;
  base.material = mat(scene, '#868e96');
  base.parent = pad;
  const tower = MeshBuilder.CreateBox('gantry', { width: 0.12, height: 1.9, depth: 0.12 }, scene);
  tower.position = V(-0.55, 0.95, 0);
  tower.material = mat(scene, '#f03e3e');
  tower.parent = pad;
  for (let i = 0; i < 4; i++) {
    const rung = MeshBuilder.CreateBox('rung', { width: 0.3, height: 0.04, depth: 0.04 }, scene);
    rung.position = V(-0.42, 0.4 + i * 0.4, 0);
    rung.material = tower.material;
    rung.parent = pad;
  }

  // Height scale with medal marks (1 m of flight = 0.055 units).
  const SCALE = 0.055;
  const scaleNode = group('scale', scene, root, [-1.7, 0, 0.9]);
  const pole = MeshBuilder.CreateCylinder('scale-pole', { diameter: 0.05, height: 4.4 }, scene);
  pole.position.y = 2.2;
  pole.material = mat(scene, '#ced4da');
  pole.parent = scaleNode;
  const medalNodes = MEDALS.map((m) => {
    const n = group(`mark-${m.id}`, scene, scaleNode, [0, 0.3 + m.height * SCALE, 0]);
    const ring = MeshBuilder.CreateTorus(`mark-${m.id}-ring`, { diameter: 0.22, thickness: 0.05, tessellation: 24 }, scene);
    ring.material = mat(scene, { bronze: '#cd7f32', silver: '#ced4da', gold: '#fcc419' }[m.id], { emissive: 0.4 });
    ring.parent = n;
    return { m, n };
  });

  // The rocket, rebuilt from the design.
  const tilt = group('tilt', scene, pad, [0, 0.1, 0]);
  const rocket = group('rocket', scene, tilt);
  let parts = [];
  function build(s) {
    parts.forEach((p) => p.dispose());
    parts = [];
    const add = (m) => {
      m.parent = rocket;
      m.isPickable = false;
      parts.push(m);
      return m;
    };
    const body = add(MeshBuilder.CreateCylinder('r-body', { diameter: 0.3, height: 1.1, tessellation: 24 }, scene));
    body.position.y = 0.6;
    body.material = mat(scene, '#f8f9fa', { specular: 0.6 });
    for (let i = 0; i < s.fuel; i++) {
      const band = add(MeshBuilder.CreateCylinder('r-band', { diameter: 0.31, height: 0.09, tessellation: 24 }, scene));
      band.position.y = 0.28 + i * 0.16;
      band.material = mat(scene, '#4c6ef5', { emissive: 0.2 });
    }
    const win = add(MeshBuilder.CreateSphere('r-win', { diameter: 0.12 }, scene));
    win.position = V(0, 0.9, -0.14);
    win.material = mat(scene, '#74c0fc', { emissive: 0.5 });
    let nose;
    if (s.nose === 'pointy') {
      nose = add(MeshBuilder.CreateCylinder('r-nose', { diameterTop: 0, diameterBottom: 0.3, height: 0.42, tessellation: 24 }, scene));
      nose.position.y = 1.36;
    } else if (s.nose === 'round') {
      nose = add(MeshBuilder.CreateSphere('r-nose', { diameter: 0.3, segments: 16, slice: 0.5 }, scene));
      nose.position.y = 1.15;
    } else {
      nose = add(MeshBuilder.CreateCylinder('r-nose', { diameter: 0.3, height: 0.06, tessellation: 24 }, scene));
      nose.position.y = 1.18;
    }
    nose.material = mat(scene, '#fa5252');
    for (let i = 0; i < s.fins; i++) {
      const a = (i / s.fins) * Math.PI * 2;
      const fin = add(MeshBuilder.CreateBox('r-fin', { width: 0.03, height: 0.32, depth: 0.22 }, scene));
      fin.position = V(Math.cos(a) * 0.2, 0.2, Math.sin(a) * 0.2);
      fin.rotation.y = -a + Math.PI / 2;
      fin.material = mat(scene, '#fa5252');
    }
    tilt.rotation.z = (-s.angle * Math.PI) / 180;
  }

  const st = {
    items: {},
    targets: {},
    controls: { launch: pad },
    pour: new Set(),
    labels: [
      { node: rocket, dy: 1.75, text: (s) => (s.last !== null ? `${s.last} m` : 'Your rocket') },
      { node: scaleNode, dy: 4.6, text: (s) => `Best: ${s.best} m` },
      ...medalNodes.map(({ m, n }) => ({ node: n, dy: 0.2, text: () => `${m.label} ${m.height} m` })),
    ],
    home: () => null,
    sync(s) {
      rocket.position = V(0, 0, 0);
      rocket.rotation = V(0, 0, 0);
      rocket.setEnabled(true);
      build(s);
    },
    async play(events, s) {
      for (const e of events) {
        if (e.type === 'design') {
          build(s);
          await tween(scene, 0.3, (t) => rocket.scaling.setAll(1 + Math.sin(t * Math.PI) * 0.12));
        }
        if (e.type === 'launch') {
          const top = 0.3 + e.height * SCALE;
          const target0 = camera.target.clone();
          const beta0 = camera.beta;
          // Exhaust puffs while it climbs.
          let flying = true;
          const exhaust = (async () => {
            while (flying) {
              const p = rocket.getAbsolutePosition();
              blobs(scene, root, p, Math.random() < 0.5 ? '#ffa94d' : '#ffe066', { n: 3, up: -0.4, spread: 0.2, size: 0.14, seconds: 0.6 });
              await sleep(scene, 0.06);
              if (scene.__instant) break;
            }
          })();
          await tween(scene, 1.8, (t) => {
            rocket.position.y = top * t;
            rocket.rotation.y = t * 6;
            if (e.wobble) rocket.rotation.z = Math.sin(t * 30) * 0.35 * t;
            const follow = Math.max(target0.y, rocket.getAbsolutePosition().y - 0.6);
            camera.target.y = follow;
            camera.beta = beta0 + (follow - target0.y) * 0.05;
          }, 'out');
          flying = false;
          await exhaust;
          if (e.medal) {
            const n = medalNodes.find((x) => x.m.id === e.medal).n;
            await tween(scene, 0.6, (t) => n.scaling.setAll(1 + Math.sin(t * Math.PI) * 1.2));
          }
          await sleep(scene, 0.8);
          await tween(scene, 1.0, (t) => {
            rocket.position.y = top * (1 - t);
            camera.target.y = target0.y + (camera.target.y - target0.y) * (1 - t);
            camera.beta = beta0 + (camera.beta - beta0) * (1 - t);
          }, 'inOut');
          camera.target = target0;
          camera.beta = beta0;
          st.sync(s);
        }
      }
    },
  };
  return st;
}

export const FUN_STATIONS = {
  'potion-mixer': potionMixer,
  'rocket-launch': rocketLaunch,
};
