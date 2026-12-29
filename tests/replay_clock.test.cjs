const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const zlib = require("node:zlib");
const restoreClock = require("../site/assets/replay-clock.js");
const Ghost = require("../site/assets/ghost.js");
const read = (name) => fs.readFileSync(__dirname + "/../site/assets/" + name, "utf8");
const window = {};
for (const script of ["catalogue", "snapshots", "openings"])
  vm.runInNewContext(read(script + ".js"), { window });
const shards = new Map();
function replay(race) {
  const file = window.lapFiles[race.id];
  if (!shards.has(file)) shards.set(file, JSON.parse(zlib.gunzipSync(Buffer.from(read(file), "base64"))));
  const [rows] = shards.get(file)[race.id];
  const laps = rows.map(([driver_number, lap_number, ms, , , , , , start]) => ({
    driver_number,
    lap_number,
    lap_duration: ms && ms / 1000,
    date_start: start && new Date(start).toISOString(),
  }));
  return Ghost.build(
    race,
    { laps },
    race.drivers.map((d) => d[0]),
    1,
    race.laps,
    { splits: [1, 1, 1] },
    window.openingLaps,
    true,
  );
}
test("Imola 2024 NOR lap 54 restores both the original link and full precision", () => {
  const m = replay(window.raceCatalogue.find((r) => r.id === 9515));
  const car = m.cars.find((c) => c.code === "NOR");
  assert.equal(Ghost.state(car, m.start + 4322.9).lap.n, 53);
  for (const t of ["4322.9", null, String(car.byLap.get(54).start - m.start)]) {
    const cursor = restoreClock(m, "NOR", 54, t);
    assert.equal(Ghost.state(car, m.start + cursor).lap.n, 54);
  }
  for (const t of ["4322.8", "4322.89", "0", "4332.9"]) assert.equal(restoreClock(m, "NOR", 54, t), +t);
  assert.equal(restoreClock(m, "NOR", 54, "Infinity"), 0);
  assert.equal(restoreClock(m, "NOR", 54, "-10"), 0);
});
test("all saved driver crossings survive URL serialization without moving playback", (t) => {
  let starts = 0,
    recovered = 0;
  assert.match(read("studio.js"), /q.set\("t", String\(cursor\)\)/);
  for (const race of window.raceCatalogue) {
    const m = replay(race);
    for (const car of m.cars)
      for (const l of car.laps) {
        const exact = l.start - m.start;
        const url = new URLSearchParams({ lap: l.n, t: String(exact) });
        const v = restoreClock(m, car.code, l.n, new URLSearchParams(url.toString()).get("t"));
        assert.equal(m.start + v, l.start);
        const legacy = exact.toFixed(1);
        if (+legacy < exact) {
          assert.equal(restoreClock(m, car.code, l.n, legacy), exact);
          recovered++;
        }
        starts++;
      }
  }
  assert.ok(starts > 90000);
  t.diagnostic(JSON.stringify({ starts, recovered }));
});
