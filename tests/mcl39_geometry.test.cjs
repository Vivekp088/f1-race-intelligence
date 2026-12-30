const test = require("node:test");
const assert = require("node:assert/strict");

// Test the actual independent draw groups without needing a GPU or a network.
test("MCL39 motion keeps every part valid and restores the original meshes", async () => {
  const { scene } = await import("../tools/illustration/scene.mjs");
  const { orbitQuality } = await import("../site/assets/evolution/motion.mjs");
  const meshes = await scene();
  const original = meshes.map((m) => [m.geometry, m.material]);
  let updates = 0;
  const quality = orbitQuality(meshes, () => updates++);
  const next = (t, allowed = true) => {
    quality.queue();
    return quality.moving(t, allowed);
  };
  try {
    for (let t = 1; t < 150; t += 16) assert.equal(next(t), false);
    assert.equal(next(200), false);
    assert.equal(next(280), true);
    let total = 0;
    quality.paint(() => {
      for (const m of meshes) {
        const { index, attributes, userData } = m.geometry;
        assert.equal(userData.stripes, undefined);
        const n = index?.count ?? attributes.position.count;
        assert(n > 0 && n % 3 === 0, m.name);
        total += n / 3;
        if (index)
          for (const i of index.array)
            assert(i < attributes.position.count, m.name);
        if (m.userData.id.startsWith("cover-")) {
          const colors = attributes.color;
          // The multi-colour side markings must survive in the orbit view.
          assert(
            index.array.some(
              (i) => colors.getX(i) > 0.8 && colors.getY(i) > 0.4,
            ),
          );
        }
      }
    });
    console.log("Motion triangles", total);
    assert(total < 180000);
    const cached = [];
    quality.paint(() => meshes.forEach((m) => cached.push(m.geometry)));
    assert.throws(
      () =>
        quality.paint(() => {
          meshes.forEach((m, i) => assert.equal(m.geometry, cached[i]));
          throw Error("render interrupted");
        }),
      /render interrupted/,
    );
    meshes.forEach((m, i) => {
      assert.equal(m.geometry, original[i][0]);
      assert.equal(m.material, original[i][1]);
    });
    quality.full();
    assert.equal(updates, 1);
    assert.equal(next(405, false), false);
    assert.equal(next(502, false), false);
    assert.equal(next(607, false), false);
  } finally {
    quality.dispose();
  }
});
