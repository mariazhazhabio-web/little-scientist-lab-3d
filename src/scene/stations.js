// The experiment stations (one builder per experiment, built for the level in `state`). Each builder returns:
//   items    { id: node }  things you pick up (drag or tap-to-select)
//   targets  { id: node }  places you drop things on
//   controls { id: node }  things you tap (sun, ball, pots at the end)
//   pour     Set of item ids that tilt when used
//   labels   [{ node, text(state), dy }]
//   home(id, state) -> [x,y,z] | null   where an item rests for this state (null = hidden)
//   sync(state)           snap every visual to the state (used on load/resume)
//   play(events, state)   animate what just happened (returns a promise)
import { MeshBuilder, Vector3, Path3D } from './babylon.js';
import { mat, liveMat, group, beaker, bottle, tween, lerpColour, sleep } from './kit.js';
import { NEW_STATIONS } from './stations-new.js';
import { COLOURS, LIQUIDS, FLOATERS, MAGNET_SETS, POTS, settle, plantAt, ccTests, DENSITY_OBJECTS, LOGIC, CYCLE, SNOW_CYCLE } from '../logic/experiments.js';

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

function bubbles(scene, root, at, colour, n = 14, rise = 0.6) {
  const jobs = [];
  for (let i = 0; i < n; i++) {
    const b = MeshBuilder.CreateSphere('bubble', { diameter: 0.04 + Math.random() * 0.05, segments: 6 }, scene);
    b.material = mat(scene, colour, { alpha: 0.75, emissive: 0.5 });
    b.isPickable = false;
    b.parent = root;
    const start = at.add(V((Math.random() - 0.5) * 0.4, 0, (Math.random() - 0.5) * 0.3));
    b.position = start.clone();
    const delay = Math.random() * 0.5;
    jobs.push(
      sleep(scene, delay)
        .then(() => tween(scene, 0.7 + Math.random() * 0.4, (t) => {
          b.position = start.add(V(Math.sin(t * 9 + i) * 0.03, t * rise, 0));
          b.scaling.setAll(1 - t * 0.6);
        }, 'linear'))
        .then(() => b.dispose()),
    );
  }
  return Promise.all(jobs);
}

// ===================================================================== 1
function colourChange(scene, root, ctx, state) {
  const cupX = [-1.25, 0, 1.25];
  const cups = cupX.map((x, i) => beaker(scene, root, `cup${i + 1}`, { pos: [x, 0, 0.45], r: 0.36, h: 0.75 }));
  const tests = ccTests(state);
  const BOTTLE_COLOUR = { vinegar: '#f6f0d8', water: '#9fd2ff', soda: '#ffffff', lemon: '#ffe066', sugar: '#f8f9fa', soap: '#c5f6fa', bottleA: '#adb5bd', bottleB: '#adb5bd', bottleC: '#adb5bd' };
  const xs = [-0.65, 0.65, 1.9];
  const homes = { juice: [-1.9, 0, -0.85] };
  const bottles = { juice: bottle(scene, root, 'juice', COLOURS.purple, homes.juice) };
  Object.keys(tests).forEach((id, i) => {
    homes[id] = [xs[i], 0, -0.85];
    bottles[id] = bottle(scene, root, id, BOTTLE_COLOUR[id], homes[id]);
  });
  // A cabbage leaf on the juice bottle so it reads at a glance.
  const leaf = MeshBuilder.CreateSphere('leaf', { diameter: 0.3, segments: 8 }, scene);
  leaf.scaling = V(1, 0.35, 0.8);
  leaf.position = V(0, 0.82, 0);
  leaf.material = mat(scene, '#7d4bb5');
  leaf.parent = bottles.juice;
  if (state.lv === 3) {
    // Question marks on the mystery bottles: a white disc with a dark dot.
    for (const id of Object.keys(tests)) {
      const tagDisc = MeshBuilder.CreateCylinder(`${id}-tag`, { diameter: 0.2, height: 0.02, tessellation: 20 }, scene);
      tagDisc.rotation.x = Math.PI / 2;
      tagDisc.position = V(0, 0.24, -0.18);
      tagDisc.material = mat(scene, '#495057');
      tagDisc.parent = bottles[id];
    }
  }
  const KIND = { acid: 'Acid', neutral: 'Neutral', base: 'Base' };
  const level = (st0, k) => (st0.cups[k] === 'empty' ? 0 : 0.55 + (st0.added[k] ? 0.1 : 0));
  const st = {
    items: bottles,
    targets: { cup1: cups[0].node, cup2: cups[1].node, cup3: cups[2].node },
    controls: {},
    pour: new Set(Object.keys(bottles)),
    labels: [
      ...cups.map((c, i) => ({ node: c.node, dy: 1.05, text: (s) => (s.classified?.[i] ? `Cup ${i + 1}: ${KIND[s.classified[i]]}` : `Cup ${i + 1}`) })),
      { node: bottles.juice, dy: 1.05, text: () => 'Cabbage juice' },
      ...Object.keys(tests).map((id) => ({ node: bottles[id], dy: 0.95, text: () => tests[id].label })),
    ],
    home: (id) => homes[id],
    sync(s0) {
      placeAll(st, s0);
      s0.cups.forEach((c, i) => {
        cups[i].setLevel(level(s0, i));
        if (c !== 'empty') lerpColour(cups[i].liquid.material, COLOURS[c], COLOURS[c], 1);
      });
    },
    async play(events, s1) {
      for (const e of events) {
        const cup = cups[e.cup];
        if (e.type === 'colour') {
          const from = cup.liquid.isVisible ? cup.liquid.material.diffuseColor.toHexString() : COLOURS[e.colour];
          const lvl0 = cup.liquid.isVisible ? cup.liquid.scaling.y / (0.75 * 0.9) : 0;
          const lvl1 = level(s1, e.cup);
          await tween(scene, 0.9, (t) => {
            cup.setLevel(lvl0 + (lvl1 - lvl0) * t);
            lerpColour(cup.liquid.material, from, COLOURS[e.colour], t);
          }, 'inOut');
        }
        if (e.type === 'fizz') await bubbles(scene, root, cup.node.position.add(V(0, 0.4, 0)), '#c9ffe8', 22);
        if (e.type === 'label') await bubbles(scene, root, cup.node.position.add(V(0, 0.75, 0)), '#ffd43b', 10, 0.4);
      }
    },
  };
  return st;
}

// ===================================================================== 2
function densityTower(scene, root, ctx, state) {
  const JAR = { x: 1.5, z: 0.45, r: 0.46, h: 1.75 };
  const LAYER_H = 0.36;
  const jar = beaker(scene, root, 'jar', { pos: [JAR.x, 0, JAR.z], r: JAR.r, h: JAR.h });
  const layerMesh = {};
  for (const [id, l] of Object.entries(LIQUIDS)) {
    const m = MeshBuilder.CreateCylinder(`layer-${id}`, { diameter: JAR.r * 1.86, height: LAYER_H, tessellation: 32 }, scene);
    m.material = mat(scene, l.colour, { alpha: 0.9, emissive: 0.15 });
    m.parent = jar.node;
    m.isVisible = false;
    layerMesh[id] = m;
  }
  const liquidHome = { honey: [-2.6, 0, -0.85], soap: [-1.75, 0, -0.85], water: [-0.9, 0, -0.85], oil: [-0.05, 0, -0.85] };
  const items = {};
  for (const id of Object.keys(LIQUIDS)) items[id] = bottle(scene, root, id, LIQUIDS[id].colour, liquidHome[id]);

  // Objects on a dish at the back.
  const dish = MeshBuilder.CreateCylinder('dish', { diameter: 1.9, height: 0.05, tessellation: 40 }, scene);
  dish.position = V(-1.3, 0.025, 0.55);
  dish.material = mat(scene, '#ffd8a8');
  dish.parent = root;
  const cork = group('cork', scene, root);
  const c1 = MeshBuilder.CreateCylinder('cork-m', { diameterTop: 0.2, diameterBottom: 0.24, height: 0.24, tessellation: 20 }, scene);
  c1.material = mat(scene, '#c99a5b');
  c1.position.y = 0.12;
  c1.parent = cork;
  const grape = group('grape', scene, root);
  const g1 = MeshBuilder.CreateSphere('grape-m', { diameter: 0.22, segments: 12 }, scene);
  g1.scaling.y = 1.15;
  g1.material = mat(scene, '#94d82d', { specular: 0.6 });
  g1.position.y = 0.12;
  g1.parent = grape;
  const bead = group('bead', scene, root);
  const b1 = MeshBuilder.CreateSphere('bead-m', { diameter: 0.2, segments: 12 }, scene);
  b1.material = mat(scene, '#ff5ca8', { emissive: 0.15 });
  b1.position.y = 0.1;
  b1.parent = bead;
  const nut = group('nut', scene, root);
  const n1 = MeshBuilder.CreateTorus('nut-m', { diameter: 0.18, thickness: 0.09, tessellation: 6 }, scene);
  n1.material = mat(scene, '#9aa3ad', { specular: 0.9 });
  n1.position.y = 0.045;
  n1.parent = nut;
  const objects = DENSITY_OBJECTS[state.lv];
  for (const [id, n] of Object.entries({ cork, bead, nut, grape })) {
    if (objects.includes(id)) items[id] = n;
    else n.dispose();
  }
  dish.setEnabled(objects.length > 0);
  const floaterHome = Object.fromEntries(objects.map((id, i) => [id, [-1.9 + i * 0.6, 0.05, 0.55]]));
  const floaterX = { cork: -0.12, bead: 0.12, nut: 0, grape: 0 };

  function objectY(at, layers) {
    if (at === -1) return 0.02;
    return Math.min(at, layers.length) * LAYER_H - 0.06; // slightly sunk into the surface
  }

  const st = {
    items,
    targets: { jar: jar.node },
    controls: {},
    pour: new Set(Object.keys(LIQUIDS)),
    labels: [
      { node: jar.node, dy: 2.0, text: () => 'Tall jar' },
      ...Object.keys(LIQUIDS).map((id) => ({ node: items[id], dy: 0.95, text: (s) => (s.poured.includes(id) ? '' : LIQUIDS[id].label) })),
      ...objects.map((id) => ({ node: items[id], dy: 0.45, text: (s) => (id in s.dropped ? '' : FLOATERS[id].label) })),
    ],
    home(id, state) {
      if (id in LIQUIDS) return state.poured.includes(id) ? null : liquidHome[id];
      if (id in state.dropped) {
        const layers = settle(state.poured);
        return [JAR.x + floaterX[id], objectY(state.dropped[id], layers), JAR.z];
      }
      return floaterHome[id];
    },
    sync(state) {
      placeAll(st, state);
      const layers = settle(state.poured);
      for (const id of Object.keys(LIQUIDS)) layerMesh[id].isVisible = false;
      layers.forEach((id, i) => {
        layerMesh[id].isVisible = true;
        layerMesh[id].position.y = i * LAYER_H + LAYER_H / 2 + 0.01;
      });
    },
    async play(events, state) {
      for (const e of events) {
        if (e.type === 'empty') {
          await tween(scene, 0.5, (t) => {
            for (const m of Object.values(layerMesh)) m.scaling.y = 1 - t;
          }, 'in');
          for (const m of Object.values(layerMesh)) m.scaling.y = 1;
          st.sync(state);
        }
        if (e.type === 'layers') {
          const newId = state.poured[state.poured.length - 1];
          const m = layerMesh[newId];
          const from = {};
          for (const id of e.layers) from[id] = layerMesh[id].isVisible ? layerMesh[id].position.y : JAR.h;
          m.isVisible = true;
          await tween(scene, 1.1, (t) => {
            e.layers.forEach((id, i) => {
              const to = i * LAYER_H + LAYER_H / 2 + 0.01;
              layerMesh[id].position.y = from[id] + (to - from[id]) * t;
            });
          }, 'inOut');
        }
      }
    },
    settleEasing: (id) => (id in FLOATERS ? 'bounce' : 'out'),
  };
  return st;
}

// ===================================================================== 3
function racingRamps(scene, root, { shadows }) {
  const L = 2.7;
  const pivot = group('ramp-pivot', scene, root, [1.7, 0.02, 0.35]);
  const board = MeshBuilder.CreateBox('ramp', { width: L, height: 0.08, depth: 0.6 }, scene);
  board.position = V(-L / 2, 0.04, 0);
  board.material = mat(scene, '#f59f00');
  board.parent = pivot;
  for (const z of [-0.3, 0.3]) {
    const rail = MeshBuilder.CreateBox('rail', { width: L, height: 0.12, depth: 0.05 }, scene);
    rail.position = V(-L / 2, 0.1, z);
    rail.material = mat(scene, '#e8590c');
    rail.parent = pivot;
  }
  // Distance marks.
  for (let i = 1; i < 6; i++) {
    const m = MeshBuilder.CreateBox('mark', { width: 0.02, height: 0.005, depth: 0.5 }, scene);
    m.position = V(-(L * i) / 6, 0.085, 0);
    m.material = mat(scene, '#ffffff');
    m.parent = pivot;
  }
  const support = MeshBuilder.CreateBox('support', { width: 0.4, height: 1, depth: 0.5 }, scene);
  support.material = mat(scene, '#8ce99a');
  support.parent = root;
  const ballNode = group('ball', scene, pivot);
  const ball = MeshBuilder.CreateSphere('ball-m', { diameter: 0.28, segments: 16 }, scene);
  ball.material = mat(scene, '#e03131', { specular: 0.6 });
  ball.parent = ballNode;
  const stripe = MeshBuilder.CreateTorus('stripe', { diameter: 0.28, thickness: 0.03, tessellation: 24 }, scene);
  stripe.rotation.x = Math.PI / 2;
  stripe.material = mat(scene, '#ffffff');
  stripe.parent = ballNode;
  const flag = group('flag', scene, root, [1.95, 0, 0.35]);
  const pole = MeshBuilder.CreateCylinder('pole', { diameter: 0.04, height: 0.8 }, scene);
  pole.position.y = 0.4;
  pole.material = mat(scene, '#495057');
  pole.parent = flag;
  const cloth = MeshBuilder.CreatePlane('cloth', { width: 0.35, height: 0.22, sideOrientation: 2 }, scene);
  cloth.position = V(0.18, 0.68, 0);
  cloth.material = mat(scene, '#2f9e44');
  cloth.parent = flag;
  shadows.addShadowCaster(ball);

  const TOP = V(-L + 0.22, 0.22, 0);
  const BOTTOM = V(-0.2, 0.22, 0);
  let lastTime = null;

  function setAngle(deg) {
    const r = (deg * Math.PI) / 180;
    pivot.rotation.z = -r; // raises the left (far) end
    const h = L * Math.sin(r);
    support.scaling.y = Math.max(0.02, h);
    support.position = V(1.7 - L * Math.cos(r) + 0.25, h / 2, 0.35);
  }

  const st = {
    items: {},
    targets: {},
    controls: { roll: ballNode },
    pour: new Set(),
    labels: [
      { node: flag, dy: 1.0, text: () => 'Finish' },
      { node: support, dy: 0.2, text: (s) => `${s.angle}°` },
    ],
    home: () => null,
    sync(state) {
      setAngle(state.angle);
      ballNode.position = TOP.clone();
      lastTime = state.runs.length ? state.runs[state.runs.length - 1].time : null;
    },
    async play(events) {
      for (const e of events) {
        if (e.type === 'angle') {
          const from = (-pivot.rotation.z * 180) / Math.PI;
          ballNode.position = TOP.clone();
          await tween(scene, 0.5, (t) => setAngle(from + (e.angle - from) * t), 'inOut');
        }
        if (e.type === 'roll') {
          ballNode.position = TOP.clone();
          // Constant acceleration: distance grows with time², exactly the 'in' easing.
          await tween(scene, e.time, (t) => {
            ballNode.position = Vector3.Lerp(TOP, BOTTOM, t);
            ballNode.rotation.z = -t * 9;
          }, 'in');
          await sleep(scene, 0.4);
          ballNode.position = TOP.clone();
          lastTime = e.time;
        }
      }
    },
    get lastTime() { return lastTime; },
  };
  return st;
}

// ===================================================================== 4
function magnetDetective(scene, root, ctx, state) {
  const magnet = group('magnet', scene, root, [-0.4, 0.42, 0.55]);
  const R = 0.42;
  const arc = [];
  for (let i = 0; i <= 24; i++) {
    const a = Math.PI * (i / 24);
    arc.push(V(Math.cos(a) * R, 0, Math.sin(a) * R));
  }
  const bend = MeshBuilder.CreateTube('bend', { path: arc, radius: 0.13, tessellation: 20, cap: 3 }, scene);
  bend.material = mat(scene, '#e03131', { specular: 0.5 });
  bend.parent = magnet;
  for (const x of [-R, R]) {
    const leg = MeshBuilder.CreateCylinder('leg', { diameter: 0.26, height: 0.6, tessellation: 20 }, scene);
    leg.rotation.x = Math.PI / 2;
    leg.position = V(x, 0, -0.3);
    leg.material = mat(scene, '#e03131', { specular: 0.5 });
    leg.parent = magnet;
    const tip = MeshBuilder.CreateCylinder('tip', { diameter: 0.265, height: 0.18, tessellation: 20 }, scene);
    tip.rotation.x = Math.PI / 2;
    tip.position = V(x, 0, -0.66);
    tip.material = mat(scene, '#ced4da', { specular: 0.9 });
    tip.parent = magnet;
  }
  const stand = MeshBuilder.CreateBox('stand', { width: 1.3, height: 0.3, depth: 1.1 }, scene);
  stand.position = V(-0.4, 0.13, 0.45);
  stand.material = mat(scene, '#748ffc');
  stand.parent = root;

  const tray = group('nopull', scene, root, [1.9, 0, 0.45]);
  const base = MeshBuilder.CreateBox('tray-base', { width: 1.6, height: 0.05, depth: 1.0 }, scene);
  base.position.y = 0.025;
  base.material = mat(scene, '#dee2e6');
  base.parent = tray;
  for (const [w, d, x, z] of [[1.6, 0.05, 0, 0.5], [1.6, 0.05, 0, -0.5], [0.05, 1.0, 0.8, 0], [0.05, 1.0, -0.8, 0]]) {
    const wall = MeshBuilder.CreateBox('tray-wall', { width: w, height: 0.16, depth: d }, scene);
    wall.position = V(x, 0.08, z);
    wall.material = mat(scene, '#adb5bd');
    wall.parent = tray;
  }

  const make = {
    paperclip() {
      const n = group('paperclip', scene, root);
      for (const [d, z] of [[0.34, 0], [0.22, 0.03]]) {
        const m = MeshBuilder.CreateTorus('clip', { diameter: d, thickness: 0.045, tessellation: 24 }, scene);
        m.scaling = V(0.5, 1, 1);
        m.rotation.x = -0.5;
        m.position = V(0, 0.12, z);
        m.material = mat(scene, '#7c8a99', { specular: 1 });
        m.parent = n;
      }
      return n;
    },
    nail() {
      const n = group('nail', scene, root);
      const s = MeshBuilder.CreateCylinder('shaft', { diameter: 0.05, height: 0.45 }, scene);
      s.rotation.z = Math.PI / 2;
      s.position.y = 0.04;
      s.material = mat(scene, '#868e96', { specular: 0.8 });
      s.parent = n;
      const h = MeshBuilder.CreateCylinder('head', { diameter: 0.12, height: 0.03 }, scene);
      h.rotation.z = Math.PI / 2;
      h.position = V(0.23, 0.04, 0);
      h.material = s.material;
      h.parent = n;
      return n;
    },
    bolt() {
      const n = group('bolt', scene, root);
      const s = MeshBuilder.CreateCylinder('shaft', { diameter: 0.09, height: 0.3 }, scene);
      s.position.y = 0.15;
      s.material = mat(scene, '#adb5bd', { specular: 0.8 });
      s.parent = n;
      const h = MeshBuilder.CreateCylinder('hex', { diameter: 0.2, height: 0.08, tessellation: 6 }, scene);
      h.position.y = 0.32;
      h.material = s.material;
      h.parent = n;
      return n;
    },
    foil() {
      const n = group('foil', scene, root);
      const m = MeshBuilder.CreateIcoSphere('ball', { radius: 0.13, subdivisions: 1 }, scene);
      m.position.y = 0.13;
      m.material = mat(scene, '#e9eef3', { specular: 1 });
      m.parent = n;
      return n;
    },
    eraser() {
      const n = group('eraser', scene, root);
      const m = MeshBuilder.CreateBox('rub', { width: 0.3, height: 0.1, depth: 0.16 }, scene);
      m.position.y = 0.05;
      m.material = mat(scene, '#ff8fab');
      m.parent = n;
      return n;
    },
    wire() {
      const n = group('wire', scene, root);
      const path = [];
      for (let i = 0; i <= 60; i++) {
        const a = (i / 60) * Math.PI * 6;
        path.push(V(Math.cos(a) * 0.1, 0.03 + (i / 60) * 0.22, Math.sin(a) * 0.1));
      }
      const m = MeshBuilder.CreateTube('coil', { path, radius: 0.018, tessellation: 8 }, scene);
      m.material = mat(scene, '#d9773a', { specular: 0.8 });
      m.parent = n;
      return n;
    },
  };
  const sheet = (name, w, h, d, colour, opts) => () => {
    const n = group(name, scene, root);
    const m = MeshBuilder.CreateBox(`${name}-m`, { width: w, height: h, depth: d }, scene);
    m.position.y = h / 2;
    m.material = mat(scene, colour, opts);
    m.parent = n;
    return n;
  };
  Object.assign(make, {
    pin() {
      const n = group('pin', scene, root);
      const m = MeshBuilder.CreateTorus('pin-m', { diameter: 0.3, thickness: 0.03, tessellation: 24 }, scene);
      m.scaling = V(1, 1, 0.3);
      m.position.y = 0.03;
      m.material = mat(scene, '#adb5bd', { specular: 1 });
      m.parent = n;
      return n;
    },
    washer() {
      const n = group('washer', scene, root);
      const m = MeshBuilder.CreateTorus('washer-m', { diameter: 0.18, thickness: 0.08, tessellation: 24 }, scene);
      m.scaling.y = 0.4;
      m.position.y = 0.02;
      m.material = mat(scene, '#868e96', { specular: 1 });
      m.parent = n;
      return n;
    },
    screw() {
      const n = make.bolt();
      n.name = 'screw';
      return n;
    },
    marble() {
      const n = group('marble', scene, root);
      const m = MeshBuilder.CreateSphere('marble-m', { diameter: 0.2, segments: 14 }, scene);
      m.position.y = 0.1;
      m.material = mat(scene, '#4dabf7', { alpha: 0.7, specular: 1 });
      m.parent = n;
      return n;
    },
    button() {
      const n = group('button', scene, root);
      const m = MeshBuilder.CreateCylinder('button-m', { diameter: 0.24, height: 0.05, tessellation: 20 }, scene);
      m.position.y = 0.025;
      m.material = mat(scene, '#fa5252');
      m.parent = n;
      return n;
    },
    brasskey() {
      const n = group('brasskey', scene, root);
      const ring = MeshBuilder.CreateTorus('key-ring', { diameter: 0.14, thickness: 0.04, tessellation: 20 }, scene);
      ring.position = V(-0.12, 0.02, 0);
      ring.material = mat(scene, '#d4a017', { specular: 1 });
      ring.parent = n;
      const shaft = MeshBuilder.CreateBox('key-shaft', { width: 0.24, height: 0.03, depth: 0.05 }, scene);
      shaft.position = V(0.07, 0.02, 0);
      shaft.material = ring.material;
      shaft.parent = n;
      return n;
    },
    paper: sheet('paper', 0.5, 0.02, 0.36, '#ffffff'),
    card: sheet('card', 0.5, 0.05, 0.36, '#c79a5b'),
    plastic: sheet('plastic', 0.5, 0.03, 0.36, '#a5d8ff', { alpha: 0.6 }),
    book: sheet('book', 0.5, 0.3, 0.38, '#c92a2a'),
    steel: sheet('steel', 0.5, 0.03, 0.36, '#868e96', { specular: 1 }),
  });
  const SET = MAGNET_SETS[state.lv];
  const ids = Object.keys(SET);
  const items = Object.fromEntries(ids.map((id) => [id, make[id]()]));
  if (state.lv === 3) {
    // The paper clip waiting below the magnet for the sheets to be tested.
    const clip = make.paperclip();
    clip.position = V(-0.4, 0.3, -0.45);
    clip.rotation.x = -1.1;
  }
  const homeX = [-2.6, -1.6, -0.6, 0.4, 1.4, 2.4];
  const startHome = Object.fromEntries(ids.map((id, i) => [id, [homeX[i], 0, -0.95]]));
  // Where stuck things hang on the magnet's poles, and where the others land in the tray.
  const poleSpots = [[-0.4 - R, 0.42, -0.25], [-0.4 + R, 0.42, -0.25], [-0.4 - R, 0.2, -0.22]];
  const traySpots = [[1.5, 0.06, 0.45], [1.95, 0.06, 0.45], [2.4, 0.06, 0.45]];

  const st = {
    items,
    targets: { magnet },
    controls: {},
    pour: new Set(),
    labels: [
      { node: magnet, dy: 0.45, text: () => 'Magnet' },
      { node: tray, dy: 0.45, text: () => (state.lv === 3 ? 'Pull blocked' : 'No pull') },
      ...ids.map((id) => ({ node: items[id], dy: 0.5, text: (s) => (id in s.tested ? '' : SET[id].label) })),
    ],
    home(id, state) {
      if (!(id in state.tested)) return startHome[id];
      const order = Object.keys(state.tested).filter((k) => state.tested[k] === state.tested[id]);
      const i = order.indexOf(id);
      return state.tested[id] ? poleSpots[i % 3] : traySpots[i % 3];
    },
    sync(state) {
      placeAll(st, state);
    },
    async play(events) {
      for (const e of events) {
        if (e.type === 'magnet' && e.sticks) {
          const n = items[e.item];
          await tween(scene, 0.25, (t) => { n.rotation.y = t * 1.2; }, 'out');
        }
      }
    },
    settleEasing: (id, state) => (state.tested[id] ? 'in' : 'bounce'),
  };
  return st;
}

// ===================================================================== 5
function sproutDetective(scene, root, ctx, state) {
  const PL = LOGIC['plant-growth'].base;
  const potX = { potA: -1.4, potB: 0, potC: 1.4 };
  const pots = {};
  const plants = {};
  const soils = {};
  for (const id of Object.keys(POTS)) {
    const node = group(id, scene, root, [potX[id], 0, 0.45]);
    const pot = MeshBuilder.CreateCylinder(`${id}-pot`, { diameterTop: 0.7, diameterBottom: 0.5, height: 0.55, tessellation: 28 }, scene);
    pot.position.y = 0.275;
    pot.material = mat(scene, '#d9480f');
    pot.parent = node;
    const rim = MeshBuilder.CreateTorus(`${id}-rim`, { diameter: 0.7, thickness: 0.07, tessellation: 28 }, scene);
    rim.position.y = 0.55;
    rim.material = mat(scene, '#e8590c');
    rim.parent = node;
    const soil = MeshBuilder.CreateCylinder(`${id}-soil`, { diameter: 0.64, height: 0.04, tessellation: 28 }, scene);
    soil.position.y = 0.565;
    soil.material = liveMat(scene, '#8b5e34');
    soil.parent = node;
    soils[id] = soil;
    const plant = group(`${id}-plant`, scene, node, [0, 0.585, 0]);
    const stem = MeshBuilder.CreateCylinder(`${id}-stem`, { diameter: 0.045, height: 1, tessellation: 8 }, scene);
    stem.material = liveMat(scene, '#3fae49');
    stem.parent = plant;
    const leaves = group(`${id}-leaves`, scene, plant);
    for (const s of [-1, 1]) {
      const leaf = MeshBuilder.CreateSphere(`${id}-leaf`, { diameter: 0.22, segments: 8 }, scene);
      leaf.scaling = V(1, 0.18, 0.55);
      leaf.position.x = s * 0.1;
      leaf.rotation.z = s * -0.35;
      leaf.material = stem.material;
      leaf.parent = leaves;
    }
    pots[id] = node;
    plants[id] = { root: plant, stem, leaves };
  }

  const can = group('can', scene, root);
  const body = MeshBuilder.CreateCylinder('can-body', { diameter: 0.4, height: 0.38, tessellation: 24 }, scene);
  body.position.y = 0.19;
  body.material = mat(scene, '#12b886', { specular: 0.5 });
  body.parent = can;
  const spout = MeshBuilder.CreateCylinder('spout', { diameterTop: 0.08, diameterBottom: 0.05, height: 0.45 }, scene);
  spout.rotation.z = -0.95;
  spout.position = V(0.32, 0.3, 0);
  spout.material = body.material;
  spout.parent = can;
  const handle = MeshBuilder.CreateTorus('handle', { diameter: 0.3, thickness: 0.04, tessellation: 20 }, scene);
  handle.rotation.x = Math.PI / 2;
  handle.position = V(-0.18, 0.3, 0);
  handle.material = body.material;
  handle.parent = can;

  const box = group('box', scene, root);
  const boxM = MeshBuilder.CreateBox('darkbox', { width: 0.8, height: 1.4, depth: 0.8 }, scene);
  boxM.position.y = 0.7;
  boxM.material = mat(scene, '#3b3355');
  boxM.parent = box;
  if (state.lv === 3) {
    // A bright window cut in the right-hand side of the box.
    const win = MeshBuilder.CreatePlane('boxwin', { width: 0.4, height: 0.35 }, scene);
    win.rotation.y = -Math.PI / 2;
    win.position = V(0.41, 1.05, 0);
    win.material = mat(scene, '#fff3bf', { emissive: 0.9 });
    win.parent = box;
  }
  if (state.lv === 3) pots.potC.setEnabled(false);
  if (state.lv === 2) box.setEnabled(false); // no box in this level

  const COLOUR = { green: '#3fae49', pale: '#e3e07a', brown: '#9c6b30', soil: '#3fae49' };
  function drawPlant(id, p) {
    const pl = plants[id];
    const h = Math.max(0.0001, p.height * 0.085); // 1 cm on screen ≈ 0.085 units
    pl.root.setEnabled(p.height > 0);
    pl.stem.scaling.y = h;
    pl.stem.position.y = h / 2;
    pl.leaves.position.y = h;
    const leafScale = p.colour === 'pale' ? 0.6 : p.colour === 'brown' ? 0.7 : 1 + Math.min(1, p.height / 8);
    pl.leaves.scaling.setAll(leafScale);
    pl.root.rotation.z = p.wilted ? 0.75 : -(p.bend || 0) * 0.65; // bends toward the window on the right
    pl.leaves.rotation.z = p.wilted ? 0.6 : 0;
    lerpColour(pl.stem.material, COLOUR[p.colour], COLOUR[p.colour], 1);
  }

  const st = {
    items: state.lv === 2 ? { can } : { can, box },
    targets: state.lv === 3 ? { potA: pots.potA, potB: pots.potB } : { potA: pots.potA, potB: pots.potB, potC: pots.potC },
    controls: state.lv === 3 ? {} : { 'pick-potA': pots.potA, 'pick-potB': pots.potB, 'pick-potC': pots.potC },
    pour: new Set(['can']),
    labels: [
      ...Object.keys(POTS).map((id) => ({ node: pots[id], dy: -0.18, text: (s) => (s.lv === 2 && s.cans[id] ? `${POTS[id].label} · ${s.cans[id]} can${s.cans[id] > 1 ? 's' : ''}` : POTS[id].label) })),
      { node: pots.potB, dy: 1.75, text: (s) => (s.day > 0 ? `Day ${s.day} of 7` : '') },
    ],
    home(id, s) {
      if (id === 'can') return [-2.6, 0, -0.85];
      if (s.lv === 2) return null;
      const state = s;
      if (state.boxed && state.day < 7) return [0, 0, 0.45];
      return [2.65, 0, 0.6];
    },
    sync(state) {
      placeAll(st, state);
      for (const id of PL.pots(state)) {
        const water = PL.water(state, id);
        const soil = water >= 3 ? '#3b2512' : water ? '#5c3b1e' : '#a87b4f';
        lerpColour(soils[id].material, soil, soil, 1);
        drawPlant(id, plantAt(state.day, PL.lightFor(state, id), water));
      }
    },
    async play(events, state) {
      for (const e of events) {
        if (e.type === 'water') {
          await bubbles(scene, root, pots[e.pot].position.add(V(0, 1.0, 0)), '#74c0fc', 16, -0.45);
          const to = (e.amount ?? 1) >= 3 ? '#3b2512' : '#5c3b1e';
          const from = soils[e.pot].material.diffuseColor.toHexString();
          await tween(scene, 0.4, (t) => lerpColour(soils[e.pot].material, from, to, t));
        }
        if (e.type === 'grow') {
          const before = {};
          const ids = Object.keys(e.plants);
          for (const id of ids) before[id] = plants[id].stem.scaling.y / 0.085;
          await tween(scene, 0.6, (t) => {
            for (const id of ids) {
              const p = e.plants[id];
              drawPlant(id, { ...p, height: before[id] + (p.height - before[id]) * t });
            }
          }, 'inOut');
          if (e.day === 7) st.sync(state); // lift the box off for the big reveal
        }
      }
    },
    settleEasing: () => 'out',
  };
  return st;
}

// ===================================================================== 6
function waterCycle(scene, root, ctx, state) {
  const STAGES = state.lv === 3 ? SNOW_CYCLE : CYCLE;
  const sea = MeshBuilder.CreateBox('sea', { width: 2.9, height: 0.14, depth: 2.4 }, scene);
  sea.position = V(1.6, 0.07, 0.3);
  sea.material = liveMat(scene, '#1c7ed6', { alpha: 0.92, emissive: 0.2 });
  sea.parent = root;
  const land = MeshBuilder.CreateBox('land', { width: 3.4, height: 0.2, depth: 2.4 }, scene);
  land.position = V(-1.6, 0.1, 0.3);
  land.material = mat(scene, '#69db7c');
  land.parent = root;
  const mountain = MeshBuilder.CreateCylinder('mountain', { diameterTop: 0, diameterBottom: 1.9, height: 1.6, tessellation: 7 }, scene);
  mountain.position = V(-2.1, 1.0, 0.75);
  mountain.material = mat(scene, '#8d7a68');
  mountain.parent = root;
  const snow = MeshBuilder.CreateCylinder('snow', { diameterTop: 0, diameterBottom: 0.62, height: 0.52, tessellation: 7 }, scene);
  snow.position = V(-2.1, 1.55, 0.75);
  snow.material = mat(scene, '#ffffff');
  snow.parent = root;
  /** Snow cap size: 1 = normal; the top stays on the peak while it grows or melts. */
  const setCap = (k) => {
    snow.scaling.setAll(k);
    snow.position.y = 1.81 - 0.26 * k;
  };
  for (const [x, z] of [[-0.9, 0.9], [-0.5, 0.75], [-1.2, -0.3]]) {
    const tree = MeshBuilder.CreateCylinder('tree', { diameterTop: 0, diameterBottom: 0.3, height: 0.5, tessellation: 8 }, scene);
    tree.position = V(x, 0.45, z);
    tree.material = mat(scene, '#2b8a3e');
    tree.parent = root;
  }
  const riverPath = [V(-1.7, 0.21, 0.25), V(-1.25, 0.21, -0.1), V(-0.8, 0.21, 0.25), V(-0.3, 0.21, -0.05), V(0.25, 0.16, 0.1)];
  const river = MeshBuilder.CreateTube('river', { path: riverPath, radius: 0.13, tessellation: 12 }, scene);
  river.scaling.y = 0.35;
  river.material = liveMat(scene, '#4dabf7', { emissive: 0.1 });
  river.parent = root;

  const sunNode = group('sunNode', scene, root, [2.45, 1.85, 1.0]);
  const sunM = MeshBuilder.CreateSphere('sunBall', { diameter: 0.6, segments: 16 }, scene);
  sunM.material = mat(scene, '#ffd43b', { emissive: 0.9 });
  sunM.parent = sunNode;
  const rays = group('rays', scene, sunNode);
  for (let i = 0; i < 8; i++) {
    const r = MeshBuilder.CreateBox('ray', { width: 0.06, height: 0.22, depth: 0.02 }, scene);
    const a = (i / 8) * Math.PI * 2;
    r.position = V(Math.cos(a) * 0.48, Math.sin(a) * 0.48, 0);
    r.rotation.z = a - Math.PI / 2;
    r.material = sunM.material;
    r.parent = rays;
  }
  scene.onBeforeRenderObservable.add(() => {
    rays.rotation.z += 0.004;
  });

  const sky = group('sky', scene, root, [-0.2, 2.0, 1.0]);
  const skyM = MeshBuilder.CreateSphere('coldair', { diameter: 1.2, segments: 12 }, scene);
  skyM.scaling = V(1.4, 0.55, 0.3);
  skyM.material = mat(scene, '#d0ebff', { alpha: 0.45, emissive: 0.4 });
  skyM.parent = sky;
  for (let i = 0; i < 3; i++) {
    const flake = MeshBuilder.CreateBox('flake', { width: 0.16, height: 0.025, depth: 0.025 }, scene);
    for (const r of [0, Math.PI / 3, -Math.PI / 3]) {
      const arm = flake.clone('arm');
      arm.rotation.z = r;
      arm.parent = sky;
      arm.position = V(-0.45 + i * 0.45, 0, -0.12);
      arm.material = mat(scene, '#ffffff', { emissive: 0.5 });
    }
    flake.dispose();
  }

  const cloud = group('cloud', scene, root, [-1.9, 2.15, 0.75]);
  const cloudMat = liveMat(scene, '#ffffff', { emissive: 0.35 });
  for (const [x, y, d] of [[0, 0, 0.6], [0.35, -0.05, 0.45], [-0.35, -0.05, 0.45], [0.15, 0.18, 0.4], [-0.18, 0.15, 0.38]]) {
    const puff = MeshBuilder.CreateSphere('puff', { diameter: d, segments: 10 }, scene);
    puff.position = V(x, y, 0);
    puff.material = cloudMat;
    puff.parent = cloud;
  }
  const SKY_POS = V(-0.2, 2.0, 0.9);
  const MOUNTAIN_POS = V(-1.9, 2.15, 0.75);

  function particles(from, to, colour, n, seconds, size = 0.06, stretch = 1) {
    const jobs = [];
    for (let i = 0; i < n; i++) {
      const p = MeshBuilder.CreateSphere('p', { diameter: size, segments: 6 }, scene);
      p.scaling.y = stretch;
      p.material = mat(scene, colour, { alpha: 0.8, emissive: 0.4 });
      p.isPickable = false;
      p.parent = root;
      const jitter = () => V((Math.random() - 0.5) * 0.9, 0, (Math.random() - 0.5) * 0.5);
      const a = from.add(jitter());
      const b = to.add(jitter().scale(0.6));
      p.position = a.clone();
      p.setEnabled(false);
      jobs.push(sleep(scene, (i / n) * seconds * 0.6).then(() => {
        p.setEnabled(true);
        return tween(scene, seconds * 0.5, (t) => {
          p.position = Vector3.Lerp(a, b, t);
        }, 'linear');
      }).then(() => p.dispose()));
    }
    return Promise.all(jobs);
  }

  const st = {
    items: {},
    targets: {},
    controls: { sun: sunNode, sky, cloud, river },
    pour: new Set(),
    labels: [
      { node: sunNode, dy: 0.55, text: () => 'Sun' },
      { node: sky, dy: 0.42, text: () => 'Cold sky' },
      { node: cloud, dy: 0.5, text: (s) => (s.stage >= 2 ? 'Cloud' : '') },
      { node: sea, dy: 0.35, text: () => 'Sea' },
      { node: mountain, dy: 0.95, text: () => (state.lv === 3 ? 'Mountain top: −5 °C' : '') },
      { node: river, dy: 0.25, text: () => 'River' },
    ],
    home: () => null,
    sync(state) {
      const s = state.stage;
      cloud.setEnabled(s >= 2);
      cloud.scaling.setAll(s >= 2 ? 1 : 0.01);
      cloud.position = MOUNTAIN_POS.clone();
      lerpColour(cloudMat, '#ffffff', s === 2 ? '#868e96' : '#ffffff', 1);
      lerpColour(river.material, '#4dabf7', s >= STAGES.length ? '#74c0fc' : '#4dabf7', 1);
      const snowAt = STAGES.indexOf('snowfall');
      setCap(snowAt < 0 || s <= snowAt ? 1 : s <= snowAt + 1 ? 1.7 : 0.8);
    },
    async play(events) {
      for (const e of events) {
        if (e.stage === 'evaporation') {
          await tween(scene, 0.3, (t) => sunNode.scaling.setAll(1 + Math.sin(t * Math.PI) * 0.25));
          await particles(sea.position.add(V(0, 0.1, 0)), SKY_POS, '#e7f5ff', 26, 2.4, 0.07);
        }
        if (e.stage === 'condensation') {
          cloud.setEnabled(true);
          cloud.position = SKY_POS.clone();
          await tween(scene, 0.8, (t) => cloud.scaling.setAll(0.01 + t), 'out');
          await tween(scene, 1.0, (t) => {
            cloud.position = Vector3.Lerp(SKY_POS, MOUNTAIN_POS, t);
            lerpColour(cloudMat, '#ffffff', '#868e96', t);
          }, 'inOut');
        }
        if (e.stage === 'precipitation') {
          await particles(MOUNTAIN_POS.add(V(0, -0.2, 0)), V(-1.9, 0.25, 0.5), '#339af0', 36, 2.2, 0.05, 2.2);
          await tween(scene, 0.5, (t) => lerpColour(cloudMat, '#868e96', '#ffffff', t));
        }
        if (e.stage === 'snowfall') {
          await Promise.all([
            particles(MOUNTAIN_POS.add(V(0, -0.2, 0)), V(-2.1, 1.3, 0.75), '#ffffff', 40, 2.6, 0.06),
            tween(scene, 2.2, (t) => setCap(1 + 0.7 * t), 'inOut'),
          ]);
          await tween(scene, 0.5, (t) => lerpColour(cloudMat, '#868e96', '#ffffff', t));
        }
        if (e.stage === 'melting') {
          await tween(scene, 0.3, (t) => sunNode.scaling.setAll(1 + Math.sin(t * Math.PI) * 0.25));
          await Promise.all([
            tween(scene, 1.6, (t) => setCap(1.7 - 0.9 * t), 'inOut'),
            particles(V(-2.1, 1.4, 0.6), V(-1.75, 0.25, 0.3), '#74c0fc', 18, 1.8, 0.06),
          ]);
        }
        if (e.stage === 'collection') {
          const path = new Path3D(riverPath);
          const drops = [];
          for (let i = 0; i < 10; i++) {
            const d = MeshBuilder.CreateSphere('flow', { diameter: 0.09, segments: 6 }, scene);
            d.material = mat(scene, '#d0ebff', { emissive: 0.6 });
            d.isPickable = false;
            d.parent = root;
            drops.push(d);
          }
          await tween(scene, 2.0, (t) => {
            drops.forEach((d, i) => {
              const u = Math.min(1, Math.max(0, t * 1.6 - i * 0.06));
              d.position = path.getPointAt(u).add(V(0, 0.05, 0));
              d.isVisible = u > 0 && u < 1;
            });
            lerpColour(river.material, '#4dabf7', '#74c0fc', t);
          }, 'linear');
          drops.forEach((d) => d.dispose());
          await tween(scene, 0.6, (t) => { sea.position.y = 0.07 + Math.sin(t * Math.PI) * 0.03; });
        }
      }
    },
  };
  return st;
}

export const STATIONS = {
  'colour-change': colourChange,
  'density-tower': densityTower,
  ramps: racingRamps,
  magnets: magnetDetective,
  'plant-growth': sproutDetective,
  'water-cycle': waterCycle,
  ...NEW_STATIONS,
};
