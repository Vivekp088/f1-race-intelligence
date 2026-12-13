"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");
const source = fs.readFileSync(path.join(__dirname, "../site/assets/finishes.js"), "utf8");
const html = fs.readFileSync(path.join(__dirname, "../site/index.html"), "utf8");

function launch(localStorage) {
  const make = () => ({
    children: [],
    addEventListener(type, fn) { this[type] = fn; },
    setAttribute(name, value) { this[name] = value; },
    replaceChildren() { this.children = []; },
    append(el) { this.children.push(el); },
    focus() {},
  });
  const ids = Object.fromEntries([...html.matchAll(/ id="([^"]+)"/g)].map(m => [m[1], make()]));
  const choices = [...html.matchAll(/<label for="finish-choice-([^"]+)">([^<]+)/g)].map(([, slug, city], i) => {
    const id = "finish-choice-" + slug;
    const input = ids[id];
    const margin = html.split('id="finish-' + slug + '"')[1].split('class="finish-number">')[1].split("<")[0];
    ids["finish-" + slug].querySelector = () => ({textContent: margin});
    return Object.assign(input, {id, checked: i === 0, labels: [{textContent: city}], click() {
      choices.forEach(c => { c.checked = c === input; });
      input.change();
    }});
  });
  const document = {getElementById: id => ids[id], querySelectorAll: () => choices, createElement: make};
  vm.runInNewContext(source, {document, localStorage, window: {...make(), CSS: {supports: () => true}}});
  return ids;
}

test("finish comparison sorts by margin, survives reload and can be edited", () => {
  const local = new Map();
  const storage = {getItem: k => local.get(k), setItem: (k, v) => local.set(k,v)};
  const ids = launch(storage);
  ids["finish-choice-saudi"].click();
  ids["save-race"].click();
  ids["finish-choice-australia"].click();
  ids["save-race"].click();
  const restored = launch(storage);
  const list = restored["saved-finishes"];
  assert.deepEqual(list.children.map(x => x.textContent), ["Melbourne · 0.895 s", "Jeddah · 2.843 s"]);
  assert.match(restored["finish-feedback"].textContent, /1\.948 s/);
  list.children[1].click();
  assert.ok(restored["finish-choice-saudi"].checked);
  restored["save-race"].click();
  assert.equal(list.children.length, 1);
});

test("shuffle changes race and blocked storage keeps in-memory comparison usable", () => {
  const blocked = () => { throw new Error("blocked"); };
  const ids = launch({getItem: blocked, setItem: blocked});
  ids["random-race"].click();
  assert.equal(ids["finish-choice-australia"].checked, false);
  ids["save-race"].click();
  assert.match(ids["finish-feedback"].textContent, /this visit/);
});
