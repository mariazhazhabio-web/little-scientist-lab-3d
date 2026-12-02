// Pointer input on the 3D bench.
// - Drag an item onto a target, or
// - tap an item to select it, then tap a target, or
// - tap a control (the sun, the ball, a pot at the end).
// The same actions are also offered as buttons in the tray, for keyboards,
// screen readers and anyone who finds dragging hard.
import { PointerEventTypes, Matrix, Vector3, Color3 } from './babylon.js';
import { tween } from './kit.js';

const LIFT = 0.45;
const SNAP = 0.85; // how close (bench units) a dragged item must be to a target

export function createInteraction({ scene, camera, highlight }, hooks) {
  let station = null;
  let index = new Map(); // node -> [{ kind, id }]
  let selected = null;
  let press = null; // { x, y, entry, node, start, dragging }
  let hoverTarget = null;

  function register(st) {
    station = st;
    index = new Map();
    const add = (node, kind, id) => {
      if (!index.has(node)) index.set(node, []);
      index.get(node).push({ kind, id });
    };
    for (const [id, n] of Object.entries(st.items)) add(n, 'item', id);
    for (const [id, n] of Object.entries(st.targets)) add(n, 'target', id);
    for (const [id, n] of Object.entries(st.controls)) add(n, 'control', id);
    select(null);
  }

  function entriesFor(mesh) {
    for (let n = mesh; n; n = n.parent) if (index.has(n)) return { node: n, entries: index.get(n) };
    return null;
  }

  function meshesOf(node) {
    return node.getChildMeshes ? [...node.getChildMeshes(false), ...(node.getClassName() === 'Mesh' ? [node] : [])] : [];
  }

  function glow(node, colour) {
    for (const m of meshesOf(node)) if (m.material) highlight.addMesh(m, colour);
  }
  function unglowAll() {
    highlight.removeAllMeshes();
  }

  function refreshGlow() {
    unglowAll();
    if (!station) return;
    if (selected) {
      glow(station.items[selected], Color3.FromHexString('#ffd43b'));
      for (const t of hooks.getOptions().targets) {
        const n = station.targets[t.id];
        if (n) glow(n, t.id === hoverTarget ? Color3.FromHexString('#51cf66') : Color3.FromHexString('#74c0fc'));
      }
    } else if (hoverTarget && station.targets[hoverTarget]) {
      glow(station.targets[hoverTarget], Color3.FromHexString('#51cf66'));
    }
  }

  function select(id) {
    selected = id;
    hoverTarget = null;
    refreshGlow();
    hooks.onSelect?.(id);
  }

  const offered = (kind, id) => {
    const o = hooks.getOptions();
    const list = kind === 'item' ? o.items : kind === 'target' ? o.targets : o.controls;
    return list.some((x) => x.id === id);
  };

  /** Screen position (CSS px, canvas-relative) of a node's middle. */
  function toScreen(node) {
    const c = scene.getEngine().getRenderingCanvas();
    const bb = node.getHierarchyBoundingVectors(true);
    const mid = bb.min.add(bb.max).scale(0.5);
    const vp = camera.viewport.toGlobal(c.clientWidth, c.clientHeight);
    return Vector3.Project(mid, Matrix.Identity(), scene.getTransformMatrix(), vp);
  }

  /** Forgiving touch: the nearest offered thing of a kind within `radius` CSS px. */
  function nearestOnScreen(kind, x, y, radius) {
    const o = hooks.getOptions();
    const list = kind === 'item' ? o.items : kind === 'target' ? o.targets : o.controls;
    const map = kind === 'item' ? station.items : kind === 'target' ? station.targets : station.controls;
    let best = null;
    let bestD = radius;
    for (const e of list) {
      const n = map[e.id];
      if (!n || !n.isEnabled()) continue;
      const p = toScreen(n);
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) { best = { node: n, entries: [{ kind, id: e.id }] }; bestD = d; }
    }
    return best;
  }

  function rayToPlane(x, y, h) {
    const ray = scene.createPickingRay(x, y, Matrix.Identity(), camera);
    if (Math.abs(ray.direction.y) < 1e-4) return null;
    const t = (h - ray.origin.y) / ray.direction.y;
    if (t < 0) return null;
    return ray.origin.add(ray.direction.scale(t));
  }

  function nearestTarget(pos) {
    let best = null;
    let bestD = SNAP;
    for (const t of hooks.getOptions().targets) {
      const n = station.targets[t.id];
      if (!n) continue;
      const p = n.getAbsolutePosition();
      const d = Math.hypot(p.x - pos.x, p.z - pos.z);
      if (d < bestD) {
        best = t.id;
        bestD = d;
      }
    }
    return best;
  }

  scene.onPointerObservable.add((pi) => {
    if (!station || hooks.busy()) return;
    const ev = pi.event;
    if (pi.type === PointerEventTypes.POINTERDOWN) {
      const pick = scene.pick(scene.pointerX, scene.pointerY, (m) => m.isPickable && m.isEnabled() && m.isVisible);
      let hit = pick?.hit ? entriesFor(pick.pickedMesh) : null;
      const useful = hit?.entries.some((e) => offered(e.kind, e.id));
      if (!useful) {
        // Missed by a little? Snap to what the finger was clearly aiming at.
        hit = (selected && nearestOnScreen('target', scene.pointerX, scene.pointerY, 70))
          || nearestOnScreen('item', scene.pointerX, scene.pointerY, 48)
          || nearestOnScreen('control', scene.pointerX, scene.pointerY, 48)
          || hit;
      }
      press = { x: ev.clientX, y: ev.clientY, hit, dragging: false };
      const item = hit?.entries.find((e) => e.kind === 'item' && offered('item', e.id));
      if (item) {
        press.item = item.id;
        press.node = hit.node;
        press.start = hit.node.position.clone();
      }
    } else if (pi.type === PointerEventTypes.POINTERMOVE && press?.item) {
      if (!press.dragging && Math.hypot(ev.clientX - press.x, ev.clientY - press.y) > 8) {
        press.dragging = true;
        select(press.item);
      }
      if (press.dragging) {
        const p = rayToPlane(scene.pointerX, scene.pointerY, press.start.y + LIFT);
        if (p) {
          press.node.position = new Vector3(Math.max(-3.1, Math.min(3.1, p.x)), press.start.y + LIFT, Math.max(-1.4, Math.min(1.4, p.z)));
          const t = nearestTarget(press.node.getAbsolutePosition());
          if (t !== hoverTarget) {
            hoverTarget = t;
            refreshGlow();
          }
        }
      }
    } else if (pi.type === PointerEventTypes.POINTERUP && press) {
      const p = press;
      press = null;
      if (p.dragging) {
        const target = hoverTarget;
        hoverTarget = null;
        if (target) {
          select(null);
          hooks.onAction({ type: 'drop', item: p.item, target }, { fromDrag: true });
        } else {
          // Dropped on nothing: float back home.
          tween(scene, 0.3, (t) => { p.node.position = Vector3.Lerp(p.node.position, p.start, t); });
          select(null);
        }
        return;
      }
      // A tap.
      const entries = p.hit?.entries ?? [];
      const item = entries.find((e) => e.kind === 'item' && offered('item', e.id));
      const target = entries.find((e) => e.kind === 'target' && offered('target', e.id));
      const control = entries.find((e) => e.kind === 'control' && offered('control', e.id));
      if (selected && target) {
        const it = selected;
        select(null);
        hooks.onAction({ type: 'drop', item: it, target: target.id });
      } else if (item) {
        select(selected === item.id ? null : item.id);
      } else if (control) {
        select(null);
        hooks.onAction({ type: 'control', id: control.id });
      } else if (entries.length && !selected) {
        hooks.onHint?.(entries[0]);
      } else {
        select(null);
      }
    }
  });

  /** Carry an item to a target (tilting it if it pours), as feedback for an accepted drop. */
  async function useItem(itemId, targetId) {
    const n = station.items[itemId];
    const t = station.targets[targetId];
    if (!n || !t) return;
    const from = n.position.clone();
    const tp = t.getAbsolutePosition();
    const top = t.getHierarchyBoundingVectors(true).max.y;
    const pours = station.pour.has(itemId);
    const above = new Vector3(tp.x - (pours ? 0.45 : 0), top + (pours ? 0.35 : 0.2), tp.z);
    await tween(scene, 0.35, (k) => { n.position = Vector3.Lerp(from, above, k); }, 'out');
    if (pours) {
      await tween(scene, 0.3, (k) => { n.rotation.z = -k * 1.9; });
      await tween(scene, 0.25, (k) => { n.rotation.z = -1.9 + k * 1.9; });
    }
  }

  /** Move an item back to where the station says it now belongs. */
  async function settle(itemId, state) {
    const n = station.items[itemId];
    if (!n) return;
    const home = station.home(itemId, state);
    if (!home) {
      await tween(scene, 0.25, (k) => n.scaling.setAll(1 - k));
      n.setEnabled(false);
      n.scaling.setAll(1);
      return;
    }
    const from = n.position.clone();
    const to = new Vector3(...home);
    const easing = station.settleEasing?.(itemId, state) ?? 'out';
    await tween(scene, 0.5, (k) => { n.position = Vector3.Lerp(from, to, k); }, easing);
    n.rotation.setAll(0);
  }

  /** A little "no" wiggle for refused actions. */
  async function shake(itemId) {
    const n = station?.items[itemId];
    if (!n) return;
    const base = n.rotation.y;
    await tween(scene, 0.35, (k) => { n.rotation.y = base + Math.sin(k * Math.PI * 4) * 0.25 * (1 - k); }, 'linear');
  }

  return {
    register,
    clear() { station = null; index = new Map(); selected = null; unglowAll(); },
    select,
    get selected() { return selected; },
    useItem,
    settle,
    shake,
    refreshGlow,
    toScreen: (kind, id) => {
      const map = kind === 'item' ? station?.items : kind === 'target' ? station?.targets : station?.controls;
      const p = map?.[id] ? toScreen(map[id]) : null;
      return p ? { x: p.x, y: p.y } : null;
    },
  };
}
