"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const season = require("../site/assets/season-utils.js");
const passport = require("../site/circuits/circuits.js");
const calendar = require("../data/calendar_2027.json");

test("Circuit Passport rejects incomplete and repeated calendar rounds", () => {
  assert.equal(passport.validateCalendar(calendar,season).length,24);
  const withoutRound = {...calendar,races:calendar.races.slice(1)};
  assert.equal(passport.validateCalendar(withoutRound,season),null);
  const spoofed = {...calendar,races:calendar.races.map(x=>({...x,round:1}))};
  assert.equal(passport.validateCalendar(spoofed,season),null);
});

test("passport selects only known race rounds and carries published session times", () => {
  const races=passport.validateCalendar(calendar,season);
  assert.equal(passport.selectRace(races,1).name,calendar.races[0].name);
  assert.equal(passport.selectRace(races,"24").round,24);
  assert.equal(passport.selectRace(races,0),null);
  assert.equal(passport.selectRace(races,25),null);
  assert.equal(passport.selectRace(races,"1%20javascript:"),null);
  assert.deepEqual(passport.sessionsFor(races[0]).map(x=>x.key),["sprint","qualifying","race"]);
  assert.ok(passport.sessionsFor(races[0]).every(x=>races[0][x.key+"_start_utc"]));
  for(const item of races) {
    assert.ok(item.venue_timezone);
    assert.ok(item.track_id);
  }
});

const fs = require("node:fs"),
  path = require("node:path"),
  vm = require("node:vm");
const read = (file) =>
  fs.readFileSync(path.join(__dirname, "../site/assets", file), "utf8");
const unpack = (name) =>
  JSON.parse(
    require("node:zlib").gunzipSync(Buffer.from(read(name + ".b64"), "base64")),
  );
const window = {};
for (const file of ["layouts.js", "reference.js"])
  vm.runInNewContext(read(file), { window });
const layouts = window.lapLayouts.concat(window.archiveLayouts);
test("Every reference lap reaches the line at the sum of recorded sector times", () => {
  const traces = unpack("laps3d");
  assert.equal(traces.length, layouts.length);
  traces.forEach((series, i) => {
    assert.equal(series[0][0], 0);
    assert.equal(
      series.at(-1)[0],
      Math.round(layouts[i].splits.reduce((a, b) => a + b) * 1000),
    );
    assert.equal(series.at(-1)[5], 30000);
    series.forEach(([ms, speed, brake, throttle, gear, dist, z], j) => {
      assert.ok(
        [ms, speed, brake, throttle, gear, dist, z].every(Number.isFinite),
      );
      assert.ok(throttle >= 0 && throttle <= 100 && [0, 1].includes(brake));
      if (j) assert.ok(ms >= series[j - 1][0] && dist >= series[j - 1][5]);
    });
  });
});
test("Every tour venue has a flag and a decodable local scenery layer", () => {
  const places = JSON.parse(read("places.json")),
    flags = JSON.parse(read("flags.json"));
  assert.equal(places.length, layouts.length);
  assert.equal(places[18][3], "Austin");
  places.forEach(([lon, lat, code], i) => {
    assert.ok(Math.abs(lon) <= 180 && Math.abs(lat) <= 90);
    assert.match(flags[code], /^data:image\/svg\+xml;base64,/);
    const art = unpack("scenery-" + Math.floor(i / 4))[i];
    assert.ok(art.length > 0);
    for (const [type, height, ...xy] of art) {
      assert.ok([1, 2, 3, 4].includes(type));
      assert.ok(
        Number.isFinite(height) &&
          xy.length % 2 === 0 &&
          xy.every(Number.isFinite),
      );
    }
  });
});
