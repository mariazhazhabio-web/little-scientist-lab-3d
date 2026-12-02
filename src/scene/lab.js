// The shared lab room: bench, wall, window, shelves, lights and camera.
import {
  Engine, Scene, ArcRotateCamera, HemisphericLight, DirectionalLight, ShadowGenerator,
  MeshBuilder, Vector3, Color4, HighlightLayer, Color3,
} from './babylon.js';
import { mat, liveMat, group } from './kit.js';

export const BENCH = { w: 6.6, d: 3.2 };

export function createLab(canvas) {
  const engine = new Engine(canvas, true, { preserveDrawingBuffer: true, stencil: true, antialias: true }, false);
  engine.setHardwareScalingLevel(1 / Math.min(window.devicePixelRatio || 1, 2));
  const scene = new Scene(engine);
  scene.clearColor = new Color4(0.93, 0.96, 1, 1);
  scene.skipPointerMovePicking = true;

  const camera = new ArcRotateCamera('cam', -Math.PI / 2, 1.02, 7, new Vector3(0, 0.55, 0.2), scene);
  camera.fov = 0.8;
  camera.minZ = 0.1;

  const hemi = new HemisphericLight('hemi', new Vector3(0.2, 1, -0.4), scene);
  hemi.intensity = 0.85;
  hemi.groundColor = new Color3(0.55, 0.5, 0.6);
  const sun = new DirectionalLight('sun', new Vector3(-0.35, -1, 0.55), scene);
  sun.position = new Vector3(4, 8, -5);
  sun.intensity = 0.55;
  const shadows = new ShadowGenerator(1024, sun);
  shadows.useBlurExponentialShadowMap = true;
  shadows.blurKernel = 16;
  shadows.darkness = 0.35;

  const highlight = new HighlightLayer('hl', scene, { blurHorizontalSize: 0.6, blurVerticalSize: 0.6 });

  const room = group('room', scene, null);
  const floor = MeshBuilder.CreateGround('floor', { width: 30, height: 20 }, scene);
  floor.position.y = -1.6;
  floor.material = mat(scene, '#cfd8e8');
  floor.parent = room;
  floor.isPickable = false;

  const wall = MeshBuilder.CreatePlane('wall', { width: 30, height: 12 }, scene);
  wall.position = new Vector3(0, 3, 2.6);
  wall.material = mat(scene, '#f5efe2');
  wall.parent = room;

  // Window with sky.
  const win = group('window', scene, room, [-2.4, 2.4, 2.58]);
  const pane = MeshBuilder.CreatePlane('pane', { width: 2.2, height: 1.6 }, scene);
  pane.material = mat(scene, '#9fd6ff', { emissive: 0.5 });
  pane.parent = win;
  for (const [w, h, x, y] of [[2.4, 0.1, 0, 0.85], [2.4, 0.1, 0, -0.85], [0.1, 1.8, -1.15, 0], [0.1, 1.8, 1.15, 0], [0.06, 1.6, 0, 0], [2.2, 0.06, 0, 0]]) {
    const f = MeshBuilder.CreateBox('frame', { width: w, height: h, depth: 0.08 }, scene);
    f.position = new Vector3(x, y, -0.02);
    f.material = mat(scene, '#ffffff');
    f.parent = win;
  }
  const cloud = MeshBuilder.CreateSphere('wcloud', { diameter: 0.4 }, scene);
  cloud.scaling = new Vector3(1.8, 0.7, 0.2);
  cloud.position = new Vector3(0.45, 0.35, -0.01);
  cloud.material = mat(scene, '#ffffff', { emissive: 0.6 });
  cloud.parent = win;

  // Shelf with jars.
  const shelf = group('shelf', scene, room, [2.3, 2.6, 2.4]);
  const board = MeshBuilder.CreateBox('board', { width: 2.6, height: 0.08, depth: 0.4 }, scene);
  board.material = mat(scene, '#c88a52');
  board.parent = shelf;
  ['#e8459b', '#3c8dde', '#2fb37c', '#f2b630', '#8a5cf6'].forEach((c, i) => {
    const j = MeshBuilder.CreateCylinder('jar', { diameter: 0.3, height: 0.35 + (i % 2) * 0.15, tessellation: 20 }, scene);
    j.position = new Vector3(-1 + i * 0.5, 0.22 + (i % 2) * 0.07, 0);
    j.material = mat(scene, c, { alpha: 0.75, emissive: 0.2 });
    j.parent = shelf;
  });

  // Atom poster.
  const atom = group('atom', scene, room, [0.2, 2.75, 2.57]);
  const poster = MeshBuilder.CreatePlane('poster', { width: 1.3, height: 1.3 }, scene);
  poster.material = mat(scene, '#2b2d6e');
  poster.parent = atom;
  const nucleus = MeshBuilder.CreateSphere('nuc', { diameter: 0.18 }, scene);
  nucleus.material = mat(scene, '#ff7a59', { emissive: 0.4 });
  nucleus.position.z = -0.05;
  nucleus.parent = atom;
  [0, Math.PI / 3, -Math.PI / 3].forEach((r) => {
    const orbit = MeshBuilder.CreateTorus('orbit', { diameter: 0.95, thickness: 0.025, tessellation: 48 }, scene);
    orbit.rotation = new Vector3(Math.PI / 2, 0, r);
    orbit.scaling = new Vector3(1, 1, 0.38);
    orbit.position.z = -0.05;
    orbit.material = mat(scene, '#8fe3ff', { emissive: 0.7 });
    orbit.parent = atom;
  });
  scene.onBeforeRenderObservable.add(() => {
    atom.rotation.z += 0.002 * (scene.getEngine().getDeltaTime() / 16);
  });

  // Bench.
  const top = MeshBuilder.CreateBox('benchTop', { width: BENCH.w, height: 0.16, depth: BENCH.d }, scene);
  top.position.y = -0.08;
  top.material = mat(scene, '#e8edf8', { specular: 0.3 });
  top.receiveShadows = true;
  top.parent = room;
  const edge = MeshBuilder.CreateBox('benchEdge', { width: BENCH.w + 0.04, height: 0.06, depth: BENCH.d + 0.04 }, scene);
  edge.position.y = -0.19;
  edge.material = mat(scene, '#4c6ef5');
  edge.parent = room;
  const benchMats = { cab: liveMat(scene, '#7aa2ff'), door: liveMat(scene, '#91b4ff'), edge: liveMat(scene, '#4c6ef5') };
  edge.material = benchMats.edge;
  const cab = MeshBuilder.CreateBox('cabinet', { width: BENCH.w - 0.2, height: 1.38, depth: BENCH.d - 0.3 }, scene);
  cab.position.y = -0.91;
  cab.material = benchMats.cab;
  cab.parent = room;
  for (let i = -2; i <= 2; i++) {
    const door = MeshBuilder.CreateBox('door', { width: 1.15, height: 1.2, depth: 0.04 }, scene);
    door.position = new Vector3(i * 1.25, -0.91, -(BENCH.d - 0.3) / 2 - 0.02);
    door.material = benchMats.door;
    door.parent = room;
    const knob = MeshBuilder.CreateSphere('knob', { diameter: 0.08 }, scene);
    knob.position = new Vector3(i * 1.25 + 0.42, -0.75, -(BENCH.d - 0.3) / 2 - 0.06);
    knob.material = mat(scene, '#ffd43b');
    knob.parent = room;
  }
  // Gadget shelf: rewards from the rank ladder sit here.
  const gshelf = group('gadget-shelf', scene, room, [0.5, 1.45, 2.42]);
  const gboard = MeshBuilder.CreateBox('gboard', { width: 6.6, height: 0.08, depth: 0.45 }, scene);
  gboard.material = mat(scene, '#c88a52');
  gboard.parent = gshelf;
  const gadgets = buildGadgets(scene, gshelf);

  for (const m of room.getChildMeshes()) m.isPickable = false;

  function setBench(colour) {
    const c = Color3.FromHexString(colour);
    benchMats.cab.diffuseColor = c;
    benchMats.door.diffuseColor = Color3.Lerp(c, Color3.White(), 0.22);
    benchMats.edge.diffuseColor = c.scale(0.7);
  }
  let gadgetIds = [];
  let showShelf = true;
  function setGadgets(ids) {
    gadgetIds = ids;
    for (const [id, n] of Object.entries(gadgets)) n.setEnabled(showShelf && ids.includes(id));
  }
  /** The gadget shelf shows on the home screen only, so it never crowds an experiment. */
  function showGadgetShelf(on) {
    showShelf = on;
    gshelf.setEnabled(on);
    setGadgets(gadgetIds);
  }
  setGadgets([]);

  /** Frame the bench on any screen shape: wide screens see it close, phones further back. */
  function fit() {
    const aspect = engine.getRenderWidth() / Math.max(1, engine.getRenderHeight());
    const halfW = 3.25; // half the width of everything a station puts on the bench
    const portrait = aspect < 0.8;
    // Tall screens look down at the bench from higher up, so it fills more of the screen.
    camera.beta = portrait ? 0.72 : 1.02;
    const needed = halfW / (Math.tan(camera.fov / 2) * aspect) + (portrait ? 0.4 : 1.2);
    camera.radius = Math.min(21, Math.max(6.6, needed));
    camera.target.y = portrait ? 0.35 : 0.55;
    camera.target.z = portrait ? 0.35 : 0.2;
  }
  fit();
  window.addEventListener('resize', () => {
    engine.resize();
    fit();
  });

  return { engine, scene, camera, shadows, highlight, fit, setBench, setGadgets, showGadgetShelf };
}

/** The five rank-ladder gadgets, standing on the shelf in a row. */
function buildGadgets(scene, shelf) {
  const g = {};
  const at = (id, x) => (g[id] = group(id, scene, shelf, [x, 0.04, 0]));
  const add = (m, parent, colour, opts) => {
    m.material = mat(scene, colour, opts);
    m.parent = parent;
    return m;
  };

  const mic = at('microscope', -2.8);
  add(MeshBuilder.CreateBox('m-base', { width: 0.36, height: 0.06, depth: 0.28 }, scene), mic, '#343a40').position.y = 0.03;
  const arm = add(MeshBuilder.CreateBox('m-arm', { width: 0.08, height: 0.45, depth: 0.1 }, scene), mic, '#f1f3f5');
  arm.position = new Vector3(-0.1, 0.27, 0);
  const tube = add(MeshBuilder.CreateCylinder('m-tube', { diameter: 0.1, height: 0.32 }, scene), mic, '#212529');
  tube.position = new Vector3(0.02, 0.38, 0);
  tube.rotation.z = -0.35;
  add(MeshBuilder.CreateBox('m-stage', { width: 0.22, height: 0.03, depth: 0.2 }, scene), mic, '#868e96').position = new Vector3(0.05, 0.2, 0);

  const globe = at('globe', -2.0);
  add(MeshBuilder.CreateCylinder('g-base', { diameter: 0.22, height: 0.04 }, scene), globe, '#8b5e34').position.y = 0.02;
  add(MeshBuilder.CreateCylinder('g-stem', { diameter: 0.04, height: 0.16 }, scene), globe, '#8b5e34').position.y = 0.1;
  add(MeshBuilder.CreateSphere('g-ball', { diameter: 0.36, segments: 16 }, scene), globe, '#339af0', { emissive: 0.1 }).position.y = 0.36;
  for (const [x, y, z] of [[0.1, 0.42, -0.13], [-0.08, 0.3, -0.15], [0.12, 0.28, -0.12]]) {
    add(MeshBuilder.CreateSphere('g-land', { diameter: 0.12, segments: 8 }, scene), globe, '#51cf66').position = new Vector3(x, y, z);
  }
  const ring = add(MeshBuilder.CreateTorus('g-ring', { diameter: 0.44, thickness: 0.02, tessellation: 32 }, scene), globe, '#c88a52');
  ring.position.y = 0.36;
  ring.rotation.x = Math.PI / 2;
  ring.rotation.y = 0.4;

  const tel = at('telescope', -1.2);
  for (const a of [0, 2.1, 4.2]) {
    const leg = add(MeshBuilder.CreateCylinder('t-leg', { diameter: 0.025, height: 0.42 }, scene), tel, '#495057');
    leg.position = new Vector3(Math.cos(a) * 0.08, 0.2, Math.sin(a) * 0.08);
    leg.rotation = new Vector3(Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3);
  }
  const scope = add(MeshBuilder.CreateCylinder('t-tube', { diameterTop: 0.1, diameterBottom: 0.14, height: 0.55 }, scene), tel, '#f8f9fa', { specular: 0.6 });
  scope.position.y = 0.48;
  scope.rotation.z = -1.0;

  const bot = at('robot', -0.4);
  add(MeshBuilder.CreateBox('r-body', { width: 0.26, height: 0.26, depth: 0.2 }, scene), bot, '#adb5bd', { specular: 0.8 }).position.y = 0.15;
  add(MeshBuilder.CreateBox('r-head', { width: 0.22, height: 0.17, depth: 0.18 }, scene), bot, '#ced4da', { specular: 0.8 }).position.y = 0.38;
  for (const x of [-0.05, 0.05]) add(MeshBuilder.CreateSphere('r-eye', { diameter: 0.05 }, scene), bot, '#66d9e8', { emissive: 0.9 }).position = new Vector3(x, 0.39, -0.09);
  add(MeshBuilder.CreateCylinder('r-ant', { diameter: 0.015, height: 0.12 }, scene), bot, '#495057').position.y = 0.52;
  add(MeshBuilder.CreateSphere('r-tip', { diameter: 0.05 }, scene), bot, '#ff6b6b', { emissive: 0.8 }).position.y = 0.59;

  const rocket = at('rocket', 0.4);
  add(MeshBuilder.CreateCylinder('k-body', { diameter: 0.16, height: 0.45 }, scene), rocket, '#f8f9fa', { specular: 0.6 }).position.y = 0.28;
  add(MeshBuilder.CreateCylinder('k-nose', { diameterTop: 0, diameterBottom: 0.16, height: 0.18 }, scene), rocket, '#fa5252').position.y = 0.59;
  add(MeshBuilder.CreateSphere('k-window', { diameter: 0.07 }, scene), rocket, '#74c0fc', { emissive: 0.4 }).position = new Vector3(0, 0.36, -0.08);
  for (const a of [0, 2.1, 4.2]) {
    const fin = add(MeshBuilder.CreateBox('k-fin', { width: 0.02, height: 0.14, depth: 0.12 }, scene), rocket, '#fa5252');
    fin.position = new Vector3(Math.cos(a) * 0.09, 0.1, Math.sin(a) * 0.09);
    fin.rotation.y = -a;
  }
  // Lab Shop gadgets.
  const crystal = at('crystal', 1.2);
  for (const [x, hgt, r, c] of [[0, 0.5, 0.0, '#b197fc'], [-0.1, 0.32, 0.4, '#d0bfff'], [0.11, 0.36, -0.35, '#9775fa']]) {
    const m = add(MeshBuilder.CreateCylinder('c-shard', { diameterTop: 0, diameterBottom: 0.14, height: hgt, tessellation: 6 }, scene), crystal, c, { emissive: 0.45, alpha: 0.9, specular: 1 });
    m.position = new Vector3(x, hgt / 2, 0);
    m.rotation.z = r;
  }
  const volcano = at('volcano', 2.0);
  add(MeshBuilder.CreateCylinder('v-cone', { diameterTop: 0.12, diameterBottom: 0.5, height: 0.36, tessellation: 12 }, scene), volcano, '#8d6e63').position.y = 0.18;
  add(MeshBuilder.CreateCylinder('v-lava', { diameterTop: 0.03, diameterBottom: 0.14, height: 0.06, tessellation: 12 }, scene), volcano, '#ff6b6b', { emissive: 0.9 }).position.y = 0.39;
  for (let k = 0; k < 3; k++) {
    const flow = add(MeshBuilder.CreateBox('v-flow', { width: 0.04, height: 0.2, depth: 0.03 }, scene), volcano, '#ff922b', { emissive: 0.8 });
    flow.position = new Vector3(Math.cos(k * 2.1) * 0.1, 0.27, Math.sin(k * 2.1) * 0.1 - 0.02);
    flow.rotation = new Vector3(Math.sin(k * 2.1) * 0.5, 0, -Math.cos(k * 2.1) * 0.5);
  }
  const dino = at('dino', 2.8);
  const bone = (w, hh, d, x, y, rz = 0) => {
    const m = add(MeshBuilder.CreateBox('d-bone', { width: w, height: hh, depth: d }, scene), dino, '#f8f0e3');
    m.position = new Vector3(x, y, 0);
    m.rotation.z = rz;
    return m;
  };
  bone(0.34, 0.06, 0.06, 0, 0.3);
  bone(0.18, 0.05, 0.05, 0.25, 0.38, 0.6);
  bone(0.12, 0.08, 0.08, 0.34, 0.46);
  bone(0.2, 0.04, 0.04, -0.25, 0.25, -0.4);
  for (const x of [-0.1, 0.1]) bone(0.04, 0.24, 0.04, x, 0.14);
  for (let k = -2; k <= 2; k++) bone(0.025, 0.1, 0.12, k * 0.06, 0.3);
  add(MeshBuilder.CreateBox('d-stand', { width: 0.4, height: 0.03, depth: 0.16 }, scene), dino, '#495057').position.y = 0.015;
  return g;
}
