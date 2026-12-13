"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const v03 = require("../site/demo/v03.js");

const laps = [
  {driver:"AAA",lap:1,seconds:91,s1:30,s2:30,s3:31,trap:300,pitOut:false},
  {driver:"AAA",lap:2,seconds:92,s1:30,s2:31,s3:31,trap:301,pitOut:false},
  {driver:"AAA",lap:3,seconds:132,s1:45,s2:45,s3:42,trap:null,pitOut:false},
  {driver:"AAA",lap:4,seconds:93,s1:31,s2:31,s3:31,trap:302,pitOut:false},
  {driver:"AAA",lap:5,seconds:91,s1:30,s2:30,s3:31,trap:300,pitOut:false},
  {driver:"AAA",lap:6,seconds:92,s1:30,s2:31,s3:31,trap:301,pitOut:false},
  {driver:"AAA",lap:7,seconds:92,s1:30,s2:31,s3:31,trap:301,pitOut:false},
  {driver:"BBB",lap:1,seconds:93,s1:null,s2:32,s3:32,trap:null,pitOut:false},
  {driver:"BBB",lap:2,seconds:94,s1:31,s2:31,s3:32,trap:290,pitOut:true}
];
const flags = [
  {message:"YELLOW FLAG",lap_number:4,date:"2025-04-13T15:03:00Z"},
  {message:"GREEN FLAG",lap_number:5,date:"2025-04-13T15:04:00Z"}
];
const drivers = [{number:1,code:"AAA"},{number:2,code:"BBB"}];

test("clean-lap heuristic excludes pit-out, long and yellow laps, but not green flags", () => {
  const cleaned = v03.cleanLaps(laps, flags);
  assert.equal(cleaned.find(x=>x.driver==="AAA"&&x.lap===3).clean, false);
  assert.match(cleaned.find(x=>x.driver==="AAA"&&x.lap===3).excluded, /Long/);
  assert.equal(cleaned.find(x=>x.driver==="AAA"&&x.lap===4).clean, false);
  assert.equal(cleaned.find(x=>x.driver==="AAA"&&x.lap===5).clean, true);
  assert.equal(cleaned.find(x=>x.driver==="BBB"&&x.lap===2).clean, false);
  assert.equal(laps[0].clean, undefined, "input is not mutated");
});

test("pace and sector metrics use measured clean laps without filling missing speeds", () => {
  const pace = v03.paceSummary(laps, flags, ["AAA", "BBB"]);
  assert.equal(pace[0].driver, "AAA");
  assert.equal(pace[0].count, 5);
  assert.equal(pace[1].count, 1);
  assert.equal(pace[1].sd, null, "single-lap standard deviation unavailable");
  const sectors = v03.sectorSummary(laps, flags, ["AAA","BBB"]);
  assert.equal(sectors.find(x=>x.driver==="AAA").trap, 301);
  assert.equal(sectors.find(x=>x.driver==="BBB").s1, null);
  assert.equal(sectors.find(x=>x.driver==="BBB").trap, null);
});

test("stint pace uses within-stint lap index and only reports trends with five points", () => {
  const stints = v03.normalizedStints([
    {driver_number:1,lap_start:1,lap_end:7,compound:"MEDIUM"},
    {driver_number:2,lap_start:1,lap_end:2,compound:"SOFT"},
    {driver_number:9,lap_start:1,lap_end:3,compound:"WET"}
  ], drivers);
  assert.equal(stints.length, 2);
  const result = v03.stintPace(laps, flags, stints);
  assert.equal(result.find(x=>x.driver==="AAA").count, 5);
  assert.ok(Number.isFinite(result.find(x=>x.driver==="AAA").slope));
  assert.equal(result.find(x=>x.driver==="BBB").slope, null);
  assert.equal(result.find(x=>x.driver==="AAA").rows[0].age, 1);
});

test("story distinguishes provider pit records from inferred tyre transitions", () => {
  const rows = v03.storyRows({
    drivers, laps, events:flags,
    pits:[{driver_number:1,lap_number:4,pit_duration:24.3,date:"2025-04-13T15:08:00Z"}],
    stints:[{driver_number:1,lap_start:1,lap_end:3,compound:"MEDIUM"},
      {driver_number:1,lap_start:4,lap_end:7,compound:"HARD"}]
  });
  assert.equal(rows.length, 4);
  assert.equal(rows.filter(x=>x.type==="Pit entry").length, 1);
  assert.match(rows.find(x=>x.type==="Pit entry").source, /OpenF1/);
  assert.match(rows.find(x=>x.type==="Stint transition").source, /Inferred/);
  assert.ok(rows.every(x=>x.lap===null || x.lap > 0));
});

test("CSV exports quote values and neutralize spreadsheet formulas", () => {
  const data = v03.csv([{Driver:"AAA",Message:"=HYPERLINK(\"bad\")"},
    {Driver:"BBB",Message:"legitimate, quoted"}], ["Driver","Message"]);
  assert.ok(data.includes("'=HYPERLINK("));
  assert.ok(data.includes('""bad""'));
  assert.ok(data.includes('"legitimate, quoted"'));
});

test("empty optional datasets are handled without fabricated values", () => {
  assert.deepEqual(v03.paceSummary([],[],["AAA"]), []);
  assert.deepEqual(v03.stintPace([],[],[],["AAA"]), []);
  assert.deepEqual(v03.storyRows({drivers:[],events:[],pits:[],stints:[]}), []);
  assert.equal(v03.median([]), null);
  assert.equal(v03.stdev([4]), null);
});
