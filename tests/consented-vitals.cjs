// Run from the repository root with node tests/consented-vitals.cjs.
const assert = require("node:assert/strict");
const vm = require("node:vm");
const code = require("node:fs").readFileSync("scripts/site_privacy.js", "utf8");
const section = code.slice(code.indexOf("  let endVitals"), code.indexOf("  function start()"));
assert(section.includes("observeVitals"));
function visit(choice, hidden = false) {
  const logs = [], hooks = {}, streams = {};
  const target = {
    addEventListener(k, f) { hooks[k] = f; },
    removeEventListener(k) { delete hooks[k]; }
  };
  class Observer {
    static supportedEntryTypes = ["event", "first-input", "largest-contentful-paint", "layout-shift"];
    observe({type}) { streams[type] = this; this.rows = []; }
    takeRecords() { return this.rows; }
    disconnect() { this.closed = true; }
  }
  const ctx = {
    document: {...target, hidden}, window: {...target, __vpAnalyticsStarted:true, gtag:(...a)=>logs.push(a)},
    read:()=>choice, key:"test", PerformanceObserver:Observer, performance:{}
  };
  vm.runInNewContext(section, ctx);
  return {logs, streams, hooks, revoke(){ choice="no"; hooks.storage({key:"test"}); }};
}
for (const choice of [null,"no"]) assert.deepEqual(visit(choice).streams,{});
assert.deepEqual(visit("yes",true).streams,{});
const denied=visit("yes");
denied.revoke();
assert(Object.values(denied.streams).every(o=>o.closed));
assert(!denied.hooks.pagehide);
const v=visit("yes");
v.streams["largest-contentful-paint"].rows=[{startTime:2500}];
v.streams.event.rows=[{interactionId:1,duration:230,startTime:3000},{interactionId:1,duration:50,startTime:3010}];
v.streams["layout-shift"].rows=[{startTime:1,value:0.09},{startTime:200,value:0.08},{startTime:300,value:0.6,hadRecentInput:true},{startTime:2200,value:0.09}];
const finish=v.hooks.pagehide;
finish(); finish();
assert.deepEqual(v.logs.map(x=>x[1]),["ecc_lcp_good","ecc_cls_fair","ecc_inp_fair"]);
for(const [type,name,params] of v.logs){
  assert.equal(type,"event");
  assert.equal(params.send_to,"G-QLDVV8LLSF");
  assert.deepEqual(Object.keys(params).sort(),["non_interaction","send_to","transport_type"]);
}
const quiet=visit("yes");
quiet.hooks.pagehide();
assert.deepEqual(quiet.logs.map(x=>x[1]),["ecc_cls_good"]);
console.log("Consent, revocation, missing metrics, grouping, routing and duplicate suppression passed.");
