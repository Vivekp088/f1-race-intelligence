const test = require("node:test"),
  assert = require("node:assert/strict"),
  m = import("../site/labs/lap.mjs");
const near = (a, b, tol = 1e-7) =>
  assert.ok(Math.abs(a - b) <= tol, [a, b, tol].join(" "));
test("SIM-01: closed road, boundary clearance, shortest radius and least curvature", async () => {
  const { lane, lines, car } = await m;
  for (let course = 0; course < 3; course++)
    for (const width of [6, 14, 20]) {
      const road = lane(course, width),
        r = lines({ ...car, line: 3, course, width });
      for (const xy of r.alternatives)
        xy.forEach(([x, y], i) =>
          assert(
            Math.hypot(x - road.xy[i][0], y - road.xy[i][1]) <=
              road.margin + 1e-9,
          ),
        );
      const a = r.rows[0],
        b = r.rows.at(-1);
      for (const k of [1, 3, 7, 8, 9]) near(a[k], b[k]);
      const rows = r.table.data;
      for (const row of rows) {
        assert(rows[3][1] <= row[1]);
        assert(rows[1][2] <= row[2]);
        assert(rows[2][3] <= row[3]);
      }
      if (course === 2)
        near(rows[1][2], 2 * Math.PI * (110 - road.margin), 0.023);
    }
});
test("SIM-02: analytic circle and straight, monotone refinement and lateral grip", async () => {
  const { geometry, course, car, envelope } = await m;
  const mu = 1.3,
    p = { ...car, cd: 0, cl: 0, mu };
  const target = Math.sqrt(110 * mu * 9.80665);
  const circle = geometry(course(2)),
    r = envelope(circle, p);
  near(circle.L / r.time, target, 1e-6);
  const straight = envelope({ ds: [10, 10, 10, 10], k: [0.02, 0, 0, 0] }, p);
  near(
    (straight.rows[2][1] ** 2 - straight.rows[1][1] ** 2) / 3.6 ** 2,
    2 * mu * 9.80665 * 10,
  );
  const t = [120, 240, 480, 960].map(
    (n) => envelope(geometry(course(0, n))).time,
  );
  assert(
    Math.abs(t[1] - t[0]) > Math.abs(t[2] - t[1]) &&
      Math.abs(t[3] - t[2]) < 0.02,
  );
  const T = geometry(course(0));
  envelope(T, p)
    .rows.slice(0, -1)
    .forEach((row, i) =>
      assert((row[1] / 3.6) ** 2 * Math.abs(T.k[i]) <= p.mu * 9.80665 + 1e-8),
    );
  assert.throws(() => envelope(T, { ...p, kw: -5 }));
  assert.throws(() => geometry([[NaN, 0]]));
});
test("PWR-02: deterministic, power & energy feasible and no worse than even", async () => {
  const { deploy } = await m;
  for (const [kw, budget, limit] of [
    [480, 0, 350],
    [400, 0.2, 150],
    [480, 2, 250],
    [520, 4, 0],
  ]) {
    const p = { course: 0, kw, budget, limit },
      a = deploy(p);
    assert.deepEqual(a.plan, deploy(p).plan);
    assert(
      a.rows.every((r) => r[6] <= budget + 1e-8 && r[5] >= 0 && r[5] <= limit),
    );
    assert(a.stats["Lap · s"] <= a.even);
  }
});
test("AERO-03: identity, Pareto filtering and invalid input", async () => {
  const { aeroStudy, front } = await m;
  const { trial } = await import("../site/labs/studies.mjs");
  const p = { course: 0, mass: 800, bias: 0, dc: 0, dl: 0 };
  near(aeroStudy(p).stats["vs stock · s"], 0);
  assert.throws(() => trial("AERO-03", { ...p, dc: -3 }));
  assert.deepEqual(
    front(
      [
        [1, 1],
        [2, 1],
        [0.5, 2],
      ],
      0,
      1,
    ),
    [
      [1, 1],
      [0.5, 2],
    ],
  );
});
test("SIM-04: coverage, clock units and consistent distance on a circle", async () => {
  const { course, profile } = await m;
  const p = { track: 0, mu: 1.55, step: 10, smoothing: 1, eff: 60 };
  assert.throws(() => profile(p, []));
  const r = profile(p, [
    { xy: course(2), name: "Circle", year: 2026, meters: Math.PI * 220 },
  ]);
  near(r.table.data[0][1], 1000 / 110, 0.04);
  near(r.stats["Braking · %"], 0);
  near(r.stats["Drive · %"], 0);
  assert.equal(r.coverage.realTelemetry, false);
});
