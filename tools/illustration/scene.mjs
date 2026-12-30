// Offline engineering illustrations from the web viewer's exact triangles.
// No renderer or network. Skip the paint textures when drafting the linework.
import { readFileSync } from "node:fs";
import * as T from "../../site/assets/three.module.min.js";
import { catalogue } from "../../site/assets/evolution/parts.mjs";
import { build } from "../../site/assets/evolution/car.js";
import { bodywork } from "../../site/assets/evolution/bodywork.js";
import { details } from "../../site/assets/evolution/detailing.js";
import assert from "node:assert/strict";
export async function scene() {
  const paint = new Proxy(
    { createLinearGradient: () => ({ addColorStop() {} }) },
    { get: (o, k) => o[k] ?? (() => {}) },
  );
  globalThis.Path2D = class {};
  globalThis.document = { createElement: () => ({ getContext: () => paint }) };
  globalThis.fetch = async (u) => {
    assert.equal(u.protocol, "file:");
    return new Response(readFileSync(u));
  };
  const outer = await bodywork(false);
  const meshes = [...outer, ...details(false), ...build(new T.Group(), 2025)];
  const ids = new Set(meshes.map((m) => m.userData.id));
  assert.deepEqual(
    [...catalogue.keys()].filter((id) => !ids.has(id)),
    [],
  );
  assert.equal(catalogue.size, ids.size);
  const vertices = (m) =>
    m.geometry.index?.count ?? m.geometry.attributes.position.count;
  assert.equal(
    outer.reduce((sum, m) => sum + vertices(m), 0),
    207614 * 3,
  );
  const tr = meshes.reduce((sum, m) => sum + vertices(m), 0) / 3;
  console.log({
    exterior: outer.length,
    drawMeshes: meshes.length,
    triangles: tr,
    parts: ids.size,
  });
  for (const m of meshes) {
    const { home, axis, key, id } = m.userData;
    assert.equal(catalogue.get(id).key, key);
    assert.ok(home.distanceTo(m.position) < 1e-10);
    assert.ok(axis.toArray().every(Number.isFinite));
    assert.ok(m.geometry.attributes.position.array.every(Number.isFinite));
  }
  return meshes;
}
