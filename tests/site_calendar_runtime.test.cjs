"use strict";
/* Offline browser-runtime smoke test, no npm dependencies or external HTTP.
 * Proves that the actual deployed HTML payload and browser JavaScript load
 * 24 circuit cards, a countdown and race sessions in a minimal DOM.
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const root = path.resolve(__dirname, "..");
const season = require("../site/assets/season-utils.js");

class MockElement {
  constructor(tagName = "div") {
    this.tagName = tagName;
    this.children = [];
    this.listeners = new Map();
    this.attributes = {};
    this.className = "";
    this.dataset = {};
    this.value = "";
    this.checked = false;
    this.hidden = false;
    this._text = "";
    this.classList = {
      add() {},
      remove() {},
      toggle() { return true; }
    };
  }
  set textContent(value) {
    this._text = String(value);
    this.children = [];
  }
  get textContent() {
    return this._text + this.children.map(item => item.textContent || "").join("");
  }
  append(...items) {
    for (const item of items) {
      if (item.tagName === "#fragment") this.children.push(...item.children);
      else this.children.push(item);
    }
  }
  replaceChildren(...items) {
    this.children = [];
    this._text = "";
    this.append(...items);
  }
  setAttribute(name,value) { this.attributes[name] = String(value); }
  addEventListener(name,callback) { this.listeners.set(name,callback); }
  querySelectorAll() { return []; }
  scrollIntoView() {}
  trigger(name) {
    const handler = this.listeners.get(name);
    assert.ok(handler, "Missing " + name + " handler for " + this.tagName);
    handler({preventDefault(){}});
  }
}

function createEnvironment(calendarOverride = null) {
  const elements = new Map();
  const forId = id => {
    if (!elements.has(id)) elements.set(id,new MockElement("element"));
    return elements.get(id);
  };
  const tabs = ["mac","win","linux","docker"].map(name => {
    const el = new MockElement("button");
    el.dataset.platform = name;
    el.id = "tab-" + name;
    return el;
  });
  const doc = {
    getElementById(id) { return forId(id); },
    querySelector(selector) {
      if (!selector.startsWith("#")) return null;
      return forId(selector.slice(1));
    },
    querySelectorAll(selector) {
      return selector === ".platform-tab" ? tabs : [];
    },
    createElement(tag) { return new MockElement(tag); },
    createTextNode(value) {
      const node = new MockElement("#text");
      node.textContent = value;
      return node;
    },
    createDocumentFragment() { return new MockElement("#fragment"); },
    addEventListener() {},
    body:new MockElement("body"),
    hidden:false
  };
  const html = fs.readFileSync(path.join(root,"dist/pages/index.html"),"utf8");
  const result = html.match(/<script id="calendar-data" type="application\/json">([^<]+)<\/script>/);
  assert.ok(result,"The built HTML must contain verified calendar JSON.");
  const expected = JSON.parse(result[1]);
  forId("calendar-data").textContent =
    calendarOverride ? JSON.stringify(calendarOverride) : result[1];
  const warnings = [];
  // Keep the test reliable even after the actual 2027 season finishes.
  class FixedDate extends Date {
    constructor(...args) {
      super(...(args.length ? args : ["2026-12-13T12:00:00Z"]));
    }
    static now() { return Date.parse("2026-12-13T12:00:00Z"); }
  }
  const browser = {
    document:doc,
    window:{F1Season:season},
    console:{log(){},warn(...args){warnings.push(args.join(" "));},error(...args){warnings.push(args.join(" "));}},
    Intl,Date:FixedDate,Map,Set,Array,Object,Number,String,JSON,
    navigator:{},
    fetch(){ throw Error("Embedded calendar should not make an HTTP request."); },
    setInterval(){ return 1; },
    setTimeout(){ return 1; },
    URL,URLSearchParams,Blob
  };
  return {forId,expected,warnings,browser};
}

test("deployed calendar renders every circuit, session and city without fetching", () => {
  const {forId,expected,warnings,browser} = createEnvironment();
  const script = fs.readFileSync(path.join(root,"site/assets/site.js"),"utf8");
  vm.runInNewContext(script,browser,{filename:"site/assets/site.js",timeout:2000});
  const grid = forId("race-grid");
  assert.equal(grid.children.length,24,"All 24 Grand Prix cards must render.");
  const cards = grid.children;
  const stylesheet = fs.readFileSync(path.join(root,"dist/pages/assets/site.css"),"utf8");
  for (let i=0;i<cards.length;i++) {
    assert.equal(cards[i].tagName,"article");
    const circuit = cards[i].children.find(child =>
      child.tagName === "div" && child.className === "circuit-art");
    assert.ok(circuit,"Track artwork missing from card " + (i+1));
    assert.equal(circuit.attributes.role,"img");
    assert.equal(circuit.attributes["data-round"],String(i+1));
    const track = expected.races[i].track_id;
    const fixedRule = '.race-card .circuit-art[data-round="' + (i+1) +
      '"] {background-image:url("tracks/' + track + '.svg");}';
    assert.ok(stylesheet.includes(fixedRule),"Missing trusted CSS track URL for round " + (i+1));
    assert.ok(fs.existsSync(path.join(root,"dist/pages/assets/tracks",track+".svg")));
  }
  assert.equal(script.includes("art.src ="),false,"Artwork must not take URLs from embedded calendar text.");
  assert.match(forId("calendar-status").textContent,/24 of 24/);
  assert.equal(forId("world-primary-time").textContent,"11:00 AM");
  assert.equal(forId("world-session-list").children.length,3);
  assert.match(forId("world-countdown-target").textContent,/Bahrain Grand Prix/);

  const cities = forId("race-zone");
  cities.value = "ahmedabad";
  cities.trigger("change");
  assert.equal(forId("world-primary-time").textContent,"8:30 PM");
  assert.equal(forId("race-grid").children.length,24);

  const secondCard = forId("race-grid").children[1];
  const actions = secondCard.children.find(child => child.className === "race-card-actions");
  assert.ok(actions,"Race card must expose grouped accessible actions");
  const selectButton = actions.children.find(child =>
    child.tagName === "button" && child.className === "race-expand");
  const zoomButton = actions.children.find(child => 
    child.tagName === "button" && child.className.includes("track-zoom-launch"));
  assert.ok(selectButton);
  assert.ok(zoomButton);
  assert.equal(zoomButton.attributes["data-round"],"2");
  assert.match(zoomButton.attributes["aria-label"],/Saudi Arabia/);
  selectButton.trigger("click");
  assert.match(forId("world-times-title").textContent,/Saudi Arabia/);
  assert.equal(forId("world-session-list").children.length,2);

  const search = forId("race-search");
  search.value = "Japan";
  search.trigger("input");
  assert.equal(forId("race-grid").children.length,1);
  assert.match(forId("calendar-status").textContent,/1 of 24/);
  assert.deepEqual(warnings,[],"Browser runtime must not emit calendar errors.");
});


test("tampered calendar track identifiers cannot introduce an image URL", () => {
  const html = fs.readFileSync(path.join(root,"dist/pages/index.html"),"utf8");
  const match = html.match(/<script id="calendar-data" type="application\/json">([^<]+)<\/script>/);
  assert.ok(match);
  const tampered = JSON.parse(match[1]);
  // A forged identifier matching the lexical validation must not control an
  // image URL or alter the fixed, reviewed circuit asset associated with round 1.
  tampered.races[0].track_id = "untrusted-99";
  const {forId,warnings,browser} = createEnvironment(tampered);
  const script = fs.readFileSync(path.join(root,"site/assets/site.js"),"utf8");
  vm.runInNewContext(script,browser,{filename:"site/assets/site.js",timeout:2000});
  assert.equal(forId("race-grid").children.length,24);
  const art = forId("race-grid").children[0].children.find(child =>
    child.className === "circuit-art");
  assert.equal(art.attributes["data-round"],"1");
  assert.equal(art.attributes.src,undefined);
  assert.equal(art.attributes.role,"img");
  const css = fs.readFileSync(path.join(root,"dist/pages/assets/site.css"),"utf8");
  assert.ok(css.includes('.circuit-art[data-round="1"] {background-image:url("tracks/bahrain-1.svg");}'));
  assert.ok(!css.includes("untrusted-99"));
  assert.deepEqual(warnings,[]);
});


test("v0.4 Race Weekend Control Center reuses embedded calendar and fixed circuit round", () => {
  const {forId,expected,warnings,browser} = createEnvironment();
  const site = fs.readFileSync(path.join(root,"site/assets/site.js"),"utf8");
  const control = fs.readFileSync(path.join(root,"site/assets/v04.js"),"utf8");
  vm.runInNewContext(site,browser,{filename:"site.js",timeout:2000});
  vm.runInNewContext(control,browser,{filename:"v04.js",timeout:2000});
  assert.equal(forId("rc-name").textContent,expected.races[0].name+" Grand Prix");
  assert.equal(forId("rc-track").attributes["data-round"],"1");
  assert.equal(forId("rc-zoom").attributes["data-round"],"1");
  assert.equal(forId("rc-zoom").disabled,false);
  assert.equal(forId("rc-sessions").children.length,3);
  assert.match(forId("rc-time").textContent,/Mar/);
  assert.equal(forId("rc-passport").href,"circuits/?round=1");
  assert.equal(forId("rc-analysis").href,"demo/#historical-library",
    "New 2027 venues must not be misrepresented as a matching 2025 Grand Prix");
  assert.match(forId("rc-source").textContent,/Calendar verified/);
  assert.deepEqual(warnings,[]);
  const source = expected.races[0];
  assert.equal(forId("rc-sprint").textContent,source.sprint ? "SPRINT WEEKEND" : "GRAND PRIX WEEKEND");
});
