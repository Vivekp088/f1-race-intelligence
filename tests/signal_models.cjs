const test = require("node:test"),
  assert = require("node:assert/strict"),
  tone = require("./rpm_fixture.cjs");
const fft = import("../site/labs/frequency.mjs");
test("PWR-04 covers the catalog keys, preserving unknowns and alternatives", () => {
  const { rows } = require("../data/lab-engines.json");
  assert.deepEqual(
    Object.keys(rows).map(Number),
    require("../data/season-cars.json")
      .map((r) => r.year)
      .sort((a, b) => a - b),
  );
  assert.deepEqual(rows[1956], []);
  assert.ok(Object.values(rows).some((a) => a.length > 1));
  assert.equal(rows[2004][0][2], "V10");
  assert.equal(rows[2025][0][2], "V6");
});
test("TEL-07 known four-stroke firing rates, harmonic selection and shift", async () => {
  const { pulses, analyze } = await fft;
  for (const cylinders of [4, 6, 8, 10, 12]) {
    const a = { scene: 1, rpm: 12000, cylinders, order: 1 };
    const result = analyze(pulses(a), a);
    assert.ok(
      result.rows.every(
        ([, hz, rpm, , shift]) =>
          Math.abs(hz - cylinders * 100) < 0.12 &&
          Math.abs(rpm - a.rpm) < 4 &&
          !shift,
      ),
    );
  }
  const a = { scene: 0, rpm: 12000, cylinders: 6, order: 1 };
  const shifted = analyze(pulses(a), a).rows.filter((r) => r[4]);
  assert.equal(shifted.length, 1);
  assert.ok(Math.abs(shifted[0][0] - 2) < 0.12);
  for (const scene of [2, 3])
    assert.ok(
      analyze(pulses({ ...a, scene }), a).rows.every(
        (r) => r[2] === null && !r[4],
      ),
    );
});
test("TEL-07 local PCM input is bounded and validated", async () => {
  const { wav, analyze, LIMIT } = await fft;
  const fixture = tone(),
    bytes = (b) => b.buffer.slice(b.byteOffset, b.byteOffset + b.length);
  const rows = analyze(wav(bytes(fixture)), { cylinders: 6, order: 2 }).rows;
  assert.ok(rows.every((r) => Math.abs(r[2] - 6000) < 3));
  for (const b of [
    tone(100, 9),
    tone(200, 0.25),
    fixture.subarray(1),
    Buffer.alloc(LIMIT + 1),
  ])
    assert.throws(() => wav(bytes(b)));
  for (const i of [4, 16, 20, 22, 28, 34, 40]) {
    const b = Buffer.from(fixture);
    b[i] ^= 255;
    assert.throws(() => wav(bytes(b)));
  }
});
test("OBS-03 delivery, deterministic holds, reference integrity and paired samples", async () => {
  const { incident, correlation } = await import("../site/labs/incident.mjs");
  const data = require("../site/assets/suzuka-10006-24.json"),
    scores = require("../site/labs/scores.json"),
    before = JSON.stringify([data, scores]);
  const p = {
    mode: 7,
    detector: 0,
    cut: 98,
    loss: 12,
    jitter: 120,
    buffer: 80,
    hold: 1,
    stride: 1,
    seed: 47,
  };
  const replay = (q) => incident(data, scores, { ...p, ...q }),
    a = replay();
  assert.deepEqual(a, replay());
  assert.equal(JSON.stringify([data, scores]), before);
  assert.ok(a.run.retained > 0);
  assert.equal(a.run.unknown, a.reference.unknown);
  assert.ok(replay({ buffer: 200 }).run.unknown < a.run.unknown);
  assert.equal(a.run.unknown, 59);
  assert.equal(a.run.hits, 9);
  assert.equal(a.run.alerts, 6);
  let last;
  for (const r of a.run.rows) {
    if (r.available) last = r;
    else {
      assert.equal(r.status, "Unknown");
      assert.equal(r.flagged, false);
      if (r.estimated) {
        assert.ok(r.t - last.t <= 1);
        assert.equal(r.shown, last.speed);
      } else assert.equal(r.shown, null);
    }
  }
  assert.equal(replay({ loss: 100 }).run.correlation, null);
  assert.equal(replay({ loss: 100 }).run.hits, 0);
  assert.equal(
    correlation([
      [1, 1],
      [2, 2],
      [3, 3],
      [4, 4],
      [null, 99],
    ]),
    null,
  );
  assert.throws(() => replay({ loss: 120 }));
  assert.throws(() => replay({ stride: 0 }));
});
