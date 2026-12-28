const test = require("node:test"),
  assert = require("node:assert/strict");
const {
  score,
  pace,
  swing,
  restore,
  terms,
  matches,
  rules,
} = require("../site/learn/lab.js");
const course = require("../site/learn/course.json");
test("Full points apply only to supported seasons and classified ranks", () => {
  for (const year of [2025, 2026]) {
    assert.equal(score(year, "race", 1), 25);
    assert.equal(score(year, "race", 11), 0);
    assert.equal(score(year, "sprint", 8), 1);
    assert.equal(score(year, "sprint", 9), 0);
  }
  assert.equal(score(2027, "race", 1), null);
  assert.equal(score(2025, "race", 21), null);
  assert.equal(score(2026, "race", 22), 0);
  assert.equal(score(2026, "race", -1), null);
  assert.notEqual(rules[2025][1], rules[2026][1]);
});
test("Traffic reverses a call. Tyre crossover happens after lap 12.", () => {
  assert.ok(swing(2, 1, 0) > 0 && swing(2, 1, 1) < 0);
  assert.ok(
    pace(12, true) < pace(12, false) && pace(13, true) > pace(13, false),
  );
});
test("Discard unknown records, migrate old lists and deduplicate", () => {
  assert.deepEqual(restore(["a", "a", "b"], ["a"]), {
    v: 1,
    done: ["a"],
    last: null,
  });
  for (const value of [
    null,
    { v: 2, last: "a", done: ["a"] },
    { v: 1, done: "a" },
  ])
    assert.deepEqual(restore(value, ["a"]), { v: 1, done: [], last: null });
});
test("Every chapter has sources, an activity and valid glossary targets", () => {
  const ids = course.map((c) => c.slug);
  assert.equal(new Set(ids).size, 11);
  for (const l of course) {
    assert.ok(l.sources.length);
    assert.equal(l.interactionId, l.slug);
    for (const t of l.relatedTerms) assert.ok(ids.includes(terms[t][1]));
  }
  assert.ok(matches(" Virtual ", terms.VSC[0]));
});

// Exercise the integrated learning experiments in the existing Pages job.
require("./lab_models.cjs");
require("./vehicle_models.cjs");
require("./lap_models.cjs");
require("./decision_models.cjs");
require("./signal_models.cjs");
require("./science_models.cjs");
