const test = require("node:test");
const assert = require("node:assert/strict");
const H = require("../scripts/history_view/history-model.js");
const zlib = require("node:zlib"),
  crypto = require("node:crypto");
const frame = (o) => Buffer.from(JSON.stringify(o));
const hash = (b) => crypto.createHash("sha256").update(b).digest("hex");
function fixtures() {
  const race = frame({
    v: 1,
    year: 2003,
    round: 1,
    rows: [["1", "1", "x", "a", 2, "s", "1", 10, false]],
    timing: { 1: [null, 9] },
  });
  const names = frame({ v: 1, year: 2003, drivers: { x: "A" }, teams: { a: "B" } });
  const season = frame({ v: 1, year: 2003, lookup: hash(names), events: [[1, "Race", hash(race)]] });
  return {
    files: { "2003.gz": season, "2003/1.gz": race, "2003/names.gz": names },
    years: { 2003: hash(season) },
  };
}
test("routes reject invalid, duplicate and impossible selections", async () => {
  for (const q of [
    "year=1949",
    "year=2027",
    "year=199x",
    "round=25",
    "round=1.1",
    "type=sprint",
    "year=2000&year=2024",
    "round=0",
  ])
    assert.throws(() => H.request(new URLSearchParams(q)));
  assert.deepEqual(H.request(new URLSearchParams()), { year: 2024, round: 7 });
  const { files, years } = fixtures();
  await assert.rejects(H.loader((n) => files[n], years).load(2003, 2), /did not take place/);
});
test("gzip, already-inflated, corrupt, missing and retry", async () => {
  const { files, years } = fixtures();
  let mode = "raw";
  const load = H.loader((n) => {
    if (mode === "missing") throw Error("missing");
    if (mode === "altered") return Buffer.from("[]");
    if (mode === "truncated") return zlib.gzipSync(files[n]).subarray(0, 10);
    return mode === "gzip" ? zlib.gzipSync(files[n]) : files[n];
  }, years).load;
  for (mode of ["raw", "gzip", "missing", "altered", "truncated", "raw"]) {
    if (["raw", "gzip"].includes(mode)) assert.equal((await load(2003, 1)).rows[0].name, "A");
    else await assert.rejects(load(2003, 1));
  }
});
test("late response cannot replace the latest selection, even if transport ignores abort", async () => {
  const { files, years } = fixtures();
  let done, signal;
  const loader = H.loader((name, s) => {
    if (done) return files[name];
    signal = s;
    return new Promise((r) => {
      done = () => r(files[name]);
    });
  }, years);
  const a = loader.load(2003, 1);
  assert.equal((await loader.load(2003, 1)).race.round, 1);
  assert.equal(signal.aborted, true);
  done();
  assert.equal(await a, null);
});
test("missing or disputed laps never become a full-window gain", () => {
  const a = [9, null, 8],
    b = [5, 9, 10];
  assert.deepEqual(
    H.compare(a, b, 1, 3).pairs.map((r) => r.delta),
    [-4, null, 2],
  );
  assert.equal(H.compare(a, b, 1, 3).gain, null);
  assert.equal(H.compare(a, b, 3, 3).gain, 2);
  for (const pair of [
    [-1, 3],
    [2, 5],
    [3, 2],
    [0, 1],
    [1.2, 3],
  ])
    assert.throws(() => H.compare(a, b, ...pair));
  assert.throws(() => H.compare(a, a, 1, 3));
});
test("car 51 link fails on an ambiguous identity or an altered event", async () => {
  const fixture = { race: { year: 2026, raceId: 1188 }, data: { results: [], clean_laps: [] } };
  assert.throws(() => H.localRows(fixture, new Map(), new Map(), new Map()), /Ambiguous/);
  await assert.rejects(H.openPack(new Blob(["other"])), /original/);
});

test("finish constraint requires complete unique laps, exact clock, car and driver", () => {
  function caseOf(edit) {
    // Synthetic durations constructed to reach the published winner's clock.
    const row = { name: "Alain Prost", id: 1, no: "11", laps: 60, times: Array(59).fill(96000) };
    const item = { name: row.name, id: 1, lap: 60, variants: [{ ms: 102857 }, { ms: 102856 }] };
    const view = { rows: [row], disputes: [item] };
    edit?.(row, item, view);
    const original = row.times.slice();
    H.reviewTimes(1988, 1, view);
    assert.deepEqual(row.times, original);
    return item.reviewed;
  }
  assert.equal(caseOf(), 102857);
  for (const mutate of [
    (r) => (r.times[12] = undefined),
    (r) => r.laps--,
    (r) => (r.no = "1"),
    (r) => (r.name = "Someone else"),
    (r) => r.times[5]++,
    (r) => r.times.push(5),
    (_, i) => (i.lap = 70),
    (_, i, v) => v.disputes.push({ ...i }),
    (_, i) => (i.variants[1].ms = -1),
    (r, _, v) => v.rows.push({ ...r }),
  ])
    assert.equal(caseOf(mutate), undefined);
});
test("an agreed duration does not settle a disputed position, and the converse holds", () => {
  const rows = ["Satoru Nakajima", "Philippe Alliot"].map((name, id) => ({
    name,
    id,
    no: String(id + 2),
    times: [],
    laps: 30,
  }));
  const disputes = rows.map(({ id, name }) => ({
    id,
    name,
    lap: 24,
    variants: [
      { position: 12, ms: 90 },
      { position: 11, ms: id ? 90 : 91 },
    ],
  }));
  H.reviewTimes(1988, 1, { rows, disputes });
  assert.equal(disputes[0].position, 12);
  assert.equal(disputes[0].reviewed, undefined);
  assert.equal(disputes[1].reviewed, 90);
  assert.equal(disputes[1].position, 11);
  assert.equal(rows[1].times.length, 0);
});

test("a published fastest lap can be the shorter candidate and requires all keys", () => {
  const review = (modify) => {
    const row = { id: 13, no: "30", name: "Philippe Alliot", laps: 42, times: [] };
    const d = { id: 13, name: row.name, lap: 41, variants: [{ ms: 99273 }, { ms: 98740 }] };
    modify?.(row, d);
    H.reviewTimes(1989, 1, { rows: [row], disputes: [d] });
    assert.equal(row.times.length, 0);
    return d.reviewed;
  };
  assert.equal(review(), 98740);
  for (const change of [
    (r) => (r.no = "31"),
    (_, d) => (d.lap = 40),
    (_, d) => d.variants[1].ms++,
    (r, d) => (r.name = d.name = "Other"),
  ])
    assert.equal(review(change), undefined);
});
