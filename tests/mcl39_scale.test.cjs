const test = require("node:test");
const assert = require("node:assert/strict");
const catalogue = require("../scripts/component-positions.json");

test("registered assembly measurements follow the actual surfaces", async () => {
  const T = await import("../site/assets/three.module.min.js");
  const { scene } = await import("../tools/illustration/scene.mjs");
  const meshes = await scene();
  function box(id) {
    const b = new T.Box3();
    for (const m of meshes) {
      if (m.userData.id !== id) continue;
      if (id.startsWith("tyre-") && m.material.name !== "ext_tyre") continue;
      b.expandByObject(m, true);
    }
    return b;
  }
  assert.equal(catalogue.length, 137);
  for (const { id, mm } of catalogue) {
    const b = box(id);
    const { x, y, z } = b.getSize(new T.Vector3());
    assert.deepEqual(
      [x, z, y].map((v) => Math.round(v * 1000)),
      mm,
      id,
    );
    assert(Math.max(Math.abs(b.min.z), Math.abs(b.max.z)) <= 1.0001, id);
  }
  const near = (a, b) => assert(Math.abs(a - b) < 0.00006, a + " vs " + b);
  for (const s of ["l", "r"]) {
    for (const axle of ["f", "r"]) {
      const t = box("tyre-" + s + axle),
        r = box("rim-" + s + axle);
      const rear = axle === "r";
      near(t.max.z - t.min.z, rear ? 0.455 : 0.365);
      near(t.max.y - t.min.y, 0.72);
      near(t.min.y, 0);
      near(r.max.z - r.min.z, rear ? 0.4293 : 0.3353);
      near(r.max.y - r.min.y, 0.4906);
      near(
        r.getCenter(new T.Vector3()).distanceTo(t.getCenter(new T.Vector3())),
        0,
      );
      const disc = box("rotor-" + s + axle);
      near(disc.max.y - disc.min.y, rear ? 0.28 : 0.328);
      assert(disc.min.z > r.min.z && disc.max.z < r.max.z);
    }
  }
  const front = box("tyre-lf").getCenter(new T.Vector3());
  const rear = box("tyre-lr").getCenter(new T.Vector3());
  near(rear.x - front.x, 3.568);
  near(box("plank").min.x - front.x, 0.43);
  near(rear.x - box("plank").max.x, 0.6);
  assert(box("roof").getSize(new T.Vector3()).z < 0.22);
  for (const id of ["plank", "skids"]) {
    const m = meshes.find((m) => m.userData.id === id);
    assert(m.userData.external);
    const a = m.geometry.attributes.position;
    let max = -Infinity,
      min = Infinity;
    for (let i = 0; i < a.count; i++) {
      const corrected = a.getY(i) - 0.0022 * a.getX(i);
      max = Math.max(max, corrected);
      min = Math.min(min, corrected);
    }
    near(max - min, 0.01);
  }
  console.log(
    "137 registered L/W/H readings, four corners, wheelbase, camera, plank and skids",
  );
});

test("all six rods stay on three shared pins and both valve pairs follow four strokes", async () => {
  const T = await import("../site/assets/three.module.min.js");
  const { engineStudy, strokeMM } =
    await import("../site/assets/evolution/crank.mjs");
  const study = engineStudy(),
    named = (name) => study.rig.getObjectsByProperty("name", name);
  try {
    assert(Math.abs(strokeMM - 53.052) < 0.002);
    assert.equal(named("Cam lobe").length, 24);
    assert.equal(named("Shared crankpin").length, 3);
    assert.equal(named("Spark plug").length, 6);
    assert.equal(named("Inlet valve").length, 12);
    assert.equal(named("Exhaust valve").length, 12);
    const pistons = named("Piston"),
      rods = named("Connecting rod"),
      pins = named("Shared crankpin");
    const v = () => new T.Vector3();
    let tdc = 0;
    for (let d = 0; d <= 720; d += 3) {
      study.update(d, true, false);
      study.rig.updateMatrixWorld();
      for (let j = 0; j < 6; j++) {
        const anchor = rods[j].getWorldPosition(v());
        const pin = pins[Math.floor(j / 2)].getWorldPosition(v());
        assert(Math.hypot(anchor.y - pin.y, anchor.z - pin.z) < 1e-7);
        const wrist = pistons[j].getWorldPosition(v());
        assert(
          Math.abs(
            anchor.distanceTo(wrist) - (1.33 - (0.303 * strokeMM) / 80),
          ) < 1e-6,
        );
      }
      if (!d) tdc = pistons[1].position.y;
      if (d === 180)
        assert(
          Math.abs(tdc - pistons[1].position.y - (0.606 * strokeMM) / 80) <
            1e-6,
        );
      if (d % 180 === 90) {
        const opened = (name) =>
          named(name)
            .slice(2, 4)
            .every((o) => o.parent.position.y < 1.55);
        assert.equal(opened("Inlet valve"), d === 90);
        assert.equal(opened("Exhaust valve"), d === 630);
      }
    }
    study.update(0, true, false, false);
    assert(named("Cylinder charge").every((o) => !o.visible));
    console.log("241 poses, no detached journals or variable rod lengths");
  } finally {
    study.dispose();
  }
});

test("selector follows the active ratio and audio follows model rpm", async () => {
  const { gearbox } = await import("../site/assets/evolution/drive.mjs");
  const { point } = await import("../site/assets/evolution/driveline.mjs");
  const { firingHz } =
    await import("../site/assets/evolution/engine-audio.mjs");
  const study = gearbox();
  try {
    const fork = study.rig.getObjectByName("Selector fork");
    assert.equal(study.rig.getObjectsByProperty("name", "CV flange").length, 2);
    for (const stacked of [true, false]) {
      let previous = Infinity;
      for (let gear = 1; gear <= 8; gear++) {
        const p = point(gear, "engine", 500);
        study.update({
          p,
          turns: Math.PI,
          axle: 0.45,
          chargeFlow: 0,
          station: 4,
          stacked,
        });
        assert(
          Math.abs(fork.position.x - (-0.426 + (gear - 1) * 0.234 + 0.073)) <
            1e-6,
        );
        const rate = firingHz(p.rpm);
        assert(rate < previous);
        assert(Math.abs(rate - (p.omega / (2 * Math.PI)) * 3) < 1e-6);
        previous = rate;
      }
    }
  } finally {
    study.dispose();
  }
});
