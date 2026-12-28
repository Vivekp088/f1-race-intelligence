const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path"),
  crypto = require("node:crypto"),
  m = import("../site/labs/decisions.mjs");

test("TEL-06 excludes late starts, penalizes overlap and minimizes conflicts", async () => {
  const { release } = await m;
  const p = {
    remaining: 240,
    out: 115,
    jitter: 0,
    phase: 42,
    interval: 16,
    cars: 8,
    guard: 4,
  };
  const r = release(p);
  assert.equal(r.rows[15][2], 0);
  assert.equal(r.rows[15][1], 100);
  for (const jitter of [0, 8, 20]) {
    const a = release({ ...p, jitter });
    assert.equal(a.rows.length, p.remaining - p.out - jitter);
    assert.ok(
      a.rows.every(
        ([wait, risk, gap, start, spare]) =>
          wait >= 0 &&
          risk >= 0 &&
          risk <= 100 &&
          gap >= 0 &&
          start + jitter < p.remaining &&
          spare > 0,
      ),
    );
    assert.equal(a.stats["Risk · %"], Math.min(...a.rows.map((row) => row[1])));
  }
  assert.throws(
    () => release({ ...p, remaining: 135, jitter: 20 }),
    RangeError,
  );
});

test("SIM-03 pairs each draw, repeats by seed and rejects invalid stops", async () => {
  const { race, pitPlan } = await m;
  const p = {
      seed: 2025,
      plan: 0,
      first: 21,
      second: 32,
      rain: 15,
      caution: 35,
      loss: 23,
      traffic: 3,
      deg: 0.06,
    },
    ref = { laps: 57, pace: 97, stops: [14, 32] };
  assert.ok(race(p, ref).rows.every((row) => row[1] === 0));
  for (const code of [0, 1, 2, 3])
    assert.equal(new Set(pitPlan(code, 14, 32).tires).size >= 2, true);
  for (const a of [
    [2, 5, 5],
    [2, 9, 8],
    [0, 0, 0],
    [1, 57, 0],
    [2, 21, 57],
    [3, 5.5, 50],
  ])
    assert.throws(() => pitPlan(...a), RangeError);
  const sim = (seed) => race({ ...p, first: 14, plan: 2, seed }, ref),
    a = sim(8);
  assert.equal(a.rows.length, 320);
  assert.deepEqual(a, sim(8));
  assert.notDeepEqual(a.rows, sim(9).rows);
  assert.ok(
    a.rows.every(
      (row, i) => row[1] === row[3] && (!i || row[1] >= a.rows[i - 1][1]),
    ),
  );
  assert.throws(() => race(p, null));
});

test("THM-02 conserves energy and pressure work within the turbulent range", async () => {
  const { ductPoint, duct } = await m;
  const p = { v: 18, wall: 75, length: 0.8, loss: 1.4, d: 36 };
  for (const v of [10, 18, 26]) {
    const rows = duct({ ...p, v }).rows;
    assert.equal(rows.length, 21);
    for (const [d, Q, dp, work, out, re] of rows) {
      const { mdot } = ductPoint({ ...p, v }, d);
      assert.ok(re > 1e4 && re <= 1e5 && out > 25 && out < p.wall);
      assert.ok(Math.abs(mdot * 1005 * (out - 25) - Q) < 1e-9);
      assert.ok(Math.abs((dp * mdot) / 1.18 - work) < 1e-9);
    }
  }
  assert.ok(ductPoint({ ...p, v: 20 }, 36).dp > ductPoint(p, 36).dp);
  for (const edit of [{ v: 1 }, { length: 0.1 }, { wall: 25 }, { loss: -1 }])
    assert.throws(() => ductPoint({ ...p, ...edit }, 36));
});
test("STR-02 reproduces a panel, rejects infeasible designs and identifies the frontier", async () => {
  const { panelStudy, panelPoint } = await m;
  const p = {
    span: 500,
    load: 200,
    core: 16,
    shear: 50,
    maxSag: 2,
    massLimit: 200,
    angle: 45,
    material: 0,
  };
  const a = panelStudy(p),
    b = panelPoint(p, 16, 45, 0);
  assert.equal(b.mass, 141.5);
  assert.equal(a.rows[a.initial][1], b.sag);
  assert.equal(a.scatter.length, 266);
  assert.ok(b.sag > panelPoint(p, 18, 45, 0).sag);
  assert.ok(a.scatter.some((row) => row[2]));
  for (const [mass, sag, front] of a.scatter) {
    const feasible = mass <= p.massLimit && sag <= p.maxSag;
    assert.equal(
      !!front,
      feasible &&
        !a.scatter.some(
          ([x, y]) => x <= mass && y <= sag && (x < mass || y < sag),
        ),
    );
  }
  const none = panelStudy({ ...p, massLimit: 1 });
  assert.equal(none.stats.Feasible, 0);
  assert.equal(none.table.data.length, 1);
  assert.match(none.warning, /No design/);
});
test("OBS-02 preserves source and clock, isolates faults and counts threshold ties", async () => {
  const { faultStudy, detection } = await m;
  const root = path.join(__dirname, "../site");
  const report = JSON.parse(
    fs.readFileSync(path.join(root, "labs/scores.json")),
  );
  const input = fs.readFileSync(path.join(root, "assets/suzuka-10006-24.json"));
  assert.equal(
    report.source,
    crypto.createHash("sha256").update(input).digest("hex"),
  );
  assert.ok(Date.parse(report.train_before) < Date.parse(report.test_from));
  assert.deepEqual([report.fit, report.calibration], [311, 112]);
  const original = report.scenarios[0];
  const held = JSON.parse(input)["4"].car_data.filter(
    (r) => Date.parse(r[0]) >= Date.parse(report.test_from),
  );
  assert.equal(held.length, 117);
  for (const [mode, rows] of report.scenarios.entries()) {
    assert.equal(rows.length, held.length);
    rows.forEach(([s, label, r, f, , gap], i) => {
      assert.ok(
        Math.abs(s - (Date.parse(held[i][0]) - Date.parse(held[0][0])) / 1000) <
          0.002,
      );
      assert.ok(mode === 7 || label === 0 || label === mode);
      assert.ok(r >= 0 && r <= 100 && f >= 0 && f <= 100);
      assert.equal(gap, original[i][5]);
    });
    const a = faultStudy({ mode, cut: 98, which: 0 }, report);
    for (const v of [a.rules, a.forest])
      assert.equal(v.tp + v.fp + v.fn + v.tn, 117);
    if (mode === 0) assert.equal(a.rules.recall, null);
    if (mode === 7)
      assert.deepEqual(
        [a.rules.tp, a.rules.fp, a.forest.tp, a.forest.fp],
        [25, 6, 7, 6],
      );
  }
  const d = detection(
    [
      [0, 0, 99],
      [1, 1, 80],
      [1.25, 1, 98],
      [2, 0, 0],
      [3, 2, 0],
    ],
    2,
    98,
  );
  assert.deepEqual(
    [d.tp, d.fp, d.fn, d.tn, d.latency, d.detected],
    [1, 1, 2, 1, 0.25, 1],
  );
});
