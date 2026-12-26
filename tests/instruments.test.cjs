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
