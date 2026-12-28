"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const {reading, drs, channelValue} = require("../site/assets/instruments.js");

test("DRS distinguishes activation, eligibility and gaps only in its era", () => {
  for (const code of [10,12,14]) assert.equal(drs(code), "Open");
  for (const code of [0,1]) assert.equal(drs(code), "Closed");
  for (const code of [null,undefined,2,3,9]) assert.equal(drs(code), "—");
  assert.equal(drs(8), "Eligible");
  assert.equal(channelValue({drs:8}, "drs", 2025), 0);
  assert.equal(channelValue({drs:10}, "drs", 2026), null);
  assert.equal(channelValue({drs:9}, "drs", 2025), null);
});
test("Missing channels and invalid switch codes never simulate zero or braking", () => {
  const missing = reading(null, 2026);
  assert.deepEqual(missing, {speed:null, gear:null, rpm:null, throttle:null, brake:"—", drs:null});
  for (const value of [null,104,NaN,-2,"0"]) assert.equal(channelValue({brake:value},"brake",2026),null);
  assert.equal(reading({n_gear:0,speed:0},2025).gear,0);
  assert.equal(channelValue({brake:false},"brake",2025),0);
  assert.equal(channelValue({brake:100},"brake",2025),1);
  assert.equal(channelValue({throttle:101},"throttle",2025),null);
  assert.equal(channelValue({n_gear:9},"n_gear",2025),null);
});
test("The offline Suzuka example uses only lap 24 and retains original switch readings", () => {
  const data = require("../site/assets/suzuka-10006-24.json");
  for (const [number,start,duration,count] of [[1,1743918001349,92291,336],[4,1743918003474,92717,338]]) {
    const rows = data[number].car_data;
    assert.equal(rows.length,count);
    let previous = start - 1;
    for (const [date,speed,rpm,brake,gear,throttle,code] of rows) {
      const t = Date.parse(date);
      assert(t > previous && t <= start+duration);
      previous=t;
      const values = reading({speed,rpm,brake,n_gear:gear,throttle,drs:code},2025);
      assert(!Object.values(values).some(v=>v==null || v==="—"));
    }
  }
});

const {longitudinalG, tireAt} = require("../site/assets/instruments.js");

test("Speed change gives signed longitudinal G and leaves unreliable windows blank", () => {
  const rows = [0, 0.25, 0.5].map(t => ({t, speed: 180 + t * 3.6 * 9.80665}));
  assert.ok(Math.abs(longitudinalG(rows, 1) - 1) < 1e-10);
  assert.ok(Math.abs(longitudinalG(rows.map(p => ({...p,speed:300-p.speed})), 1) + 1) < 1e-10);
  for (const i of [0,2]) assert.equal(longitudinalG(rows, i), null);
  for (const invalid of [{t:0}, {t:0.5}, {speed:null}, {speed:NaN}, {speed:-1}])
    assert.equal(longitudinalG([rows[0],{...rows[1],...invalid},rows[2]],1),null);
  assert.equal(longitudinalG([rows[0],rows[1],{t:2,speed:212}],1),null);
  assert.equal(longitudinalG(rows.map(p=>({...p,t:p.t/10})),1),null);
  assert.equal(longitudinalG(rows.map(p=>({...p,speed:120})),1),0);
});
test("Tire compound and stint lap require exactly one matching driver run", () => {
  const run = {driver_number:81,lap_start:15,lap_end:26,tyre_age_at_start:4,compound:"MEDIUM"};
  const stints = [run,{...run,lap_start:27,lap_end:36,compound:"HARD"}];
  assert.deepEqual(tireAt(stints,81,26),{compound:"MEDIUM",stintLap:12});
  assert.deepEqual(tireAt(stints,81,27),{compound:"HARD",stintLap:1});
  assert.equal(tireAt([...stints,run],81,20),null);
  assert.equal(tireAt(stints,81,14),null);
  assert.equal(tireAt(stints,4,26),null);
  assert.equal(tireAt(null,81,26),null);
});

test("CSV channels bind to one loaded session, driver and lap without filling gaps",()=>{
  const {sensorTrace}=require("../site/assets/instruments.js");
  const car={code:"NOR",single:{n:24},duration:96};
  const parse=rows=>sensorTrace("session,driver,lap,t_s,longitudinal_g,lateral_g\n10006,NOR,24,0,0,0\n"+rows,10006,[car]);
  assert.deepEqual(parse("10006,NOR,24,2,-3.1,.7").rows[1],{t:2,longG:-3.1,latG:.7});
  for(const bad of ["1,NOR,24,2,1,1","10006,VER,24,2,1,1","10006,NOR,2,2,1,1",
    "10006,NOR,24,0,1,1","10006,NOR,24,2,,1","10006,NOR,24,97,1,1",
    "10006,NOR,24,2,NaN,1","10006,NOR,24,2,11,1"]) assert.throws(()=>parse(bad));
});

test("CSV import requires a known positive lap duration before bounding samples", () => {
  const {sensorTrace} = require("../site/assets/instruments.js");
  const csv = "session,driver,lap,t_s,longitudinal_g,lateral_g\n10006,NOR,24,0,0,0\n10006,NOR,24,96,1,1";
  const parse = duration => sensorTrace(csv, 10006, [{code:"NOR", single:{n:24}, duration}]);
  for (const duration of [undefined, NaN, Infinity, null, 0, -1, "96"])
    assert.throws(() => parse(duration), /lap duration/);
  assert.equal(parse(96).rows[1].t, 96);
  assert.throws(() => parse(95.99), /increasing lap seconds/);
});

test("CSV cursor respects chart breaks and keeps both recorded endpoints", () => {
  const {sensorAt, sensorTrace} = require("../site/assets/instruments.js");
  const csv = ["session,driver,lap,t_s,longitudinal_g,lateral_g",
    ...[1,2,3.5,4].map(t => "7,NOR,3," + t + ",0,-1")].join("\n");
  const trace = sensorTrace(csv, 7, [{code:"NOR", single:{n:3}, duration:5}]);
  assert.equal(trace.gaps, 1);
  for (const t of [0, 2.01, 3, 3.49, 4.001, NaN]) assert.equal(sensorAt(trace.rows,t),null);
  for (const [t, sample] of [[1,1],[1.75,1],[2,2],[3.5,3.5],[4,4]])
    assert.equal(sensorAt(trace.rows,t).t, sample);
});
