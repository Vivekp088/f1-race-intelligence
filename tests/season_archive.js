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

test("every calendar circuit carries local sector, corner and pit geometry", () => {
  const { venues } = archive();
  const window = {};
  vm.runInNewContext(file("assets/layouts.js"), { window });
  assert.equal(window.lapLayouts.length, venues.length);
  window.lapLayouts.forEach((lap, i) => {
    const labels = new Set(lap.turns.map((t) => t[0]));
    for (let n = 1; n <= venues[i][3]; n++)
      assert.ok(labels.has(String(n)), `Round ${i + 1}, turn ${n}`);
    assert.equal(labels.size, lap.turns.length);
    assert.equal(lap.s.length, 3);
    assert.equal(lap.pins.length, 2);
    assert.equal(lap.tags.length, 3);
    assert.equal(lap.splits.length, 3);
    assert.ok(lap.splits.every((t) => t > 0));
    assert.ok(lap.start.length === 3 && lap.start.every(Number.isFinite));
    for (const line of [...lap.s, lap.pit]) assert.match(line, /^M[\d., -]+$/);
    for (const coords of [
      ...lap.tags,
      ...lap.pins,
      ...lap.turns.map((t) => t.slice(1)),
    ]) {
      assert.equal(coords.length, 4);
      coords.forEach((x, j) => assert.ok(x >= 0 && x <= (j % 2 ? 620 : 1000)));
    }
  });
});

test("historical venue and Sprint labels follow the session", () => {
  const { races } = archive().Archive;
  for (const year of [2023, 2024, 2025, 2026]) {
    const season = races.filter((r) => r.year === year);
    assert.equal(season.filter((r) => r.sprint).length, 6);
    assert.equal(season.find((r) => r.key === 9).city, "Austin, Texas");
  }
});

test("grid passports include every season's portraits, marks and linked lineups", () => {
  const logos = require("../site/standings/team-logos.js");
  const seasons = JSON.parse(file("grid/seasons.json"));
  for (let year = 2021; year <= 2026; year++) {
    const { drivers, teams } = seasons[year];
    const photos = JSON.parse(file(`grid/${year}.json`));
    assert.equal(teams.length, year === 2026 ? 11 : 10);
    assert.equal(drivers.length, [21, 22, 22, 24, 21, 25][year - 2021]);
    assert.equal(drivers.filter((d) => d.title).length, 1);
    assert.equal(teams.filter((t) => t.title).length, 1);
    for (const d of drivers) {
      const [, url, photo] = photos[d.code];
      assert.match(url, /^https:\/\//);
      assert.match(photo, /^data:image\/webp;base64,UklGR/);
      assert.ok(
        d.teams.every((id) =>
          teams.find((t) => t.id === id).drivers.includes(d.id),
        ),
      );
    }
    for (const t of teams) {
      assert.ok(logos.get(t.id, year).display_url.includes("/" + year + "/"));
      assert.ok(
        t.drivers.every((id) =>
          drivers.find((d) => d.id === id).teams.includes(t.id),
        ),
      );
    }
  }
});
