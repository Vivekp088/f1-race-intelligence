const test = require("node:test"),
  assert = require("node:assert/strict");
const aero = import("../site/labs/aero.mjs");
test("AERO-01 · force, balance, power and zero flow", async () => {
  const { force, base } = await aero;
  const idle = force({ ...base, speed: 0 }),
    fast = force({ ...base, speed: 60 }),
    corner = force(base),
    straight = force({ ...base, straight: true });
  assert.equal(idle.drag + idle.load + idle.power, 0);
  assert.equal(idle.balance, null);
  assert.equal(corner.q, 540);
  for (const k of ["drag", "load", "front", "rear"])
    assert.equal(fast[k], 4 * corner[k]);
  assert.equal(fast.power, 8 * corner.power);
  assert.ok(
    straight.drag < corner.drag &&
      straight.load < corner.load &&
      straight.balance > corner.balance,
  );
  assert.throws(() => force({ ...base, area: -1 }), RangeError);
});
test("AERO-02 · nondimensional deficit, symmetry, yaw shift and downstream decay", async () => {
  const { base, section } = await aero;
  const f = section(base),
    aft = section({ ...base, station: 3.8 }),
    left = section({ ...base, yaw: -5 }),
    right = section({ ...base, yaw: 5 });
  assert.equal(section({ ...base, speed: 0 })(0, 0), 0);
  assert.ok(f(0.76, 0.4) > aft(0.76, 0.4));
  for (let i = 0; i <= 20; i++)
    for (let j = 0; j <= 20; j++) {
      const z = (1.35 * i) / 20,
        h = (1.6 * j) / 20;
      assert.ok(f(z, h) >= 0 && f(z, h) < 1);
      assert.ok(Math.abs(left(z, h) - right(-z, h)) < 1e-12);
      assert.equal(f(z, h), f(-z, h));
    }
});
const vehicle = import("../site/labs/vehicle-models.mjs");
const near = (a, b, tol = 1e-7) =>
  assert.ok(Math.abs(a - b) < tol, a + " vs " + b);
test("DYN-01 · three damping regimes match closed form with zero input", async () => {
  const { simulate, defaults } = await vehicle;
  for (const c of [500, 6000, 6500]) {
    const r = simulate("DYN-01", {
      ...defaults("DYN-01"),
      k: 45,
      m: 200,
      bump: 0,
      aero: 0,
      c,
    });
    assert.ok(r.errorMM < 0.00001);
    assert.ok(Math.abs(r.rows.at(-1)[1]) < 0.1);
  }
});
test("DYN-03 · saturation and origin", async () => {
  const { simulate, defaults } = await vehicle;
  for (const f of [0, 1200, -8000]) {
    const r = simulate("DYN-03", { ...defaults("DYN-03"), fx: f, fy: f });
    assert.ok(
      Math.hypot(...r.point.map((val, j) => val / r.limits[j])) <= 1 + 1e-12,
    );
    if (!f) assert.deepEqual(r.point, [0, 0]);
  }
});
test("DYN-04 · static axle split, load conservation and wheel lift", async () => {
  const { simulate, defaults } = await vehicle,
    p = defaults("DYN-04");
  for (const a of [0, 3500]) {
    const R = simulate("DYN-04", { ...p, down: a });
    for (const [, fl, fr, rl, rr] of R.rows)
      near(fl + fr + rl + rr, 9.80665 * p.m + a);
    near(R.rows[0][1], 0.5 * ((9.80665 * p.m * p.bias) / 100 + a * 0.45));
  }
  assert.throws(
    () =>
      simulate("DYN-04", { ...p, height: 430, ax: -2, ay: 1.8, track: 1.4 }),
    /lift/,
  );
});
test("PWR-01 · DC and battery accounting, no recovery, speed ceiling", async () => {
  const { simulate, defaults, ceiling } = await vehicle,
    p = defaults("PWR-01");
  for (const patch of [
    {},
    { initial: 0, regen: 0 },
    { initial: 100, kw: 0 },
    { kw: 350, cap: 5 },
  ]) {
    const s = { ...p, ...patch },
      R = simulate("PWR-01", s);
    near(R.residual, 0);
    for (const [, soc, kw, v, stored] of R.rows)
      assert.ok(
        soc >= 0 &&
          soc <= 100 &&
          kw >= -350 &&
          kw <= ceiling(v) + 1e-8 &&
          stored <= s.cap + 1e-8,
      );
    if (!s.regen) near(R.stats["Recovered · MJ"], 0);
  }
  assert.deepEqual([290, 340, 342, 345].map(ceiling), [350, 100, 60, 0]);
});
test("PWR-03 · thrust at the contact patch and ideal shift sequence", async () => {
  const { simulate, defaults, wheel } = await vehicle;
  assert.throws(() => wheel(1, -1, 0.34));
  near(wheel(100, 2, 0.25), 800);
  const R = simulate("PWR-03", { ...defaults("PWR-03"), area: 0, cut: 0 });
  let last = 0;
  for (const [, v, , , f, kw, torque] of R.rows) {
    near(kw, (f * v) / 3600);
    near(torque, 0.34 * f);
    assert.ok(v >= last);
    last = v;
  }
});
test("THM-01 · heat closure, Newton cooling and step refinement", async () => {
  const { simulate, defaults } = await vehicle,
    p = defaults("THM-01");
  const cool = simulate("THM-01", { ...p, power: 0, eps: 0 });
  near(
    cool.rows.at(-1)[1],
    25 + (p.start - 25) * Math.exp((-60 * p.h * cool.A) / cool.C),
    0.04,
  );
  const a = simulate("THM-01", p),
    b = simulate("THM-01", p, null, 2),
    c = simulate("THM-01", p, null, 4);
  for (const r of [a, b, c]) near(r.residual, 0, 0.00001);
  const t = (r) => r.rows.at(-1)[1];
  assert.ok(Math.abs(t(b) - t(c)) < Math.abs(t(a) - t(b)));
  near(t(a), t(c), 0.25);
});
test("STR-01 · symmetry, laminate matrices, support and center solution", async () => {
  const { simulate, defaults, beam } = await vehicle,
    R = simulate("STR-01", defaults("STR-01"));
  for (const entry of R.B.flat()) near(entry, 0);
  for (const m of [R.D, R.A])
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 3; j++) near(m[i][j], m[j][i]);
  near(R.rows[0][1] + R.rows.at(-1)[1], 0);
  near(R.rows[50][1], 1000 * (R.bend + R.shear));
  near(beam(480, 2, 800), 0.1);
  near(R.rows[50][2], 25);
});
test("OBS-01 · source order, dropped frames and explicit gaps", async () => {
  const { decode, defaults, simulate } = await vehicle;
  const rows = [0, 250, 250, 180, 500, 1850, 2000].map((ms) => [
    new Date(ms).toISOString(),
    123,
    3550,
    0,
    3,
    10,
  ]);
  const frames = decode(
    rows,
    require("../site/assets/instruments.js").reading,
    2025,
  );
  const r = simulate("OBS-01", defaults("OBS-01"), frames);
  assert.equal(frames.dropped, 2);
  assert.equal(r.stats.Gaps, 2);
  assert.deepEqual(
    r.quality.map((q) => q.sequence),
    [1, 2, 5, 6, 7],
  );
});
test("All eight experiments reject invalid ranges and missing scalar inputs", async () => {
  const { simulate, defaults, settings } = await vehicle;
  for (const id of Object.keys(settings))
    for (const [key, , , min, max] of settings[id])
      for (const invalid of [min - 1, max + 1, NaN, null])
        assert.throws(
          () => simulate(id, { ...defaults(id), [key]: invalid }),
          RangeError,
        );
});
test("STR-01 · bending mesh approaches simply supported point-load solution", async () => {
  const { bendingMesh, beam } = await import("../site/labs/vehicle-models.mjs");
  for (const [P, L, EI] of [
    [200, 0.5, 250],
    [600, 0.9, 13],
    [25, 0.3, 10000],
  ]) {
    const truth = beam(P, L, EI);
    let err = 1;
    for (const n of [3, 7, 15, 31]) {
      const { center_m, nodes } = bendingMesh(P, L, EI, n);
      assert.equal(nodes.length, n + 1);
      assert.equal(nodes[0].sag_m, 0);
      assert.equal(nodes[n].sag_m, 0);
      assert.ok(Math.abs(nodes[0].slope_rad - (P * L * L) / (16 * EI)) < 1e-8);
      assert.ok(Math.abs(center_m / truth - 1) < err);
      err = Math.abs(center_m / truth - 1);
    }
    assert.ok(err < 1e-5);
  }
  assert.throws(() => bendingMesh(1, 1, 3, 1e6));
});

test("Every min/max vehicle input combination returns finite values or reports wheel lift", async () => {
  const { settings, defaults, simulate } = await vehicle;
  for (const id of [
    "DYN-01",
    "DYN-03",
    "DYN-04",
    "PWR-01",
    "PWR-03",
    "THM-01",
    "STR-01",
  ]) {
    const keys = settings[id];
    for (let mask = 0; mask < 2 ** keys.length; mask++) {
      const inputs = defaults(id);
      keys.forEach(([key, , , low, high], j) => {
        inputs[key] = mask & (1 << j) ? high : low;
      });
      let run;
      try {
        run = simulate(id, inputs);
      } catch (error) {
        if (
          id !== "DYN-04" ||
          !(error instanceof RangeError) ||
          !error.message.startsWith("Wheel lift.")
        )
          throw error;
        continue;
      }
      assert(Object.values(run.stats).every(Number.isFinite));
      for (const row of run.rows) {
        assert(row.every(Number.isFinite));
        if (id === "PWR-01") assert(row[1] >= -1e-9 && row[1] <= 100 + 1e-9);
        if (id === "DYN-04")
          assert(
            Math.abs(
              row.slice(1).reduce((a, b) => a + b) -
                inputs.m * 9.80665 -
                inputs.down,
            ) < 1e-7,
          );
      }
      if (id === "PWR-01") assert(Math.abs(run.residual) < 1e-8);
      if (id === "THM-01") assert(Math.abs(run.residual) < 1e-4);
      if (id === "STR-01") assert(run.meshes.at(-1).relativeError < 1e-5);
    }
  }
});
