// Stations for the three experiments added in v0.2: Ice, Water, Steam;
// Light It Up (circuits); Who Eats Whom? (food chains).
// Same contract as stations.js.
import { MeshBuilder, Vector3 } from './babylon.js';
import { mat, liveMat, group, beaker, tween, lerpColour, sleep } from './kit.js';
import { CONDUCTORS, ORGANISMS, CHAINS, phaseAt } from '../logic/experiments.js';

const V = (x, y, z) => new Vector3(x, y, z);

function placeAll(st, state) {
  for (const [id, node] of Object.entries(st.items)) {
    const h = st.home(id, state);
    node.setEnabled(!!h);
    if (h) {
      node.position = V(...h);
      node.rotation = V(0, 0, 0);
    }
  }
}

function rise(scene, root, from, colour, { n = 12, height = 0.9, spread = 0.3, size = 0.08, seconds = 1.2, alpha = 0.6 } = {}) {
  const jobs = [];
  for (let i = 0; i < n; i++) {
    const p = MeshBuilder.CreateSphere('puff', { diameter: size * (0.6 + Math.random()), segments: 6 }, scene);
    p.material = mat(scene, colour, { alpha, emissive: 0.5 });
    p.isPickable = false;
    p.parent = root;
    const a = from.add(V((Math.random() - 0.5) * spread, 0, (Math.random() - 0.5) * spread));
    p.position = a.clone();
    p.setEnabled(false);
    jobs.push(sleep(scene, Math.random() * seconds * 0.5).then(() => {
      p.setEnabled(true);
      return tween(scene, seconds * 0.6, (t) => {
        p.position = a.add(V(Math.sin(t * 6 + i) * 0.05, t * height, 0));
        p.scaling.setAll(1 + t);
        p.visibility = 1 - t;
      }, 'linear');
    }).then(() => p.dispose()));
  }
  return Promise.all(jobs);
}

// ===================================================================== Ice, Water, Steam
function statesOfMatter(scene, root, ctx, state) {
  const cooling = state.lv === 3;
  const plate = group('plate', scene, root, [0, 0, 0.4]);
  const body = MeshBuilder.CreateBox('plate-body', { width: 1.1, height: 0.16, depth: 1.1 }, scene);
  body.position.y = 0.08;
  body.material = mat(scene, cooling ? '#4dabf7' : '#495057');
  body.parent = plate;
  const coil = MeshBuilder.CreateTorus('coil', { diameter: 0.7, thickness: 0.05, tessellation: 32 }, scene);
  coil.position.y = 0.17;
  coil.material = liveMat(scene, cooling ? '#d0ebff' : '#5c5f66');
  coil.parent = plate;
  const knob = MeshBuilder.CreateCylinder('knob', { diameter: 0.14, height: 0.08 }, scene);
  knob.rotation.x = Math.PI / 2;
  knob.position = V(0.35, 0.08, -0.58);
  knob.material = mat(scene, '#f03e3e');
  knob.parent = plate;

  const H = 0.9;
  const glass = beaker(scene, root, 'beaker', { pos: [0, 0.18, 0.4], r: 0.42, h: H, liquid: '#74c0fc' });
  const ice = group('ice', scene, glass.node);
  const cubes = [];
  for (const [x, z, r] of [[-0.14, -0.1, 0.3], [0.15, 0.05, -0.2], [-0.02, 0.17, 0.6], [0.05, -0.05, 0.1]]) {
    const c = MeshBuilder.CreateBox('cube', { size: 0.2 }, scene);
    c.position = V(x, 0.12 + (cubes.length > 2 ? 0.18 : 0), z);
    c.rotation.y = r;
    c.material = mat(scene, '#e7f5ff', { alpha: 0.85, specular: 1 });
    c.parent = ice;
    cubes.push(c);
  }
  const block = MeshBuilder.CreateCylinder('iceblock', { diameter: 0.78, height: 1, tessellation: 32 }, scene);
  block.material = mat(scene, '#e7f5ff', { alpha: 0.8, specular: 1 });
  block.parent = glass.node;
  // Dotted line marking where the water was before freezing (level 3).
  const waterLine = group('waterline', scene, glass.node);
  for (let i = 0; i < 16; i++) {
    const d = MeshBuilder.CreateBox('dash', { width: 0.07, height: 0.012, depth: 0.012 }, scene);
    const a = (i / 16) * Math.PI * 2;
    d.position = V(Math.cos(a) * 0.43, 0.55 * H * 0.9 + 0.01, Math.sin(a) * 0.43);
    d.rotation.y = -a + Math.PI / 2;
    d.material = mat(scene, '#212529');
    d.parent = waterLine;
  }
  waterLine.setEnabled(cooling);

  const thermo = group('thermo', scene, root, [1.15, 0, 0.4]);
  const tube = MeshBuilder.CreateCylinder('thermo-tube', { diameter: 0.12, height: 1.5 }, scene);
  tube.position.y = 0.75;
  tube.material = mat(scene, '#ffffff', { alpha: 0.5, specular: 1 });
  tube.parent = thermo;
  const bulbM = MeshBuilder.CreateSphere('thermo-bulb', { diameter: 0.2 }, scene);
  bulbM.position.y = 0.06;
  bulbM.material = mat(scene, '#f03e3e', { emissive: 0.3 });
  bulbM.parent = thermo;
  const column = MeshBuilder.CreateCylinder('thermo-col', { diameter: 0.06, height: 1 }, scene);
  column.material = bulbM.material;
  column.parent = thermo;
  const setThermo = (t) => {
    const h = 0.12 + ((t + 20) / 130) * 1.25;
    column.scaling.y = h;
    column.position.y = h / 2 + 0.06;
  };

  const lid = group('lid', scene, root);
  const lidM = MeshBuilder.CreateCylinder('lid-m', { diameter: 0.95, height: 0.05, tessellation: 32 }, scene);
  lidM.material = mat(scene, '#a5d8ff', { alpha: 0.75, specular: 1 });
  lidM.position.y = 0.025;
  lidM.parent = lid;
  const handle = MeshBuilder.CreateSphere('lid-knob', { diameter: 0.12 }, scene);
  handle.position.y = 0.08;
  handle.material = mat(scene, '#1c7ed6');
  handle.parent = lid;
  const drops = group('drops', scene, lid);
  for (let i = 0; i < 14; i++) {
    const d = MeshBuilder.CreateSphere('drop', { diameter: 0.05 + Math.random() * 0.03, segments: 6 }, scene);
    const a = Math.random() * Math.PI * 2;
    const r = Math.random() * 0.38;
    d.position = V(Math.cos(a) * r, -0.02, Math.sin(a) * r);
    d.scaling.y = 1.3;
    d.material = mat(scene, '#4dabf7', { alpha: 0.85, emissive: 0.3 });
    d.parent = drops;
  }

  let steaming = false;
  let steamTimer = 0;
  scene.onBeforeRenderObservable.add(() => {
    if (!steaming || root.isDisposed()) return;
    steamTimer += scene.getEngine().getDeltaTime() / 1000;
    if (steamTimer > 0.35) {
      steamTimer = 0;
      rise(scene, root, V(0, 0.18 + H * 0.5, 0.4), '#f1f3f5', { n: 2, height: 1.0, size: 0.14, seconds: 1.6, alpha: 0.5 });
    }
  });

  function draw(t, s) {
    const ph = phaseAt(t);
    setThermo(t);
    const hot = cooling ? 0 : Math.max(0, Math.min(1, (t + 10) / 110));
    lerpColour(coil.material, cooling ? '#d0ebff' : '#5c5f66', cooling ? '#d0ebff' : '#ff6b6b', hot);
    coil.material.emissiveColor = coil.material.diffuseColor.scale(hot * 0.8);
    if (cooling) {
      // Water at 20 °C cooling down; frozen ice stands higher than the water was.
      ice.setEnabled(false);
      block.setEnabled(ph === 'solid' || ph === 'mixed');
      const frozen = ph === 'solid';
      glass.setLevel(frozen ? 0 : 0.55);
      if (block.isEnabled()) {
        const lvl = frozen ? 0.62 : 0.08;
        block.scaling.y = lvl * H * 0.9;
        block.position.y = frozen ? (lvl * H * 0.9) / 2 + 0.01 : 0.55 * H * 0.9 - 0.02;
      }
    } else {
      block.setEnabled(false);
      ice.setEnabled(ph === 'solid' || ph === 'mixed');
      cubes.forEach((c) => c.scaling.setAll(ph === 'mixed' ? 0.6 : 1));
      glass.setLevel(ph === 'solid' ? 0 : ph === 'mixed' ? 0.3 : ph === 'gas' ? 0.48 : 0.55);
    }
    steaming = ph === 'gas' && !s.lid;
  }

  const st = {
    items: cooling ? {} : { lid },
    targets: cooling ? {} : { beaker: glass.node },
    controls: {},
    pour: new Set(),
    labels: [
      { node: thermo, dy: 1.75, text: (s) => `${s.temp < 0 ? '−' + Math.abs(s.temp) : s.temp} °C` },
      { node: glass.node, dy: 1.15, text: (s) => ({ solid: 'Solid ice', mixed: cooling ? 'Freezing' : 'Melting', liquid: 'Liquid water', gas: 'Boiling: steam!' })[phaseAt(s.temp)] },
      { node: plate, dy: -0.1, text: () => (cooling ? 'Freezer plate' : 'Hot plate') },
      ...(cooling ? [] : [{ node: lid, dy: 0.35, text: (s) => (s.lid ? '' : 'Cold lid') }]),
    ],
    home(id, s) {
      if (id !== 'lid') return null;
      return s.lid ? [0, 0.18 + H + 0.02, 0.4] : [-2.2, 0, -0.8];
    },
    sync(s) {
      placeAll(st, s);
      drops.setEnabled(!!s.lid);
      draw(s.temp, s);
    },
    async play(events, s) {
      for (const e of events) {
        if (e.type === 'temp') {
          const from = column.scaling.y;
          const prev = cooling ? [20, 10, 0, -10][[20, 10, 0, -10].indexOf(e.temp) - 1] : [-10, 0, 20, 60, 100][[-10, 0, 20, 60, 100].indexOf(e.temp) - 1];
          await tween(scene, 0.8, (k) => {
            const t = prev + (e.temp - prev) * k;
            setThermo(t);
            lerpColour(coil.material, '#5c5f66', cooling ? '#d0ebff' : '#ff6b6b', cooling ? 0 : Math.max(0, Math.min(1, (t + 10) / 110)));
          }, 'inOut');
          void from;
          draw(e.temp, s);
          if (e.temp === 60) await rise(scene, root, V(0, 0.22, 0.4), '#ffffff', { n: 10, height: 0.3, size: 0.05, seconds: 1 });
          if (e.temp === 100) await rise(scene, root, V(0, 0.18 + H * 0.5, 0.4), '#f1f3f5', { n: 14, height: 1.1, size: 0.14, seconds: 1.6, alpha: 0.5 });
        }
        if (e.type === 'lid') {
          steaming = false;
          drops.setEnabled(true);
          drops.getChildMeshes().forEach((d) => d.scaling.setAll(0.01));
          await tween(scene, 1.0, (k) => drops.getChildMeshes().forEach((d) => d.scaling.set(k, k * 1.3, k)), 'out');
        }
      }
    },
  };
  return st;
}

// ===================================================================== Light It Up
function circuits(scene, root, ctx, state) {
  const lv = state.lv;
  const board = MeshBuilder.CreateBox('board', { width: 3.4, height: 0.1, depth: 1.7 }, scene);
  board.position = V(0, 0.05, 0.35);
  board.material = mat(scene, '#d9a066');
  board.parent = root;

  // Loop corners (y on top of the board).
  const Y = 0.14;
  const BAT = V(-1.25, Y, 0.95);
  const BULB = V(1.25, Y, 0.95);
  const G1 = V(-0.55, Y, -0.25);
  const G2 = V(0.55, Y, -0.25);
  const GAP = 0.22; // half-length of a gap

  const wireMat = mat(scene, '#e8590c', { specular: 0.6 });
  const seg = (pts, name) => {
    const t = MeshBuilder.CreateTube(name, { path: pts, radius: 0.035, tessellation: 10 }, scene);
    t.material = wireMat;
    t.parent = root;
    t.isPickable = false;
    return t;
  };
  // battery → top edge (switch) → bulb → down → gap 2 → gap 1 → up to battery
  seg([V(-0.95, Y, 0.95), V(-0.25, Y, 0.95)], 'w-top-left');
  seg([V(0.25, Y, 0.95), V(1.05, Y, 0.95)], 'w-top-right');
  seg([V(1.25, Y, 0.8), V(1.25, Y, -0.25), V(G2.x + GAP, Y, -0.25)], 'w-right');
  seg([V(G2.x - GAP, Y, -0.25), V(G1.x + GAP, Y, -0.25)], 'w-bottom');
  seg([V(G1.x - GAP, Y, -0.25), V(-1.25, Y, -0.25), V(-1.25, Y, 0.75)], 'w-left');
  // Second-bulb holder sits on the right-hand wire (level 3).
  const socket2Pos = V(1.25, Y, 0.3);

  const post = (p) => {
    const m = MeshBuilder.CreateCylinder('post', { diameter: 0.1, height: 0.12 }, scene);
    m.position = p.add(V(0, 0.02, 0));
    m.material = mat(scene, '#adb5bd', { specular: 1 });
    m.parent = root;
  };
  const gaps = {};
  const fills = {};
  for (const [id, c] of [['gap1', G1], ['gap2', G2]]) {
    post(c.add(V(-GAP, 0, 0)));
    post(c.add(V(GAP, 0, 0)));
    const g = group(id, scene, root, [c.x, Y, c.z]);
    const pad = MeshBuilder.CreateBox(`${id}-pad`, { width: GAP * 2, height: 0.02, depth: 0.3 }, scene);
    pad.material = mat(scene, '#fff3bf', { alpha: 0.6 });
    pad.parent = g;
    gaps[id] = g;
    const f = MeshBuilder.CreateCylinder(`${id}-fill`, { diameter: 0.07, height: GAP * 2 }, scene);
    f.rotation.z = Math.PI / 2;
    f.position = V(c.x, Y + 0.03, c.z);
    f.material = wireMat;
    f.parent = root;
    fills[id] = f;
  }

  // Battery.
  const bat = group('battery', scene, root, [BAT.x, Y, BAT.z]);
  const cell = MeshBuilder.CreateCylinder('cell', { diameter: 0.34, height: 0.7 }, scene);
  cell.rotation.z = Math.PI / 2;
  cell.position.y = 0.17;
  cell.material = mat(scene, '#212529', { specular: 0.6 });
  cell.parent = bat;
  const cap = MeshBuilder.CreateCylinder('cell-cap', { diameter: 0.35, height: 0.18 }, scene);
  cap.rotation.z = Math.PI / 2;
  cap.position = V(0.27, 0.17, 0);
  cap.material = mat(scene, '#e67700', { specular: 0.6 });
  cap.parent = bat;

  // Bulbs.
  function makeBulb(name, pos) {
    const n = group(name, scene, root, [pos.x, Y, pos.z]);
    const base = MeshBuilder.CreateCylinder(`${name}-base`, { diameter: 0.26, height: 0.16 }, scene);
    base.position.y = 0.08;
    base.material = mat(scene, '#868e96', { specular: 0.8 });
    base.parent = n;
    const glassM = MeshBuilder.CreateSphere(`${name}-glass`, { diameter: 0.34, segments: 16 }, scene);
    glassM.position.y = 0.32;
    const gm = liveMat(scene, '#fff9db', { alpha: 0.75 });
    glassM.material = gm;
    glassM.parent = n;
    const halo = MeshBuilder.CreateSphere(`${name}-halo`, { diameter: 0.8, segments: 12 }, scene);
    halo.position.y = 0.32;
    halo.material = liveMat(scene, '#ffe066', { alpha: 0 });
    halo.isPickable = false;
    halo.parent = n;
    return {
      node: n,
      set(level) {
        gm.emissiveColor = gm.diffuseColor.scale(0).add(new (gm.diffuseColor.constructor)(1, 0.85, 0.3).scale(level));
        halo.material.alpha = 0.35 * level;
        halo.scaling.setAll(0.6 + 0.6 * level);
      },
    };
  }
  const bulb1 = makeBulb('bulb1', BULB);
  const holder2 = group('socket2', scene, root, [socket2Pos.x, Y, socket2Pos.z]);
  const holderBase = MeshBuilder.CreateCylinder('holder2', { diameter: 0.26, height: 0.16 }, scene);
  holderBase.position.y = 0.08;
  holderBase.material = mat(scene, '#868e96', { specular: 0.8 });
  holderBase.parent = holder2;
  holder2.setEnabled(lv === 3);

  // Switch.
  const sw = group('switch', scene, root, [0, Y, 0.95]);
  const swBase = MeshBuilder.CreateBox('sw-base', { width: 0.5, height: 0.06, depth: 0.3 }, scene);
  swBase.position.y = 0.03;
  swBase.material = mat(scene, '#343a40');
  swBase.parent = sw;
  const leverPivot = group('lever', scene, sw, [-0.22, 0.08, 0]);
  const lever = MeshBuilder.CreateBox('lever-m', { width: 0.46, height: 0.04, depth: 0.08 }, scene);
  lever.position.x = 0.23;
  lever.material = mat(scene, '#ced4da', { specular: 1 });
  lever.parent = leverPivot;
  const setSwitch = (closed) => { leverPivot.rotation.z = closed ? 0 : 0.7; };

  // Items.
  const items = {};
  const homes = {};
  const make = {
    wire() {
      const n = group('wire', scene, root);
      const m = MeshBuilder.CreateCylinder('wire-m', { diameter: 0.07, height: 0.5 }, scene);
      m.rotation.z = Math.PI / 2;
      m.position.y = 0.04;
      m.material = wireMat;
      m.parent = n;
      return n;
    },
    bulb() {
      const n = group('bulb-item', scene, root);
      const g = MeshBuilder.CreateSphere('bulb-item-glass', { diameter: 0.34, segments: 16 }, scene);
      g.position.y = 0.32;
      g.material = mat(scene, '#fff9db', { alpha: 0.75 });
      g.parent = n;
      const b = MeshBuilder.CreateCylinder('bulb-item-base', { diameter: 0.2, height: 0.16 }, scene);
      b.position.y = 0.1;
      b.material = mat(scene, '#868e96', { specular: 0.8 });
      b.parent = n;
      return n;
    },
    spoon() {
      const n = group('spoon', scene, root);
      const h = MeshBuilder.CreateCylinder('spoon-h', { diameter: 0.04, height: 0.4 }, scene);
      h.rotation.z = Math.PI / 2;
      h.position = V(-0.08, 0.03, 0);
      h.material = mat(scene, '#ced4da', { specular: 1 });
      h.parent = n;
      const b = MeshBuilder.CreateSphere('spoon-b', { diameter: 0.16 }, scene);
      b.scaling = V(1, 0.3, 0.75);
      b.position = V(0.16, 0.03, 0);
      b.material = h.material;
      b.parent = n;
      return n;
    },
    ruler() {
      const n = group('ruler', scene, root);
      const m = MeshBuilder.CreateBox('ruler-m', { width: 0.5, height: 0.02, depth: 0.1 }, scene);
      m.position.y = 0.01;
      m.material = mat(scene, '#74c0fc', { alpha: 0.8 });
      m.parent = n;
      return n;
    },
    foil() {
      const n = group('foil', scene, root);
      const m = MeshBuilder.CreateIcoSphere('foil-m', { radius: 0.12, subdivisions: 1 }, scene);
      m.position.y = 0.12;
      m.material = mat(scene, '#e9eef3', { specular: 1 });
      m.parent = n;
      return n;
    },
    eraser() {
      const n = group('eraser', scene, root);
      const m = MeshBuilder.CreateBox('rub', { width: 0.28, height: 0.1, depth: 0.15 }, scene);
      m.position.y = 0.05;
      m.material = mat(scene, '#ff8fab');
      m.parent = n;
      return n;
    },
    coin() {
      const n = group('coin', scene, root);
      const m = MeshBuilder.CreateCylinder('coin-m', { diameter: 0.22, height: 0.03, tessellation: 24 }, scene);
      m.position.y = 0.015;
      m.material = mat(scene, '#d9773a', { specular: 1 });
      m.parent = n;
      return n;
    },
    stick() {
      const n = group('stick', scene, root);
      const m = MeshBuilder.CreateCylinder('stick-m', { diameter: 0.05, height: 0.5 }, scene);
      m.rotation.z = Math.PI / 2;
      m.position.y = 0.03;
      m.material = mat(scene, '#a9743b');
      m.parent = n;
      return n;
    },
  };
  const ids = lv === 2 ? Object.keys(CONDUCTORS) : lv === 3 ? ['wire', 'bulb'] : ['wire'];
  ids.forEach((id, i) => {
    items[id] = make[id]();
    homes[id] = lv === 2 ? [-2.5 + i * 1.0, 0, -1.05] : [-2.4 + i * 4.8, 0, -1.0];
  });
  // Results mats for the conductor test.
  const mats = {};
  if (lv === 2) {
    for (const [id, x, colour] of [['yes', -2.75, '#8ce99a'], ['no', 2.75, '#ffa8a8']]) {
      const m = MeshBuilder.CreateBox(`mat-${id}`, { width: 0.6, height: 0.02, depth: 1.6 }, scene);
      m.position = V(x, 0.01, 0.35);
      m.material = mat(scene, colour);
      m.parent = root;
      mats[id] = m;
    }
  }

  const st = {
    items,
    targets: lv === 3 ? { ...gaps, socket2: holder2 } : gaps,
    controls: lv === 2 ? {} : { switch: sw },
    pour: new Set(),
    labels: [
      { node: bat, dy: 0.55, text: () => 'Battery' },
      { node: bulb1.node, dy: 0.7, text: () => 'Bulb' },
      { node: sw, dy: 0.35, text: (s) => (s.on ? 'Switch: closed' : 'Switch: open') },
      { node: gaps.gap1, dy: 0.3, text: (s) => (s.lv === 2 ? 'Test gap' : s.gaps.gap1 ? '' : 'Gap 1') },
      { node: gaps.gap2, dy: 0.3, text: (s) => (s.lv === 2 || s.gaps.gap2 ? '' : 'Gap 2') },
      ...(lv === 3 ? [{ node: holder2, dy: 0.45, text: (s) => (s.bulb2 ? 'Bulb 2' : 'Empty holder') }] : []),
      ...(lv === 2 ? [{ node: mats.yes, dy: 0.15, text: () => 'Conductors' }, { node: mats.no, dy: 0.15, text: () => 'Insulators' }] : []),
      ...ids.filter((id) => id !== 'wire' && id !== 'bulb').map((id) => ({ node: items[id], dy: 0.35, text: (s) => (id in s.tested ? '' : CONDUCTORS[id].label) })),
      ...(ids.includes('wire') ? [{ node: items.wire, dy: 0.3, text: () => 'Wire' }] : []),
      ...(ids.includes('bulb') ? [{ node: items.bulb, dy: 0.7, text: (s) => (s.bulb2 ? '' : 'Second bulb') }] : []),
    ],
    home(id, s) {
      if (id === 'wire') return s.gaps.gap1 && s.gaps.gap2 ? null : homes.wire;
      if (id === 'bulb') return s.bulb2 ? [socket2Pos.x, Y, socket2Pos.z] : homes.bulb;
      if (!(id in s.tested)) return homes[id];
      const same = Object.keys(s.tested).filter((k) => s.tested[k] === s.tested[id]);
      const k = same.indexOf(id);
      return [s.tested[id] ? -2.75 : 2.75, 0.02, 0.85 - k * 0.5];
    },
    sync(s) {
      placeAll(st, s);
      fills.gap1.setEnabled(!!s.gaps.gap1 && s.lv !== 2);
      fills.gap2.setEnabled(!!s.gaps.gap2);
      setSwitch(s.on);
      bulb1.set(s.on && s.gaps.gap1 && s.gaps.gap2 && s.lv !== 2 ? (s.bulb2 ? 0.45 : 1) : 0);
      if (lv === 3) {
        if (!st._bulb2) st._bulb2 = makeBulb('bulb2-lit', socket2Pos);
        st._bulb2.node.setEnabled(!!s.bulb2);
        st._bulb2.set(s.bulb2 ? 0.45 : 0);
        items.bulb.setEnabled(!s.bulb2);
      }
    },
    async play(events, s) {
      for (const e of events) {
        if (e.type === 'gap') {
          const f = fills[e.gap];
          f.setEnabled(true);
          await tween(scene, 0.3, (k) => f.scaling.set(1, k, 1));
        }
        if (e.type === 'light') {
          if (e.bulb2) st.sync(s);
          if (!e.bulb2) await tween(scene, 0.25, (k) => { leverPivot.rotation.z = 0.7 * (1 - k); });
          await tween(scene, 0.6, (k) => {
            bulb1.set(e.bulb2 ? 1 - 0.55 * k : k);
            if (e.bulb2) st._bulb2.set(0.45 * k);
          });
        }
        if (e.type === 'test') {
          // The object sits in the gap for a moment, lighting the bulb or not.
          const n = items[e.item];
          n.position = V(G1.x, Y + 0.02, G1.z);
          if (e.conducts) {
            await tween(scene, 0.3, (k) => bulb1.set(k));
            await sleep(scene, 0.7);
            await tween(scene, 0.3, (k) => bulb1.set(1 - k));
          } else {
            await sleep(scene, 1.0);
          }
        }
      }
    },
  };
  return st;
}

// ===================================================================== Food chain
function foodChain(scene, root, ctx, state) {
  const lv = state.lv;
  const ground = { 1: '#8ce99a', 2: '#4dabf7', 3: '#69a65a' }[lv];
  const mat0 = MeshBuilder.CreateBox('mat', { width: 5.6, height: 0.05, depth: 1.3 }, scene);
  mat0.position = V(0, 0.025, 0.6);
  mat0.material = mat(scene, ground);
  mat0.parent = root;
  const SLOT_X = [-2.1, -0.7, 0.7, 2.1];
  const slots = {};
  SLOT_X.forEach((x, k) => {
    const g = group(`slot${k + 1}`, scene, root, [x, 0.05, 0.6]);
    const ring = MeshBuilder.CreateTorus(`ring${k}`, { diameter: 0.85, thickness: 0.05, tessellation: 40 }, scene);
    ring.material = mat(scene, '#ffffff', { emissive: 0.3 });
    ring.parent = g;
    const pad = MeshBuilder.CreateCylinder(`pad${k}`, { diameter: 0.8, height: 0.01, tessellation: 40 }, scene);
    pad.material = mat(scene, '#ffffff', { alpha: 0.25 });
    pad.parent = g;
    slots[`slot${k + 1}`] = g;
  });
  const arrows = SLOT_X.slice(0, 3).map((x, k) => {
    const g = group(`arrow${k}`, scene, root, [x + 0.7, 0.12, 0.6]);
    const am = liveMat(scene, '#ffffff', { emissive: 0.2 });
    const shaft = MeshBuilder.CreateCylinder('shaft', { diameter: 0.06, height: 0.3 }, scene);
    shaft.rotation.z = Math.PI / 2;
    shaft.position.x = -0.06;
    shaft.material = am;
    shaft.parent = g;
    const head = MeshBuilder.CreateCylinder('head', { diameterTop: 0, diameterBottom: 0.16, height: 0.16 }, scene);
    head.rotation.z = -Math.PI / 2;
    head.position.x = 0.14;
    head.material = am;
    head.parent = g;
    return { g, am };
  });

  const sph = (name, d, colour, pos, parent, scale) => {
    const m = MeshBuilder.CreateSphere(name, { diameter: d, segments: 12 }, scene);
    m.position = V(...pos);
    if (scale) m.scaling = V(...scale);
    m.material = mat(scene, colour, colour === '#ffd43b' ? { emissive: 0.8 } : {});
    m.parent = parent;
    return m;
  };
  const cone = (name, d, h, colour, pos, rot, parent) => {
    const m = MeshBuilder.CreateCylinder(name, { diameterTop: 0, diameterBottom: d, height: h, tessellation: 12 }, scene);
    m.position = V(...pos);
    if (rot) m.rotation = V(...rot);
    m.material = mat(scene, colour);
    m.parent = parent;
    return m;
  };
  const LOOKS = {
    sun(n) {
      sph('sun', 0.42, '#ffd43b', [0, 0.35, 0], n);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const r = MeshBuilder.CreateBox('ray', { width: 0.05, height: 0.14, depth: 0.03 }, scene);
        r.position = V(Math.cos(a) * 0.3, 0.35 + Math.sin(a) * 0.3, 0);
        r.rotation.z = a - Math.PI / 2;
        r.material = mat(scene, '#ffd43b', { emissive: 0.8 });
        r.parent = n;
      }
    },
    plant(n) {
      for (let i = 0; i < 7; i++) cone('blade', 0.07, 0.3 + (i % 3) * 0.08, '#2f9e44', [Math.cos(i * 2.3) * 0.15, 0.18, Math.sin(i * 2.3) * 0.12], [Math.cos(i) * 0.25, 0, Math.sin(i) * 0.25], n);
    },
    leaves(n) {
      const twig = MeshBuilder.CreateCylinder('twig', { diameter: 0.04, height: 0.45 }, scene);
      twig.rotation.z = 0.5;
      twig.position.y = 0.2;
      twig.material = mat(scene, '#8b5e34');
      twig.parent = n;
      for (const [x, y, r] of [[-0.12, 0.3, 0.4], [0.06, 0.18, -0.3], [0.1, 0.38, 0.1]]) sph('leaf', 0.24, '#37b24d', [x, y, 0], n, [1, 0.25, 0.6]).rotation.z = r;
    },
    algae(n) {
      for (let i = 0; i < 9; i++) sph('alga', 0.1, i % 2 ? '#20c997' : '#38d9a9', [Math.cos(i * 2.1) * 0.15, 0.08 + (i % 3) * 0.07, Math.sin(i * 2.1) * 0.12], n);
    },
    rabbit(n) {
      sph('body', 0.32, '#adb5bd', [0, 0.18, 0], n, [1.2, 1, 0.9]);
      sph('head', 0.2, '#adb5bd', [0.2, 0.32, 0], n);
      for (const z of [-0.04, 0.04]) {
        const ear = MeshBuilder.CreateCylinder('ear', { diameter: 0.05, height: 0.2 }, scene);
        ear.position = V(0.2, 0.5, z);
        ear.scaling.z = 0.5;
        ear.material = mat(scene, '#ced4da');
        ear.parent = n;
      }
      sph('tail', 0.1, '#ffffff', [-0.2, 0.2, 0], n);
    },
    fox(n) {
      sph('body', 0.32, '#f76707', [0, 0.2, 0], n, [1.5, 0.9, 0.8]);
      cone('snout', 0.2, 0.28, '#f76707', [0.33, 0.3, 0], [0, 0, -Math.PI / 2], n);
      for (const z of [-0.06, 0.06]) cone('ear', 0.08, 0.12, '#e8590c', [0.25, 0.43, z], null, n);
      cone('tail', 0.14, 0.4, '#f76707', [-0.38, 0.22, 0], [0, 0, Math.PI / 2 + 0.4], n);
      sph('tip', 0.08, '#ffffff', [-0.56, 0.3, 0], n);
    },
    fish(n) {
      sph('body', 0.26, '#ff922b', [0, 0.2, 0], n, [1.4, 0.8, 0.5]);
      cone('tail', 0.2, 0.18, '#ff922b', [-0.25, 0.2, 0], [0, 0, -Math.PI / 2], n).scaling.z = 0.3;
      sph('eye', 0.05, '#212529', [0.12, 0.23, 0.06], n);
    },
    shark(n) {
      sph('body', 0.34, '#868e96', [0, 0.22, 0], n, [2.0, 0.8, 0.7]);
      cone('fin', 0.18, 0.22, '#868e96', [0, 0.42, 0], null, n).scaling.z = 0.25;
      cone('tail', 0.26, 0.22, '#868e96', [-0.42, 0.24, 0], [0, 0, -Math.PI / 2], n).scaling.z = 0.25;
      sph('eye', 0.05, '#212529', [0.24, 0.27, 0.1], n);
    },
    caterpillar(n) {
      for (let i = 0; i < 5; i++) sph('seg', 0.13, i === 4 ? '#2b8a3e' : '#69db7c', [-0.24 + i * 0.12, 0.08 + (i % 2) * 0.03, 0], n);
    },
    bird(n) {
      sph('body', 0.28, '#339af0', [0, 0.24, 0], n, [1.2, 1, 0.9]);
      sph('head', 0.18, '#339af0', [0.18, 0.38, 0], n);
      cone('beak', 0.06, 0.12, '#f59f00', [0.3, 0.38, 0], [0, 0, -Math.PI / 2], n);
      for (const z of [-0.14, 0.14]) sph('wing', 0.2, '#1c7ed6', [-0.02, 0.27, z], n, [1.2, 0.3, 0.6]);
    },
  };

  const chain = CHAINS[lv];
  const items = {};
  for (const id of chain) {
    const n = group(id, scene, root);
    LOOKS[ORGANISMS[id].look](n);
    items[id] = n;
  }
  const homeOf = (s, id) => [-2.25 + s.order.indexOf(id) * 1.5, 0, -0.85];

  const st = {
    items,
    targets: slots,
    controls: {},
    pour: new Set(),
    labels: [
      ...SLOT_X.map((x, k) => ({ node: slots[`slot${k + 1}`], dy: 0.62, text: (s) => (s.slots[k] ? '' : `Box ${k + 1}`) })),
      ...chain.map((id) => ({ node: items[id], dy: 0.75, text: () => ORGANISMS[id].label })),
    ],
    home(id, s) {
      const k = s.slots.indexOf(id);
      return k >= 0 ? [SLOT_X[k], 0.06, 0.6] : homeOf(s, id);
    },
    sync(s) {
      placeAll(st, s);
      arrows.forEach((a, k) => {
        const on = s.slots[k] && s.slots[k + 1];
        lerpColour(a.am, '#ffffff', on ? '#fab005' : '#ffffff', 1);
        a.am.emissiveColor = a.am.diffuseColor.scale(on ? 0.6 : 0.2);
      });
    },
    async play(events, s) {
      for (const e of events) {
        if (e.type === 'place') {
          await sleep(scene, 0.45);
          st.sync(s);
        }
        if (e.type === 'chain-done') {
          for (const a of arrows) {
            await tween(scene, 0.25, (k) => a.g.scaling.setAll(1 + Math.sin(k * Math.PI) * 0.5));
          }
        }
      }
    },
  };
  return st;
}

export const NEW_STATIONS = {
  'states-of-matter': statesOfMatter,
  circuits,
  'food-chain': foodChain,
};
