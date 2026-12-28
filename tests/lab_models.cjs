const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path");
const modules = import("../site/labs/models.mjs");
const near = (x, y, tol = 1e-9) =>
  assert(Math.abs(x - y) < tol, x + " versus " + y);
const lap = (scale = 1) =>
  Array.from({ length: 61 }, (_, i) => ({
    t: i * 0.2 * scale,
    v: 40,
    brake: false,
    throttle: 80,
  }));
const sample = () =>
  lap().map((r, i) => ({
    ...r,
    v: i <= 12 ? 45 : Math.max(25, 45 - (i - 12) * 4),
    brake: i >= 12 && i < 17,
    throttle: i >= 9 && i < 17 ? 4 : 100,
  }));
test("TEL-01 • equal clocks, sign, closure and sector optimum", async () => {
  const { prepare, delta } = await modules,
    a = prepare(lap(), [4, 4, 4]),
    b = prepare(lap(1.1), [4.4, 4.4, 4.4]);
  for (const n of [4, 8, 12, 16]) {
    assert(delta(a, a, n).rows.every((r) => r.split === 0 && r.total === 0));
    const r = delta(a, b, n);
    near(r.finish, 1.2);
    near(r.best, 12);
    near(
      r.rows.reduce((s, r) => s + r.split, 0),
      r.finish,
    );
    near(
      r.sectors.reduce((x, y) => x + y, 0),
      r.finish,
    );
    near(delta(b, a, n).finish, -1.2);
  }
});
test("TEL-01 • missing interval, bad clock and bad speed", async () => {
  const { prepare, delta, timeAt } = await modules,
    p = lap(),
    a = prepare(p, [4, 4, 4]);
  p.splice(5, 6);
  const b = prepare(p, [4, 4, 4]);
  assert.equal(timeAt(b, 0.35), null);
  assert(delta(a, b, 8).rows.some((r) => r.split === null));
  p[1].t = 0;
  assert.throws(() => prepare(p, [4, 4, 4]));
  p[1].t = 0.2;
  p[1].v = null;
  assert.throws(() => prepare(p, [4, 4, 4]));
});
test("TEL-02 • known switch times, mean g, duration filtering and missing brakes", async () => {
  const { prepare, brakes } = await modules,
    p = sample(),
    a = prepare(p, [4, 4, 4]);
  const [e] = brakes(a);
  near(e.t, 2.4);
  near(e.exit, 25);
  near(e.minimum, 25);
  near(e.entry, 45);
  near(e.g, -20 / 9.80665);
  near(e.distance, 35);
  p[14].brake = null;
  assert.equal(brakes(prepare(p, [4, 4, 4])).length, 0);
  p[14].brake = true;
  p[13].brake = false;
  p[15].brake = false;
  p[16].brake = false;
  assert.equal(brakes(prepare(p, [4, 4, 4]), 0.4).length, 0);
});
test("TEL-03 • known release, time over same distance, thresholds and pit/SC masks", async () => {
  const { prepare, coasts } = await modules,
    p = sample(),
    a = prepare(p, [4, 4, 4]);
  const [e] = coasts(a, a);
  near(e.t, 1.8);
  near(e.duration, 0.6);
  near(e.distance, 27);
  near(e.change, 0);
  assert.equal(coasts(a, a, 3).length, 0);
  assert.equal(coasts(a, a, 5, 0.7).length, 0);
  assert.equal(coasts(prepare(p, [4, 4, 4], true), a).length, 0);
  p[10].excluded = true;
  assert.equal(coasts(prepare(p, [4, 4, 4]), a).length, 0);
  p.splice(5, 6);
  assert.equal(coasts(prepare(p, [4, 4, 4]), a).length, 0);
});
test("TEL-04 • independent Bahrain check and tire-set exclusions", async () => {
  const { fit, stints } = await modules;
  const board = fs
    .readFileSync(
      path.join(__dirname, "../dist/pages/learn/tyres/index.html"),
      "utf8",
    )
    .split('data-runs="')[1]
    .split('"')[0];
  const data = JSON.parse(board.replaceAll("&quot;", '"'));
  const r = fit(stints(data.PIA.laps)[1]);
  near(r.slope, -0.012111111111112096);
  assert.equal(r.count, 15);
  assert.deepEqual(
    r.residuals.map((r) => r.lap),
    [16, 17, 18, 19, 20, 21, 22, 24, 25, 26, 27, 28, 29, 30, 31],
  );
  assert.throws(() => fit(stints(data.RUS.laps)[2]));
});
test("TEL-04 / 05 • recover synthetic trend despite an outlier and mark non-identifiability", async () => {
  const { fit, sensitivity } = await modules;
  const rows = Array.from({ length: 11 }, (_, age) => ({
    age,
    time: 90 + age * (0.13 - 0.04 - 0.02) + (age === 5 ? 5 : 0),
  }));
  near(fit(rows).slope, 0.07);
  const r = sensitivity(rows, 2, 0.02, -0.02);
  near(r.slope, 0.13);
  near(r.low, 0.12);
  near(r.high, 0.14);
  assert(!r.identifiable);
  assert.throws(() => sensitivity(rows, 2, -1, 0));
});
const inputs = { v0: 300 / 3.6, v1: 0, mass: 800, a: 20, mu: 3, area: 0 };
test("DYN-02 • SI conversion, constant braking, grip limit and kinetic energy", async () => {
  const { braking } = await modules;
  near(inputs.v0, 83.33333333333333);
  const r = braking(inputs);
  near(r.d, 173.61111111111111);
  near(r.ideal, r.d);
  near(r.t, inputs.v0 / 20);
  near(r.energy, 2777777.777777778, 1e-6);
  assert(braking({ ...inputs, mu: 1 }).d > r.d);
  for (const a of [0, -1, NaN, Infinity])
    assert.throws(() => braking({ ...inputs, a }));
  assert.throws(() => braking({ ...inputs, v1: 90 }));
});
test("DYN-02 • drag integral converges against logarithmic solution", async () => {
  const { braking } = await modules,
    p = { ...inputs, area: 1.5 },
    k = (0.6 * p.area) / p.mass;
  const exact = Math.log(1 + (k * p.v0 ** 2) / p.a) / (2 * k);
  assert(
    Math.abs(braking(p, 200).d - exact) < Math.abs(braking(p, 100).d - exact),
  );
  near(braking(p, 200).d, exact, 0.001);
});
test("Both stored sessions align with complete lap clocks", async () => {
  const { trace } = await import("../site/labs/adapter.mjs"),
    { prepare, delta } = await modules;
  const catalog = require("../dist/pages/labs/sessions.json");
  for (const group of ["suzuka", "yas"]) {
    const { cars, file, year } = catalog[group];
    const laps = cars.map((c) =>
      trace(
        require("../site/assets/" + file),
        c,
        require("../site/assets/instruments.js"),
        year,
        prepare,
      ),
    );
    for (const [i, b] of laps.entries()) {
      const r = delta(laps[0], b, 8);
      near(r.finish, (cars[i].ms - cars[0].ms) / 1000, 0.001);
      assert(r.rows.some((p) => p.split === null));
    }
  }
});
