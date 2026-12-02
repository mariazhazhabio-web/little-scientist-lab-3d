// Small helpers shared by every lab station: materials, simple shapes, tweens.
import { MeshBuilder, StandardMaterial, Color3, TransformNode, Vector3 } from './babylon.js';

export function hex(c) {
  return Color3.FromHexString(c);
}

const matCache = new WeakMap();
export function mat(scene, colour, { alpha = 1, emissive = 0, specular = 0.15 } = {}) {
  let cache = matCache.get(scene);
  if (!cache) matCache.set(scene, (cache = new Map()));
  const key = `${colour}|${alpha}|${emissive}|${specular}`;
  if (cache.has(key)) return cache.get(key);
  const m = new StandardMaterial(`m${cache.size}`, scene);
  m.diffuseColor = hex(colour);
  m.specularColor = new Color3(specular, specular, specular);
  if (emissive) m.emissiveColor = hex(colour).scale(emissive);
  if (alpha < 1) {
    m.alpha = alpha;
    m.backFaceCulling = false;
  }
  cache.set(key, m);
  return m;
}

/** A fresh material (not cached) for things whose colour animates. */
export function liveMat(scene, colour, opts = {}) {
  const m = new StandardMaterial(`live${Math.random().toString(36).slice(2, 7)}`, scene);
  m.diffuseColor = hex(colour);
  m.specularColor = new Color3(0.2, 0.2, 0.2);
  if (opts.alpha !== undefined) m.alpha = opts.alpha;
  if (opts.emissive) m.emissiveColor = hex(colour).scale(opts.emissive);
  return m;
}

/** Marks a node and all its meshes as part of an interactive thing. */
export function tag(node, kind, id) {
  const meta = { kind, id };
  node.metadata = meta;
  for (const m of node.getChildMeshes(false)) {
    m.metadata = meta;
    m.isPickable = true;
  }
  if (node.getClassName?.() === 'Mesh') node.isPickable = true;
  return node;
}

export function group(name, scene, parent, pos = [0, 0, 0]) {
  const n = new TransformNode(name, scene);
  n.parent = parent;
  n.position = new Vector3(...pos);
  return n;
}

/** A glass beaker with a liquid inside. Returns { node, liquid, setLevel(f) }. */
export function beaker(scene, parent, name, { r = 0.32, h = 0.7, pos = [0, 0, 0], liquid = '#6d3fa6' } = {}) {
  const node = group(name, scene, parent, pos);
  const glass = MeshBuilder.CreateCylinder(`${name}-glass`, { diameter: r * 2, height: h, tessellation: 32, cap: 0 /* open tube; the base is a separate disc */ }, scene);
  glass.material = mat(scene, '#d9f1ff', { alpha: 0.28, specular: 0.9 });
  glass.position.y = h / 2;
  glass.parent = node;
  const base = MeshBuilder.CreateCylinder(`${name}-base`, { diameter: r * 2, height: 0.03, tessellation: 32 }, scene);
  base.material = mat(scene, '#e7f5ff', { specular: 0.6 });
  base.position.y = 0.015;
  base.parent = node;
  const rim = MeshBuilder.CreateTorus(`${name}-rim`, { diameter: r * 2, thickness: 0.03, tessellation: 32 }, scene);
  rim.material = mat(scene, '#ffffff', { alpha: 0.6 });
  rim.position.y = h;
  rim.parent = node;
  const liq = MeshBuilder.CreateCylinder(`${name}-liquid`, { diameter: r * 1.86, height: 1, tessellation: 32 }, scene);
  liq.material = liveMat(scene, liquid, { alpha: 0.9, emissive: 0.15 });
  liq.parent = node;
  const setLevel = (f) => {
    liq.isVisible = f > 0.001;
    liq.scaling.y = Math.max(0.001, f * h * 0.9);
    liq.position.y = (f * h * 0.9) / 2 + 0.01;
  };
  setLevel(0);
  return { node, liquid: liq, setLevel };
}

/** A labelled bottle you can pick up and pour. */
export function bottle(scene, parent, name, colour, pos) {
  const node = group(name, scene, parent, pos);
  const body = MeshBuilder.CreateCylinder(`${name}-body`, { diameter: 0.34, height: 0.5, tessellation: 24 }, scene);
  body.material = mat(scene, colour, { emissive: 0.1, specular: 0.5 });
  body.position.y = 0.25;
  body.parent = node;
  const neck = MeshBuilder.CreateCylinder(`${name}-neck`, { diameterTop: 0.12, diameterBottom: 0.3, height: 0.16, tessellation: 24 }, scene);
  neck.material = body.material;
  neck.position.y = 0.58;
  neck.parent = node;
  const cap = MeshBuilder.CreateCylinder(`${name}-cap`, { diameter: 0.14, height: 0.1, tessellation: 16 }, scene);
  cap.material = mat(scene, '#ffffff');
  cap.position.y = 0.7;
  cap.parent = node;
  const label = MeshBuilder.CreateCylinder(`${name}-label`, { diameter: 0.35, height: 0.18, tessellation: 24 }, scene);
  label.material = mat(scene, '#fffdf4');
  label.position.y = 0.24;
  label.parent = node;
  return node;
}

// -------------------------------------------------------------- tweens
const ease = {
  linear: (t) => t,
  out: (t) => 1 - (1 - t) * (1 - t),
  inOut: (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2),
  in: (t) => t * t,
  bounce: (t) => {
    const n = 7.5625, d = 2.75;
    if (t < 1 / d) return n * t * t;
    if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75;
    if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375;
    return n * (t -= 2.625 / d) * t + 0.984375;
  },
};

/** Runs fn(progress) every frame for `seconds`. Resolves when done. */
export function tween(scene, seconds, fn, easing = 'out') {
  return new Promise((resolve) => {
    if (seconds <= 0 || scene.__instant) {
      fn(1);
      resolve();
      return;
    }
    let t = 0;
    const obs = scene.onBeforeRenderObservable.add(() => {
      t += scene.getEngine().getDeltaTime() / 1000;
      const p = Math.min(1, t / seconds);
      fn(ease[easing](p));
      if (p >= 1) {
        scene.onBeforeRenderObservable.remove(obs);
        resolve();
      }
    });
  });
}

export function lerpV(a, b, t) {
  return Vector3.Lerp(a, b, t);
}

export function lerpColour(m, from, to, t) {
  const c = Color3.Lerp(hex(from), hex(to), t);
  m.diffuseColor = c;
  m.emissiveColor = c.scale(0.15);
}

export const sleep = (scene, s) => tween(scene, s, () => {});
