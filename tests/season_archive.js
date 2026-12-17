const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { paceRows } = require("../site/assets/hero-v041.js");
const { driversFrom, lapsFrom } = require("../site/demo/demo.js");
const file = (name) =>
  fs.readFileSync(path.join(__dirname, "../site", name), "utf8");

function archive() {
  const window = { DecompressionStream };
  const env = vm.createContext({
    window,
    document: {
      currentScript: { src: "https://example.org/assets/archive.js" },
    },
    URL,
    URLSearchParams,
    AbortSignal,
    Response,
    Blob,
    atob,
    DecompressionStream,
    fetch: async (url) =>
      new Response(file("assets/" + path.basename(url.pathname))),
  });
  for (const name of ["catalogue", "snapshots", "archive", "circuits"])
    vm.runInContext(file("assets/" + name + ".js"), env);
  return window;
}
test("all 93 races have distinct archive links, complete result rows, timing and stints", async () => {
  const { Archive: A } = archive();
  assert.equal(A.races.length, 93);
  assert.equal(new Set(A.races.map(A.id)).size, 93);
  assert.equal(new Set(A.races.map((r) => r.id)).size, 93);
  const csv = file("assets/results.csv").trim().split(/\r?\n/).slice(1);
  assert.equal(
    csv.length,
    A.races.reduce((n, r) => n + r.drivers.length, 0),
  );
  for (const r of A.races) {
    const p = { session_key: r.id };
    const drivers = await A.saved("drivers", p);
    assert.equal(
      new Set(drivers.map((x) => x.name_acronym)).size,
      r.drivers.length,
    );
    assert.ok(drivers.every((x) => x.full_name));
    assert.ok(r.drivers[1][4] > 0);
    const laps = await A.saved("laps", p),
      stints = await A.saved("stints", p);
    assert.ok(lapsFrom(laps, driversFrom(drivers)).length > 0, r.city);
    assert.ok(paceRows(laps, drivers).length > 5, r.city);
    assert.ok(stints.some((s) => s.lap_end >= s.lap_start));
    const [session] = await A.saved("sessions", { meeting_key: r.meeting });
    assert.equal(session.session_key, r.id);
    assert.equal(new URL(A.link(r)).searchParams.get("race"), A.id(r));
  }
});
test("numbered map metadata covers all calendar rounds", () => {
  const { venues } = archive();
  assert.equal(venues.length, 24);
  assert.equal(new Set(venues.map((v) => v[10])).size, 24);
  assert.equal(venues[1][3], 27);
  assert.equal(venues[1][10], "jeddah-corniche-circuit");
  for (const v of venues) assert.ok(v[2] > 0 && v[3] > 0 && v[6] > 0);
});
test("five recorded traces play without a network and one missing driver leaves four", async () => {
  const { Archive: A } = archive();
  const r = A.races.find((r) => r.id === 11436);
  const { laps, stints } = await A.snapshot(r);
  const cars = r.drivers.slice(0, 5).map((d) => d.slice(0, 2));
  const messages = [];
  const env = vm.createContext({
    URLSearchParams,
    AbortSignal,
    postMessage: (m) => messages.push(m),
    setTimeout: (fn) => fn(),
    fetch: async (url) =>
      url.startsWith("assets/") ? new Response(file(url)) : new Response("[]"),
  });
  vm.runInContext(file("telemetry.js"), env);
  for (const expected of [5, 4]) {
    await env.onmessage({
      data: { session_key: r.id, lap: 24, cars, laps, stints },
    });
    const out = messages.at(-1);
    assert.equal(out.result.length, expected);
    assert.equal(out.warnings.length, 5 - expected);
    for (const d of out.result) {
      assert.ok(d.locations.length > 20 && d.samples.length > 20);
      assert.ok(d.samples.some((s) => s.brake > 0));
      assert.ok(d.samples.every((s) => s.t >= 0 && s.t <= d.duration));
    }
    cars[4] = ["HAM", 44];
  }
});
