// The shared lab room: bench, wall, window, shelves, lights and camera.
import {
  Engine, Scene, ArcRotateCamera, HemisphericLight, DirectionalLight, ShadowGenerator,
  MeshBuilder, Vector3, Color4, HighlightLayer, Color3,
} from './babylon.js';
import { mat, group } from './kit.js';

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
  const cab = MeshBuilder.CreateBox('cabinet', { width: BENCH.w - 0.2, height: 1.38, depth: BENCH.d - 0.3 }, scene);
  cab.position.y = -0.91;
  cab.material = mat(scene, '#7aa2ff');
  cab.parent = room;
  for (let i = -2; i <= 2; i++) {
    const door = MeshBuilder.CreateBox('door', { width: 1.15, height: 1.2, depth: 0.04 }, scene);
    door.position = new Vector3(i * 1.25, -0.91, -(BENCH.d - 0.3) / 2 - 0.02);
    door.material = mat(scene, '#91b4ff');
    door.parent = room;
    const knob = MeshBuilder.CreateSphere('knob', { diameter: 0.08 }, scene);
    knob.position = new Vector3(i * 1.25 + 0.42, -0.75, -(BENCH.d - 0.3) / 2 - 0.06);
    knob.material = mat(scene, '#ffd43b');
    knob.parent = room;
  }
  for (const m of room.getChildMeshes()) m.isPickable = false;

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

  return { engine, scene, camera, shadows, highlight, fit };
}
