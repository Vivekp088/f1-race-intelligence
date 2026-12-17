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

test("every race can replay its first five finishers on one clock from start to flag", async () => {
  const window = archive();
  for (const name of ["layouts", "reference", "openings"])
    vm.runInNewContext(file("assets/" + name + ".js"), { window });
  const G = require("../site/assets/ghost.js");
  const layouts = [...window.lapLayouts, ...window.archiveLayouts];
  for (const race of window.Archive.races) {
    const pack = await window.Archive.snapshot(race);
    const codes = race.drivers.slice(0, 5).map((row) => row[0]);
    const key = G.keys.indexOf(race.key);
    const shape = layouts[key];
    assert.ok(shape?.s.length === 3 && shape.turns.length >= 10, race.city);
    const model = G.build(
      race,
      pack,
      codes,
      1,
      race.laps,
      shape,
      window.openingLaps,
    );
    assert.equal(model.cars.length, 5);
    assert.equal(model.marks.length, race.laps, race.city);
    assert.equal(model.marks[0].t, 0);
    assert.ok(model.marks.every((m, i) => !i || m.t > model.marks[i - 1].t));
    assert.ok(model.span > 100);
    for (const car of model.cars) {
      for (const lap of car.laps) {
        assert.ok(lap.cuts.every((s, i) => !i || s > lap.cuts[i - 1]));
        const s = G.state(car, lap.start + 0.1);
        if (lap.end - lap.start > 400) assert.equal(s.resume, lap.end);
        else assert.equal(s.lap.n, lap.n);
      }
    }
    for (const curve of window.sectorCurves[key + 1]) {
      assert.equal(curve.length, 41);
      assert.equal(curve[0], 0);
      assert.equal(curve.at(-1), 10000);
    }
  }
});
test("ghost race respects the requested window, gaps and driver count", async () => {
  const w = archive(),
    r = w.Archive.races.at(-1),
    pack = await w.Archive.snapshot(r);
  const G = require("../site/assets/ghost.js");
  const run = (codes, start = 15, end = 24) =>
    G.build(r, pack, codes, start, end, { splits: [18, 37, 34] });
  for (const bad of [
    [],
    ["VER"],
    ["VER", "VER"],
    ["VER", "PIA", "RUS", "ANT", "NOR", "HAM"],
  ])
    assert.throws(() => run(bad));
  assert.throws(() => run(["VER", "PIA"], 24, 12));
  const battle = run(["VER", "PIA"]);
  assert.equal(battle.marks.length, 10);
  assert.equal(battle.marks[0].n, 15);
  assert.equal(battle.marks.at(-1).n, 24);
  assert.ok(battle.battles[0].gap <= battle.battles.at(-1).gap);
  assert.ok(battle.cars.some((c) => c.start > battle.start));
  for (const car of battle.cars) {
    assert.equal(G.state(car, car.start - 1).label, "Waiting");
    assert.equal(G.state(car, car.end + 1).label, "Finish");
    assert.equal(G.state(car, car.start + car.laps[0].cuts[1] + 0.1).sector, 1);
  }
});
test("consistent display marks, constructor changes and high resolution profile files", () => {
  const logos = require("../site/standings/team-logos.js");
  for (const team of [
    "ferrari",
    "mclaren",
    "red-bull",
    "mercedes",
    "haas",
    "williams",
  ])
    assert.equal(
      logos.display(team, 2016).display_url,
      logos.display(team, 2026).display_url,
    );
  assert.equal(logos.display("kick-sauber", 2024).year, 2025);
  assert.equal(logos.display("kick-sauber", 2025).id, "sauber");
  assert.equal(logos.display("audi", 2026).id, "audi");
  for (let y = 2021; y <= 2026; y++) {
    for (const row of Object.values(JSON.parse(file("grid/" + y + ".json")))) {
      assert.match(row[3], /^portraits\/[A-Z]+-[a-f0-9]+\.webp$/);
      const image = fs.readFileSync(
        path.join(__dirname, "../site/grid", row[3]),
      );
      assert.equal(image.toString("ascii", 8, 12), "WEBP");
    }
  }
});

test("Race Studio aligns the field, control log, weather and scoreboard for every archived race", async () => {
  const w = archive(),
    G = require("../site/assets/ghost.js");
  for (const name of ["layouts", "reference", "openings"])
    vm.runInNewContext(file("assets/" + name + ".js"), { window: w });
  const notices = JSON.parse(file("assets/notices.json")),
    table = JSON.parse(file("assets/table.json")),
    profiles = JSON.parse(file("assets/profiles.json"));
  assert.equal(profiles.length, 24);
  for (const track of profiles) {
    assert.equal(track.length, 3);
    for (const sector of track)
      for (const series of sector) {
        assert.equal(series.length, 81);
        assert.ok(series.every(Number.isFinite));
      }
  }
  for (const race of w.Archive.races) {
    const [flags, weather] = notices[race.id];
    assert.ok(
      flags.length &&
        Number.isFinite(weather[0]) &&
        Number.isFinite(weather[1]),
      race.id,
    );
    assert.ok(
      flags.every((e) => Number.isFinite(e[0]) && typeof e[3] === "string"),
    );
    const row = table[race.year][race.round - 1];
    assert.equal(row[3][0][0], w.driverNames[race.drivers[0][0]]);
    const layout = [...w.lapLayouts, ...w.archiveLayouts][
      G.keys.indexOf(race.key)
    ];
    const timed = G.build(
      race,
      await w.Archive.snapshot(race),
      race.drivers.map((d) => d[0]),
      1,
      race.laps,
      layout,
      w.openingLaps,
      true,
    );
    assert.equal(timed.cars.length + timed.missing.length, race.drivers.length);
    assert.ok(timed.cars.length > 5 && timed.battles.length > 0);
    assert.equal(timed.marks.length, race.laps);
  }
});
