"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const {raceLapNumbers, momentRows, automaticInsights} = require("../site/demo/moments.js");

const state = {
  session: {session_key: 9987, date_start: "2025-04-13T15:00:00Z"},
  drivers: [{number: 1, code: "AAA"}, {number: 2, code: "BBB"}],
  laps: [
    {driver: "AAA", lap: 1, seconds: 92, s1: 30, s2: 31, s3: 31, trap: 302, pitOut: false},
    {driver: "BBB", lap: 1, seconds: 93, s1: 30, s2: null, s3: 31, trap: null, pitOut: false},
    {driver: "AAA", lap: 2, seconds: 92.1, s1: 30, s2: 31, s3: 31.1, pitOut: true},
    {driver: "AAA", lap: 3, seconds: 92.2, s1: 30, s2: 31, s3: 31.2, pitOut: false},
    {driver: "BBB", lap: 3, seconds: 93.2, s1: 31, s2: 31, s3: 31.2, pitOut: false},
  ],
  events: [
    {lap_number: 3, message: "YELLOW FLAG"},
    {lap_number: null, message: "UNKNOWN LAP"},
  ],
  pits: [{driver_number: 1, lap_number: 3, pit_duration: 22.5}],
  stints: [
    {driver_number: 1, lap_start: 1, lap_end: 2, compound: "MEDIUM"},
    {driver_number: 1, lap_start: 3, lap_end: 6, compound: "HARD"},
    {driver_number: 2, lap_start: 1, lap_end: 6, compound: "SOFT"},
  ],
};
test("lap selector only lists published lap numbers for selected drivers", () => {
  assert.deepEqual(raceLapNumbers(state.laps, ["AAA","BBB"]), [1,2,3]);
  assert.deepEqual(raceLapNumbers(state.laps, ["BBB"]), [1,3]);
  assert.deepEqual(raceLapNumbers(state.laps, ["ZZZ"]), []);
});
test("selected lap shows only actual published timing, tyre context and relevant events", () => {
  const moment = momentRows(state, 3, ["AAA","BBB"]);
  assert.equal(moment.timing.length, 2);
  assert.equal(moment.timing[0].compound, "HARD");
  assert.equal(moment.timing[1].compound, "SOFT");
  assert.equal(moment.timing[0].formatted, "1:32.200");
  assert.equal(moment.events.length, 3);
  assert.match(moment.events.find(x => x.source.includes("Inferred")).description, /HARD/);
  assert.ok(!moment.events.some(x => /UNKNOWN LAP/.test(x.description)));
});
test("missing sectors, pit records and laps stay unavailable rather than invented", () => {
  const one = momentRows(state, 1, ["BBB"]);
  assert.equal(one.timing[0].sector2, null);
  assert.equal(one.timing[0].compound, "SOFT");
  assert.equal(one.events.length, 0);
  const none = momentRows(state, 5, ["BBB"]);
  assert.equal(none.timing.length, 0);
  assert.equal(none.events.length, 0);
  assert.deepEqual(momentRows(state, -2, ["AAA"]), {timing: [], events: []});
});
test("insights require adequate sample counts and only report clean measured laps", () => {
  const rows = [];
  for (let lap=1;lap<=6;lap++) {
    rows.push({driver:"AAA",lap,seconds:90+lap*.10,clean:true});
    rows.push({driver:"BBB",lap,seconds:92+lap*.11,clean:true});
  }
  rows.push({driver:"AAA",lap:7,seconds:200,clean:false});
  const insights = automaticInsights(rows, ["AAA","BBB"]);
  assert.equal(insights.length, 3);
  assert.match(insights[0].value,/AAA/);
  assert.match(insights[1].value,/AAA/);
  assert.match(insights[2].value,/AAA/);
  assert.ok(insights.every(x => x.source));
  const short = automaticInsights(rows.slice(0,8), ["AAA","BBB"]);
  assert.equal(short.length, 1, "four clean laps per driver cannot support comparative consistency claims");
  assert.match(short[0].label, /Fastest selected clean/);
});
test("empty inputs yield no automatic claims", () => {
  assert.deepEqual(automaticInsights([],["AAA","BBB"]),[]);
  assert.deepEqual(raceLapNumbers([],["AAA"]),[]);
  assert.equal(momentRows({drivers:[],laps:[],events:[],pits:[],stints:[]},1,["AAA"]).events.length,0);
});
