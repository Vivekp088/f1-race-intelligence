const test = require("node:test"),
  assert = require("node:assert/strict");
const { events } = require("../data/lab-weekends.json").rows,
  conditions = require("../data/lab-conditions.json");
const score = import("../site/labs/championship.mjs"),
  podium = import("../site/labs/podium.mjs"),
  weather = import("../site/labs/conditions.mjs");
const within = (actual, expected, tol = 1e-9) =>
  assert.ok(
    Math.abs(actual - expected) < tol,
    actual + " differs from " + expected,
  );
const official = { scale: 0, sprints: 1, fast: 0, year: 2025, round: 24 };
test("DS-01 every round and GP/sprint award reconciles to published standings", async () => {
  const { standings } = await score;
  assert.equal(events.length, 93);
  let checked = 0;
  for (const { year, round, totals } of events) {
    const { table, held } = standings(events, { ...official, year, round });
    assert.deepEqual(held, []);
    assert.equal(table.length, Object.keys(totals).length);
    for (const r of table) {
      assert.equal(r.score, totals[r.code]);
      if (!r.shared) assert.equal(r.rank, r.actualRank);
      checked++;
    }
  }
  assert.equal(checked, 1995);
  const standings25 = standings(events, official).table;
  assert.deepEqual(
    standings25.slice(0, 3).map((a) => a.score),
    [423, 421, 410],
  );
  assert.equal(
    standings25.reduce((s, r) => s + r.bonus, 0),
    0,
  );
  const test = standings(events, { ...official, scale: 2 }).table;
  assert.deepEqual(
    test.slice(0, 2).map((r) => [r.code, r.score, r.places[0]]),
    [
      ["VER", 165, 8],
      ["NOR", 165, 7],
    ],
  );
});
test("DS-01 bonus eligibility, shared ranks, qualifying fallback, DSQ, partial results and rejection of unmapped adjustments", async () => {
  const { standings, rank, bonus } = await score;
  assert.equal(bonus(10, 1), 1);
  assert.equal(bonus(11, 1), 0);
  assert.equal(bonus("DSQ", 1), 0);
  const a = { score: 0, places: [0, 0], qual: [1, 0] },
    b = { ...a, qual: [0, 1] };
  assert.equal(rank(a, b, 2025), 0);
  assert.ok(rank(a, b, 2026) < 0);
  const race = {
    year: 2025,
    round: 1,
    results: [
      ["AAA", "A", 1, 12.5, 1],
      ["BBB", "B", "DSQ", 0, 0],
      ["CCC", "C", "DNF", 0, 0],
    ],
    sprint: [],
    totals: { AAA: 12.5, BBB: 0, CCC: 0 },
  };
  const run = () =>
    standings([race], { ...official, round: 1, scale: 1, fast: 2 });
  assert.deepEqual(run().held, ["R1 GP"]);
  assert.equal(run().table[0].score, 12.5);
  assert.equal(run().table[2].rank, 2);
  race.totals.AAA = 8;
  assert.throws(run, /adjustment/);
});
test("DS-02 rolling form cuts off at the preceding event, including for teammates", async () => {
  const { samples, train } = await podium;
  const original = samples(events),
    altered = structuredClone(events);
  altered
    .filter((r) => r.year === 2026)
    .forEach((r) => {
      r.results.reverse();
      r.results.forEach((x) => (x[2] = "DNF"));
    });
  const changed = samples(altered);
  assert.deepEqual(train(original), train(changed));
  const form = (rs) =>
    rs
      .filter((r) => r.year === 2026 && r.round === 1)
      .map(({ driver, x }) => [driver, x]);
  assert.deepEqual(form(original), form(changed));
  assert.ok(original.every((r) => !r.asOf || r.asOf < r.date));
  assert.throws(() => samples(events.slice().reverse()), /Unordered/);
  assert.throws(() => train([{ date: "2025", year: 2024 }]));
});
test("DS-02 held-out Brier scores, calibration coverage, uncertainty and fixed normalization", async () => {
  const { samples, train, evaluate, predict, interval } = await podium;
  const rows = samples(events),
    m = train(rows);
  assert.equal(m.n, 919);
  assert.equal(m.through, "2024-12-08");
  assert.throws(() => predict(m, [1.5, 0, 1]));
  assert.throws(() => evaluate(rows, m, 2024));
  assert.deepEqual(interval(0, 0), [null, null]);
  for (const [y, n, b, base] of [
    [2025, 480, 0.07843631919, 0.12750002664],
    [2026, 506, 0.08828847979, 0.11795902357],
  ]) {
    const r = evaluate(rows, m, y);
    assert.equal(r.n, n);
    within(r.brier, b);
    within(r.baseline, base);
    assert.equal(
      r.bins.reduce((a, v) => a + v.n, 0),
      n,
    );
    assert.ok(r.results.every((t) => t.p > 0 && t.p < 1));
    assert.ok(
      r.bins.every(
        (q) =>
          !q.n ||
          (q.bounds[0] >= 0 &&
            q.bounds[1] <= 1 &&
            q.observed >= q.bounds[0] &&
            q.observed <= q.bounds[1]),
      ),
    );
  }
});
test("DS-03 matched laps, opposing signs, reproducible interval and missing start", async () => {
  const { comparison } = await weather;
  const settings = { pair: 0, ageGap: 2, window: 57, flip: 0 };
  for (const e of conditions.events) {
    const race = events.find((r) => r.year === 2025 && r.round === e.round);
    for (const [pair] of e.pairs.entries()) {
      const c = comparison(e, race, { ...settings, pair });
      assert.equal(
        c.n + Object.values(c.excluded).reduce((s, v) => s + v, 0),
        56,
      );
      for (const { a, b } of c.pairs) {
        assert.equal(a.lap, b.lap);
        assert.ok(!a.flag && !b.flag);
        assert.equal(a.tire, b.tire);
        assert.equal(a.rain, b.rain);
        assert.ok(Math.abs(a.age - b.age) <= 2);
      }
      const swap = comparison(e, race, { ...settings, pair, flip: 1 });
      within(c.pace, -swap.pace);
    }
    assert.equal(comparison(e, race, { ...settings, window: 2 }).pace, null);
    assert.deepEqual(comparison(e, race, { ...settings, window: 5 }).bounds, [
      null,
      null,
    ]);
  }
  const e = conditions.events[0],
    a = events.find((r) => r.session === 9693),
    m = comparison(e, a, settings);
  assert.deepEqual(
    [m.n, m.pace, m.bounds, m.qual.delta],
    [33, -0.117, [-0.542, 0.061], -0.084],
  );
  assert.equal(comparison(e, a, { ...settings, pair: 1 }).start[1], null);
  assert.throws(() => comparison(e, events[0], settings));
});
test("DS-04 UTC reconstruction, clock boundaries and missing observations", async () => {
  const { weather: align } = await weather;
  const lap = conditions.events[0].drivers.NOR.samples[0];
  const [row] = align([lap]);
  assert.equal(new Date(row.start).toISOString(), "2025-03-16T04:18:22.974Z");
  assert.equal(new Date(row.at).toISOString(), "2025-03-16T04:18:30.826Z");
  for (const offset of [-1, lap[2], null]) {
    const a = lap.slice();
    a[8] = offset;
    const [gap] = align([a]);
    assert.equal(gap.valid, false);
    assert.equal(gap.rain, null);
    assert.equal(gap.track, null);
  }
  assert.equal(
    align(conditions.events[0].drivers.NOR.samples).filter((v) => v.valid)
      .length,
    56,
  );
  assert.equal(
    align(conditions.events[1].drivers.NOR.samples).filter((v) => v.valid)
      .length,
    47,
  );
  const bahrain = require("../data/bahrain-tires.json").drivers;
  for (const [d, o] of Object.entries(conditions.events[1].drivers))
    assert.equal(o.digest, bahrain[d].source_sha256);
});
test("DS-05 query counts, filters, resource caps and spreadsheet escaping", async () => {
  const { query } = await score;
  const p = { year: 2025, kind: 0, metric: 1, minimum: 1 };
  const a = query(events, p);
  assert.equal(a[0].key, "VER");
  assert.equal(a[0].wins, 8);
  assert.equal(
    a.reduce((v, r) => v + r.n, 0),
    480,
  );
  assert.equal(
    query(events, { ...p, venue: "Melbourne", team: "McLaren", minimum: 2 })
      .length,
    0,
  );
  assert.equal(query(events, { ...p, kind: 1, metric: 2 })[0].key, "McLaren");
  assert.throws(() => query(Array(101), p));
  assert.throws(() => query(events, { ...p, minimum: 25 }));
  const { csv } = await import("../site/labs/investigate.js");
  assert.equal(csv("   =1+1"), '"\'   =1+1"');
  assert.equal(csv(-12), '"-12"');
});
