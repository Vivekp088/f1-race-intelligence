// Reuse source attributes and group neighbouring vertices within each surface.
// Only the temporary index and the motion material are owned by the cache.
// Picking, detailed views and the settled frame always use original geometry.
import * as T from "../three.module.min.js";

export function motionGeometry(src, step) {
  const pos = src.attributes.position;
  const n = src.index?.count ?? pos.count;
  if (src.userData.stripes) {
    const index = [];
    let cursor = 0;
    for (const { start, length, segments } of src.userData.stripes) {
      while (cursor < start) index.push(cursor++);
      const across = length / 2;
      for (let i = 0; i < segments; i++) {
        // TorusGeometry uses (a, b, d), (b, c, d). Join b,c on opposite rings.
        const b = start + 6 * i + 1,
          c = b + 3;
        index.push(b, c, c + across, b, c + across, b + across);
      }
      cursor = start + length;
    }
    while (cursor < n) index.push(cursor++);
    return indexed(src, index);
  }
  if (n < 1200 || !step) return src;
  const first = new Map(),
    weld = new Uint32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const key =
      Math.round(pos.getX(i) / step) * 4194304 +
      Math.round(pos.getY(i) / step) * 2048 +
      Math.round(pos.getZ(i) / step);
    if (!first.has(key)) first.set(key, i);
    weld[i] = first.get(key);
  }
  const at = (i) => weld[src.index ? src.index.getX(i) : i];
  const index = [];
  for (let i = 0; i < n; i += 3) {
    const a = at(i),
      b = at(i + 1),
      c = at(i + 2);
    if (a !== b && a !== c && b !== c) index.push(a, b, c);
  }
  if (index.length < 24 || index.length > n * 0.88) return src;
  return indexed(src, index);
}

function indexed(src, index) {
  const proxy = new T.BufferGeometry();
  for (const [name, attr] of Object.entries(src.attributes))
    proxy.setAttribute(name, attr);
  proxy.setIndex(index);
  return proxy;
}

export function orbitQuality(parts, redraw) {
  const cache = new Map();
  let queued = false,
    last = 0,
    slow = 0,
    timer;
  function preview(m) {
    const base = m.material;
    const mat = new T.MeshPhongMaterial({
      shininess: 22,
      specular: 0x535967,
      color: base.color,
      side: base.side,
      vertexColors: base.vertexColors,
      map: base.map?.isCanvasTexture ? base.map : null,
      alphaTest: base.alphaTest,
    });
    const thin = m.userData.key === "aero" && m.userData.id !== "floor";
    const geo = motionGeometry(m.geometry, thin || mat.map ? 0 : 0.026);
    const entry = { geo, mat, mesh: m, original: m.geometry, finish: base };
    cache.set(m, entry);
    return entry;
  }
  function full() {
    clearTimeout(timer);
    last = 0;
    queued = false;
    if (slow >= 2) redraw();
    slow = 0;
  }
  function moving(now, eligible) {
    const active = queued && eligible;
    queued = false;
    if (!active) {
      slow = last = 0;
      return false;
    }
    const dt = now - last;
    if (last && dt > 38 && dt < 1100) slow++;
    else if (slow < 2) slow = 0;
    last = now;
    if (slow < 2) return false;
    clearTimeout(timer);
    timer = setTimeout(full, Math.max(200, Math.min(850, dt * 2)));
    return true;
  }
  function paint(render) {
    const changed = [];
    try {
      for (const m of parts)
        if (m.visible) {
          const e = cache.get(m) ?? preview(m);
          e.mat.emissive.copy(e.finish.emissive);
          e.mat.transparent = e.finish.transparent;
          e.mat.opacity = e.finish.opacity;
          e.mat.depthWrite = e.finish.depthWrite;
          m.geometry = e.geo;
          m.material = e.mat;
          changed.push(e);
        }
      render();
    } finally {
      for (const e of changed) {
        e.mesh.geometry = e.original;
        e.mesh.material = e.finish;
      }
    }
  }
  return {
    queue: () => {
      queued = true;
    },
    full,
    moving,
    paint,
    dispose() {
      clearTimeout(timer);
      for (const { geo, original, mat } of cache.values()) {
        if (geo !== original) geo.dispose();
        mat.dispose();
      }
      cache.clear();
    },
  };
}
