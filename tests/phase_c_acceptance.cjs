// Run after an opt-in build. Use F1_ORIGINAL_ZIP for the second, device-only pass.
const fs = require("node:fs"),
  path = require("node:path"),
  vm = require("node:vm"),
  z = require("node:zlib");
const assert = require("node:assert/strict");
const root = path.resolve(process.env.PHASE_C_DIR || "dist/pages");
const H = require(path.join(root, "assets/history-model.js"));
const folder = path.join(root, "data/history-v1-4507ecb6");
const m = JSON.parse(fs.readFileSync(path.join(folder, "manifest.json")));
const years = JSON.parse(
  fs.readFileSync(path.join(root, "assets/history.js"), "utf8").match(/const years = (\{[^;]+\});/)[1],
);
const read = (n) => fs.readFileSync(path.join(folder, n));
const window = {};
vm.runInNewContext(fs.readFileSync(path.join(root, "assets/catalogue.js"), "utf8"), { window });
const routes = new Map(window.raceCatalogue.map((r) => [r.year + "/" + r.round, r.id]));
(async () => {
  const pack = process.env.F1_ORIGINAL_ZIP
    ? await H.openPack(new Blob([fs.readFileSync(process.env.F1_ORIGINAL_ZIP)]))
    : null;
  const metrics = {
    events: 0,
    results: 0,
    saved: 0,
    savedLaps: 0,
    localEntries: 0,
    localTimed: 0,
    assigned: 0,
    recovered: 0,
    excluded: 0,
  };
  const review = { finish: 0, agreed: 0, published: 0, unresolved: 0, positions: 0 };
  const costs = [],
    events = [];
  let requests = [];
  const loader = H.loader((n) => {
    requests.push(n);
    return read(n);
  }, years);
  const plain = H.loader((n) => z.gunzipSync(read(n)), years);
  for (const key of Object.keys(years)) {
    const year = Number(key);
    const season = await H.decode(read(year + ".gz"), years[year]);
    for (const [round] of season.events) {
      requests = [];
      const link = H.request(new URLSearchParams({ year, round, type: "race" }));
      const { race, rows } = await loader.load(link.year, link.round);
      assert.deepEqual(requests, [year + ".gz", year + "/names.gz", year + "/" + round + ".gz"]);
      const cost = requests.reduce((a, n) => a + read(n).length, 0);
      costs.push(cost);
      assert.ok(cost <= 20480);
      assert.deepEqual((await plain.load(year, round)).rows, rows);
      assert.equal(race.session, routes.get(year + "/" + round) ?? null);
      metrics.events++;
      metrics.results += rows.length;
      metrics.saved += Number(!!race.session);
      const nTimes = rows.reduce((n, r) => n + r.times.filter(Boolean).length, 0);
      metrics.savedLaps += nTimes;
      const local = pack ? await pack.race(year, round) : null;
      if (local) {
        metrics.localEntries += local.rows.length;
        metrics.recovered += local.assigned;
        metrics.excluded += local.disputes?.length || 0;
        for (const item of local.disputes || []) {
          const driver = local.rows.find((r) => r.id === item.id);
          assert.equal(driver.times[item.lap - 1], undefined);
          if (item.position) review.positions++;
          if (!item.reviewed) {
            review.unresolved++;
            continue;
          }
          assert.equal(driver.reviewed[item.lap - 1], item.reviewed);
          assert.ok(item.variants.some((v) => v.ms === item.reviewed));
          if (item.resolution === "Official best") review.published++;
          else if (item.resolution === "Agreed") review.agreed++;
          else if (item.resolution === "Finish check") review.finish++;
          else throw Error("Unexpected timing decision");
        }
        const n = local.rows.reduce((s, r) => s + r.times.filter(Boolean).length, 0);
        metrics.localTimed += Number(n > 0);
        metrics.assigned += n;
        if (local.assigned)
          assert.equal(local.rows.find((r) => r.name === "Rafael Câmara").times.length, local.assigned);
        if (year === 2025 && round === 4) {
          const d = local.rows.find((r) => r.no === "27");
          assert.deepEqual(
            [d.place, d.laps, d.times.length, n, local.rows.reduce((s, r) => s + r.laps, 0)],
            ["DSQ", 0, 57, 1128, 1071],
          );
        }
      }
      if (year === 2024 && round === 7)
        for (const drivers of [rows, ...(local ? [local.rows] : [])]) {
          const cmp = H.compare(drivers[1].times, drivers[0].times, 49, 63);
          assert.deepEqual([cmp.gain, cmp.quicker, drivers[1].result], [5299, 12, "+0.725"]);
        }
      if (year === 1950 && round === 1 && local)
        assert.deepEqual([local.rows.length, local.rows.some((r) => r.times.length > 0)], [23, false]);
      events.push([year, round, race.session || "", rows.length, nTimes, cost].join(","));
    }
  }
  assert.deepEqual([metrics.events, metrics.results, metrics.saved], [1172, 27797, 93]);
  if (pack)
    assert.deepEqual(
      [metrics.localEntries, metrics.localTimed, metrics.assigned, metrics.recovered, metrics.excluded],
      [27744, 815, 890370, 182, 272],
    );
  if (pack) assert.deepEqual(review, { finish: 93, agreed: 3, published: 4, unresolved: 172, positions: 4 });
  costs.sort((a, b) => a - b);
  assert.equal(costs.at(-1), m.maxBytes);
  if (process.env.PHASE_C_LOG)
    fs.writeFileSync(
      path.join(process.env.PHASE_C_LOG, "selections.csv"),
      ["year,round,session,entries,available_laps,compressed_bytes", ...events].join("\n") + "\n",
    );
  console.log(
    JSON.stringify(
      {
        ...metrics,
        ...(pack ? { review } : {}),
        compressedBytes: {
          median: costs[585],
          p95: costs[Math.ceil(costs.length * 0.95) - 1],
          max: costs.at(-1),
        },
      },
      null,
      2,
    ),
  );
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
