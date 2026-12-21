"use strict";
/* Offline browser simulation for the deployed v0.3 historical demo.
 * Uses the real UI scripts, a minimal DOM and synthetic provider responses.
 * No network or third-party DOM dependencies required. */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const root = path.resolve(__dirname, "..");
const html = fs.readFileSync(path.join(root, "site/demo/index.html"), "utf8");
const identifiers = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
const raceValues = [...html.matchAll(/<option value="(\d{4}\|[A-Za-z]+)">/g)].map(match => match[1]);

class Element {
  constructor(tag = "div") {
    this.tagName = tag.toLowerCase();
    this.children = [];
    this.listeners = new Map();
    this.attributes = {};
    this.dataset = {};
    this._text = "";
    this._value = "";
    this._index = 0;
    this.hidden = false;
    this.disabled = false;
    this.checked = false;
    this.className = "";
  }
  get options() { return this.children; }
  get firstChild() { return this.children[0] || null; }
  get value() {
    if (this.tagName === "select" && this.children.length && !this._value) {
      return this.children[Math.min(this._index, this.children.length - 1)].value;
    }
    return this._value;
  }
  set value(value) { this._value = String(value); }
  set selectedIndex(index) {
    this._index = index;
    this._value = this.children[index]?.value || "";
  }
  get selectedIndex() { return this._index; }
  set textContent(text) { this._text = String(text); this.children = []; }
  get textContent() { return this._text + this.children.map(c => c.textContent || "").join(""); }
  append(...children) { this.children.push(...children); }
  replaceChildren(...children) {
    this.children = [];
    this._text = "";
    if (this.tagName === "select") { this._index = 0; this._value = ""; }
    this.append(...children);
  }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  getAttribute(name) { return this.attributes[name] ?? null; }
  addEventListener(event, fn) { this.listeners.set(event, fn); }
  async trigger(event) {
    assert.ok(this.listeners.has(event), "No " + event + " listener");
    return this.listeners.get(event)({preventDefault(){}});
  }
  focus() {}
  scrollIntoView() { this.scrolledIntoView = true; }
  select() {}
  click() { return this.listeners.get("click")?.({preventDefault(){}}); }
  remove() {}
}

function environment({workspace = false, sharedQuery = ""} = {}) {
  const nodes = new Map(identifiers.map(id => [id, new Element(id === "lap-chart" || id === "tyre-chart" ? "svg" : "div")]));
  if (workspace) {
    nodes.set("load-details", new Element("button"));
    nodes.set("details-status", new Element("p"));
  }
  const selects = ["race-select", "driver-first", "driver-second", "recent-select", "story-filter", "export-kind", "moment-lap", "library-year", "library-meeting"];
  for (const name of selects) nodes.get(name).tagName = "select";
  const race = nodes.get("race-select");
  for (const value of raceValues) { const option = new Element("option"); option.value = value; option.textContent = value; race.append(option); }
  race.value = "2025|Bahrain";
  for (const [id, values] of [["story-filter",["all"]],["export-kind",["laps","pace","tyres","story","chart"]]]) {
    for (const value of values) {
      const option = new Element("option"); option.value = value; option.textContent = value; nodes.get(id).append(option);
    }
  }
  nodes.get("export-kind").value = "pace";
  const store = new Map(), calls = [], requestUrls = [], failEndpoints = new Set();
  const records = {
    sessions:[{session_key:9987,meeting_key:1001,session_name:"Race",country_name:"Bahrain",location:"Sakhir",
      circuit_short_name:"Bahrain",date_start:"2025-04-13T15:00:00Z",date_end:"2025-04-13T17:00:00Z"}],
    drivers:[{driver_number:1,name_acronym:"AAA",full_name:"First Driver"},
      {driver_number:2,name_acronym:"BBB",full_name:"Second Driver"}],
    laps:[],
    stints:[{driver_number:1,lap_start:1,lap_end:8,compound:"MEDIUM"},
      {driver_number:2,lap_start:1,lap_end:8,compound:"HARD"}],
    race_control:[{date:"2025-04-13T15:30:00Z",category:"Flag",lap_number:3,message:"YELLOW FLAG"}],
    pit:[{date:"2025-04-13T15:38:00Z",driver_number:1,lap_number:5,pit_duration:22.3}],
    meetings:[{meeting_key:1001,meeting_name:"United States Grand Prix",country_name:"United States",date_start:"2025-10-17T14:00:00Z"},
      {meeting_key:1002,meeting_name:"Miami Grand Prix",country_name:"United States",date_start:"2025-05-03T14:00:00Z"}]
  };
  for (let lap=1; lap<=8;lap++) for (const driver_number of [1,2]) {
    records.laps.push({driver_number,lap_number:lap,lap_duration:92+driver_number+lap*.12,
      duration_sector_1:30+lap*.01,duration_sector_2:31+driver_number*.1,
      duration_sector_3:31+lap*.02,st_speed:300-driver_number});
  }
  const document = {
    getElementById(id) { return nodes.get(id) || null; },
    createElement(tag) { return new Element(tag); },
    createElementNS(_,tag) { return new Element(tag); },
    body:new Element("body")
  };
  const route = workspace ? "app" : "demo";
  const url = new URL("https://example.test/f1-race-intelligence/" + route + "/" +
    (sharedQuery || "?race=2025%7CBahrain&drivers=AAA%2CBBB"));
  const window = {location:url};
  const globals = {document,window,location:url,navigator:{clipboard:{writeText:async()=>{}}},
    localStorage:{getItem(k){return store.get(k) || null;},setItem(k,v){store.set(k,String(v));}},
    URL,URLSearchParams,Date,Math,Number,Map,Set,Array,Object,JSON,String,Blob,
    XMLSerializer:class {serializeToString(){return "<svg/>";}},
    setTimeout:()=>1,clearTimeout:()=>{},AbortController,
    console:{log(){},error(){},warn(){}},
    fetch:async target => {
      const uri=new URL(target);
      const endpoint=uri.pathname.split("/").at(-1);
      calls.push(endpoint);
      requestUrls.push(uri.toString());
      if (failEndpoints.has(endpoint)) return {ok:false,status:503};
      if (!(endpoint in records)) return {ok:false,status:404};
      return {ok:true,status:200,json:async()=>records[endpoint]};
    }
  };
  const sourceLibrary=fs.readFileSync(path.join(root,"site/demo/library.js"),"utf8");
  const sourceMoments=fs.readFileSync(path.join(root,"site/demo/moments.js"),"utf8");
  const sourceV03=fs.readFileSync(path.join(root,"site/demo/v03.js"),"utf8");
  const sourceMain=fs.readFileSync(path.join(root,"site/demo/demo.js"),"utf8");
  vm.runInNewContext(sourceLibrary, globals, {filename:"library.js",timeout:3000});
  vm.runInNewContext(sourceMoments, globals, {filename:"moments.js",timeout:3000});
  vm.runInNewContext(sourceV03, globals, {filename:"v03.js",timeout:3000});
  vm.runInNewContext(sourceMain, globals, {filename:"demo.js",timeout:3000});
  return {nodes, calls, requestUrls, records, store, failEndpoints};
}

test("real UI scripts load a historical race and populate all v0.3 panels", async () => {
  const env=environment(), get=id=>env.nodes.get(id);
  await get("load-race").trigger("click");
  assert.equal(get("load-status").dataset.state,"success",get("load-status").textContent);
  assert.equal(get("demo-results").hidden,false);
  assert.equal(get("metric-drivers").textContent,"2");
  assert.equal(get("metric-events").textContent,"2");
  for(const id of ["pace-body","sector-body","tyre-body","story-list","stint-body","events-list"]) {
    assert.ok(get(id).children.length > 0, "Expected populated "+id);
  }
  assert.ok(get("tyre-chart").children.length>0,"Tyre chart should render from recorded laps");
  assert.match(get("quality-summary").textContent,/valid recorded laps/);
  assert.equal(get("export-download").disabled,false);
  assert.match(get("share-url").value,/2025%7CBahrain/);
  assert.ok(env.calls.includes("pit"),"Should fetch published pit records");
  assert.ok(env.store.has("f1ri-demo-v03-recent"));
  await get("favorite-driver").trigger("click");
  assert.match(get("favorite-status").textContent,/AAA/);
  assert.match(env.store.get("f1ri-demo-v03-favorites"),/AAA/);
  const before=env.calls.length;
  await get("load-race").trigger("click");
  assert.equal(env.calls.length,before,"Repeated race should reuse 10-minute in-memory cache");
});

test("changing drivers updates v0.3 analyses without provider requests", async () => {
  const env=environment(), get=id=>env.nodes.get(id);
  await get("load-race").trigger("click");
  const before=env.calls.length;
  get("driver-first").value="BBB";
  get("driver-second").value="AAA";
  await get("driver-first").trigger("change");
  assert.equal(env.calls.length,before);
  assert.match(get("comparison-status").textContent,/comparable laps/);
  assert.match(get("share-url").value,/drivers=BBB%2CAAA/);
  assert.ok(get("pace-body").children.length>0);
  get("story-filter").value="Flags / control";
  await get("story-filter").trigger("change");
  assert.match(get("story-note").textContent,/matching events/);
});

test("built demo links matching assets and includes all referenced control identifiers", () => {
  const deployed=fs.readFileSync(path.join(root,"dist/pages/demo/index.html"),"utf8");
  assert.match(deployed, /id="load-details"/);
  assert.match(deployed,/v03\.js\?v=[a-f0-9]{12}/);
  assert.match(deployed,/moments\.js\?v=[a-f0-9]{12}/);
  assert.match(deployed,/library\.js\?v=[a-f0-9]{12}/);
  assert.match(deployed,/demo\.js\?v=[a-f0-9]{12}/);
  const scripts=[...deployed.matchAll(/<script src="([^"]+)"/g)].map(match=>match[1]);
  assert.equal(scripts.length,5);
  assert.ok(scripts[0].startsWith("../assets/theme.js"));
  assert.ok(scripts[1].startsWith("./library.js"));
  assert.ok(scripts[2].startsWith("./moments.js"));
  assert.ok(scripts[3].startsWith("./v03.js"));
  for(const id of ["metric-events","tyre-chart","pace-body","sector-body","story-list","quality-summary","favorite-driver","moment-lap","moment-body","insights-list","historical-library","library-year","library-meeting","library-find","library-use"]) {
    assert.ok(identifiers.includes(id), "Missing id "+id);
  }
  assert.ok(!identifiers.includes("metric-session"),"Session Key metric removed from demo UI");
});


test("optional provider failure keeps the demo usable with explicit coverage warnings", async () => {
  const env=environment(), get=id=>env.nodes.get(id);
  env.failEndpoints.add("stints");
  env.failEndpoints.add("race_control");
  env.failEndpoints.add("pit");
  await get("load-race").trigger("click");
  assert.equal(get("load-status").dataset.state,"success");
  assert.equal(get("pace-body").children.length,2,"Core pace data must remain accessible");
  assert.equal(get("stint-body").children.length,0);
  assert.match(get("quality-warning").textContent,/unavailable/i);
  assert.equal(get("export-download").disabled,false);
  assert.equal(get("demo-results").hidden,false);
});

test("failed refresh preserves last successfully loaded race, then recovers", async () => {
  const env=environment(), get=id=>env.nodes.get(id);
  await get("load-race").trigger("click");
  assert.equal(get("session-name").textContent,"2025 Bahrain Grand Prix");
  env.failEndpoints.add("sessions");
  get("force-refresh").checked=true;
  await get("load-race").trigger("click");
  assert.equal(get("load-status").dataset.state,"error");
  assert.equal(get("demo-results").hidden,false);
  assert.match(get("load-status").textContent,/retained/);
  assert.equal(get("session-name").textContent,"2025 Bahrain Grand Prix");
  env.failEndpoints.delete("sessions");
  await get("load-race").trigger("click");
  assert.equal(get("load-status").dataset.state,"success");
  assert.equal(get("demo-results").hidden,false);
});


test("Race Moment Explorer synchronizes driver selection and real lap records", async () => {
  const env=environment(), get=id=>env.nodes.get(id);
  await get("load-race").trigger("click");
  assert.equal(get("moment-lap").disabled,false);
  assert.equal(get("moment-lap").children.length,8);
  assert.equal(get("moment-body").children.length,2);
  assert.ok(get("insights-list").children.length>0);
  get("moment-lap").value="3";
  await get("moment-lap").trigger("change");
  assert.match(get("moment-events-note").textContent,/event records/);
  assert.equal(get("moment-activity").children.length,1);
  get("driver-first").value="BBB";
  get("driver-second").value="AAA";
  await get("driver-first").trigger("change");
  assert.equal(get("moment-lap").value,"3","Selected lap stays selected when driver pair changes");
  assert.equal(get("moment-body").children.length,2);
});

test("Race Moment Explorer still works when optional feed is unavailable", async () => {
  const env=environment(), get=id=>env.nodes.get(id);
  env.failEndpoints.add("pit");
  env.failEndpoints.add("race_control");
  env.failEndpoints.add("stints");
  await get("load-race").trigger("click");
  assert.equal(get("load-status").dataset.state,"success");
  assert.ok(get("moment-body").children.length>0);
  assert.match(get("moment-events-note").textContent,/No published/);
});


test("historical library uses unique meeting keys when a country hosts multiple Grands Prix", async () => {
  const env=environment(), get=id=>env.nodes.get(id);
  get("library-year").value="2025";
  await get("library-find").trigger("click");
  assert.match(get("library-count").textContent,/2 past Grand Prix/);
  assert.equal(get("library-meeting").children.length,3);
  get("library-meeting").value="1001";
  await get("library-use").trigger("click");
  assert.match(get("race-select").value,/2025\|United States\|1001/);
  await new Promise(setImmediate);
  assert.equal(get("load-status").dataset.state,"success");
  assert.match(get("session-name").textContent,/United States Grand Prix/);
  assert.ok(env.requestUrls.some(u=>u.includes("sessions?meeting_key=1001")),
    "Race lookup must use the unique meeting key, not only country_name");
  assert.match(get("share-url").value,/1001/);
  assert.equal(get("recent-select").children[1].textContent,"2025 · United States Grand Prix");
  get("race-select").value="2025|Bahrain";
  await get("driver-first").trigger("change");
  assert.equal(new URL(get("share-url").value).searchParams.get("race"),"2025|United States|1001");
});

test("library provider failure does not remove working example races", async () => {
  const env=environment(), get=id=>env.nodes.get(id);
  env.failEndpoints.add("meetings");
  await get("library-find").trigger("click");
  assert.equal(get("library-status").dataset.state,"error");
  assert.ok(get("race-select").options.length>=4);
  await get("load-race").trigger("click");
  assert.equal(get("load-status").dataset.state,"success");
});

test("changing the library season discards an older in-flight response", async () => {
  const env=environment(), get=id=>env.nodes.get(id);
  const pending=get("library-find").trigger("click");
  get("library-year").value="2024";
  await get("library-year").trigger("change");
  await pending;
  assert.equal(get("library-meeting").children.length,1);
  assert.equal(get("library-status").dataset.state,"idle");
  assert.equal(get("library-find").disabled,false);
});

test("workspace uses one built explorer and keeps optional feeds off the first load", async () => {
  const workspace = fs.readFileSync(path.join(root, "dist/pages/app/index.html"), "utf8");
  assert.match(workspace, /<title>Race Workspace/);
  assert.match(workspace, /src="..\/demo\/demo.js\?v=[a-f0-9]{12}"/);
  assert.match(workspace, /id="load-details"/);
  const env = environment({workspace: true}), get = id => env.nodes.get(id);
  await get("load-race").trigger("click");
  assert.deepEqual(env.calls, ["sessions", "drivers", "laps"]);
  assert.equal(get("demo-results").hidden, false);
  assert.match(get("quality-warning").textContent, /unloaded/);
  await get("load-details").trigger("click");
  assert.deepEqual(env.calls.slice(3), ["stints", "race_control", "pit"]);
  assert.equal(get("load-details").disabled, true);
  const event = get("story-list").children.find(item => item.children.some(child => child.tagName === "a"));
  const link = event.children.find(child => child.tagName === "a");
  await link.trigger("click");
  assert.equal(new URL(get("share-url").value).searchParams.get("lap"), get("moment-lap").value);
});

test("a workspace bookmark opens the race, driver pair, and selected lap", async () => {
  const env = environment({workspace: true, sharedQuery: "?race=2025%7CBahrain&drivers=BBB%2CAAA&lap=3&open=1#moment-heading"});
  await new Promise(setImmediate);
  const get = id => env.nodes.get(id);
  assert.equal(get("load-status").dataset.state, "success");
  assert.equal(get("driver-first").value, "BBB");
  assert.equal(get("moment-lap").value, "3");
  assert.equal(get("moment-heading").scrolledIntoView, true);
  get("moment-lap").value = "4";
  await get("moment-lap").trigger("change");
  assert.equal(new URL(get("share-url").value).searchParams.get("lap"), "4");
  assert.deepEqual(env.calls, ["sessions", "drivers", "laps"]);
});

test("a workspace bookmark resolves a unique meeting before loading its lap", async () => {
  const env = environment({
    workspace: true,
    sharedQuery: "?race=2025%7CUnited+States%7C1001&drivers=AAA%2CBBB&lap=3&open=1"
  });
  await new Promise(setImmediate);
  const get = id => env.nodes.get(id);
  assert.equal(get("load-status").dataset.state, "success");
  assert.match(get("session-name").textContent, /United States Grand Prix/);
  assert.equal(get("moment-lap").value, "3");
  assert.deepEqual(env.calls, ["meetings", "sessions", "drivers", "laps"]);
});

// Verify the shipped datasets and replay worker during the Pages runtime checks.
require("./season_archive.js");

test("optional race control changes provisional pace, coverage and the screened count", async () => {
  const env = environment({workspace:true}), get = id => env.nodes.get(id);
  await get("load-race").trigger("click");
  assert.equal(get("metric-events").textContent, "Not loaded");
  assert.equal(get("pace-body").children[0].children[1].textContent, "8");
  for (const name of ["pace","sector","tyre","insights","quality"])
    assert.match(get(name+"-screening").textContent, /Provisional/);
  env.failEndpoints.add("race_control");
  await get("load-details").trigger("click");
  assert.equal(get("metric-events").textContent, "Partial");
  assert.match(get("pace-screening").textContent, /unavailable/);
  env.failEndpoints.clear();
  await get("load-details").trigger("click");
  assert.match(get("pace-screening").textContent, /Screened/);
  assert.equal(get("pace-body").children[0].children[1].textContent, "7");
  assert.equal(get("metric-events").textContent, "2");
});

test("empty feeds show zero, but do not imply race-control screening", async () => {
  const env = environment(), get = id => env.nodes.get(id);
  env.records.race_control = [];
  env.records.pit = [];
  await get("load-race").trigger("click");
  assert.equal(get("metric-events").textContent, "0");
  assert.match(get("pace-screening").textContent, /Provisional.*no messages/);
});
