"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const {validNumber, driversFrom, lapsFrom, lapPairs} = require("../site/demo/demo.js");

test("rejects missing and invalid provider numbers", () => {
  assert.equal(validNumber(null), null);
  assert.equal(validNumber(""), null);
  assert.equal(validNumber("not a number"), null);
  assert.equal(validNumber("-3", 0), null);
  assert.equal(validNumber("93.75", 30), 93.75);
});

const driverRows = [
  {driver_number: 1, name_acronym: "AAA", full_name: "First Driver"},
  {driver_number: 2, name_acronym: "BBB", full_name: "Second Driver"},
  {driver_number: 3, name_acronym: "<script>", full_name: "Unsafe"},
];
const lapRows = [
  {driver_number: 1, lap_number: 1, lap_duration: 93},
  {driver_number: 1, lap_number: 2, lap_duration: 92},
  {driver_number: 2, lap_number: 1, lap_duration: 92.2},
  {driver_number: 2, lap_number: 2, lap_duration: 93.2},
  {driver_number: 2, lap_number: 3, lap_duration: null},
];

test("normalization preserves valid identities and drops incomplete laps", () => {
  const drivers = driversFrom(driverRows);
  assert.deepEqual(drivers.map(x => x.code), ["AAA", "BBB"]);
  const laps = lapsFrom(lapRows, drivers);
  assert.equal(laps.length, 4);
  assert.ok(laps.every(x => x.driver === "AAA" || x.driver === "BBB"));
});

test("comparison is signed second minus first, on same lap numbers", () => {
  const laps = lapsFrom(lapRows, driversFrom(driverRows));
  const pairs = lapPairs(laps, "AAA", "BBB");
  assert.deepEqual(pairs.map(x => x.lap), [1, 2]);
  assert.ok(Math.abs(pairs[0].delta + .8) < 1e-8);
  assert.ok(Math.abs(pairs[1].delta - 1.2) < 1e-8);
  assert.deepEqual(lapPairs(laps,"AAA","AAA"), []);
});

test("pit out lap and duplicate laps do not inflate comparison", () => {
  const laps = lapsFrom([...lapRows, {driver_number: 1, lap_number: 2, lap_duration: 92, is_pit_out_lap: true}], driversFrom(driverRows));
  assert.deepEqual(lapPairs(laps,"AAA","BBB").map(x=>x.lap), [1]);
});
