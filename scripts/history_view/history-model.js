// Always read the requested year and round. Only the optional local file uses RaceData IDs.
(function (root) {
  "use strict";
  const utf8 = new TextDecoder("utf-8", { fatal: true });
  const packHash = "a63c2d6265685d9523614a8c197e7592982007b0ea7df28efd844c8a4d5cc817";
  const car51 = new Map([
    [1188, 69],
    [1190, 56],
    [1191, 57],
  ]);
  const check = (ok, message = "This file does not match the requested race.") => {
    if (!ok) throw new Error(message);
  };
  async function hash(bytes) {
    const data = await crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(data), (v) => v.toString(16).padStart(2, "0")).join("");
  }
  async function inflate(bytes, format) {
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream(format));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }
  async function decode(bytes, expected) {
    if (bytes[0] === 31 && bytes[1] === 139) bytes = await inflate(bytes, "gzip");
    check(
      bytes.byteLength < 256000 && (await hash(bytes)) === expected,
      "The downloaded data failed validation.",
    );
    return JSON.parse(utf8.decode(bytes));
  }
  function request(params) {
    const number = (name, fallback, max) => {
      const s = params.get(name);
      if (s === null) return fallback;
      check(/^\d{1,4}$/.test(s) && +s >= 1 && +s <= max, "Choose a valid season and round.");
      return +s;
    };
    for (const key of ["year", "round", "type"])
      check(params.getAll(key).length <= 1, "Choose one season, round and session.");
    const year = number("year", 2024, 2026);
    check(year >= 1950, "Choose a season from 1950 to 2026.");
    check((params.get("type") ?? "race") === "race", "Only Grand Prix race sessions are available here.");
    return { year, round: number("round", params.has("year") ? 1 : 7, 24) };
  }
  function loader(fetchFile, years) {
    let controller,
      generation = 0;
    const cancel = () => {
      generation++;
      controller?.abort();
    };
    async function load(year, round, pack) {
      cancel();
      const current = generation;
      controller = new AbortController();
      const { signal } = controller;
      const read = async (name, digest) => {
        const obj = await decode(await fetchFile(name, signal), digest);
        check(obj.v === 1 && obj.year === year);
        return obj;
      };
      const timer = setTimeout(() => {
        if (current === generation) controller.abort();
      }, 12000);
      try {
        check(Object.hasOwn(years, year), "Unknown season.");
        const season = await read(year + ".gz", years[year]);
        if (current !== generation) return null;
        const event = season.events.find(([n]) => n === round);
        check(event, "That round did not take place in the selected season.");
        const [names, race] = await Promise.all([
          read(year + "/names.gz", season.lookup),
          read(year + "/" + round + ".gz", event[2]),
        ]);
        check(race.round === round && race.rows.length > 0);
        const rows = race.rows.map(([place, no, id, team, laps, result, grid, points, shared]) => {
          check(Object.hasOwn(names.drivers, id) && Object.hasOwn(names.teams, team));
          return {
            place,
            no,
            name: names.drivers[id],
            team: names.teams[team],
            laps,
            result,
            grid,
            points,
            shared,
            times: race.timing[no] ?? [],
          };
        });
        const local = pack ? await pack.race(year, round) : null;
        if (current !== generation) return null;
        return {
          events: season.events,
          garage: names.garage,
          firstDriver: rows[0]?.name,
          race,
          rows: local?.rows ?? rows,
          local,
        };
      } catch (e) {
        if (current !== generation) return null;
        throw e;
      } finally {
        clearTimeout(timer);
      }
    }
    return { cancel, load };
  }
  // No archive member is saved or sent anywhere. Only handle the reviewed ZIP,
  // checked in full before reading any offsets. Decoded event data lasts one selection.
  async function openPack(file) {
    const warning = "Select the original F1-Free-Data-Pack.zip from December 29, 2026.";
    check(file?.size === 53117183, warning);
    const bytes = new Uint8Array(await file.arrayBuffer());
    check((await hash(bytes)) === packHash, warning);
    const view = new DataView(bytes.buffer);
    const u16 = (i) => view.getUint16(i, true),
      u32 = (i) => view.getUint32(i, true);
    const end = bytes.length - 22;
    check(u32(end) === 0x06054b50);
    let offset = u32(end + 16);
    const files = new Map();
    for (let i = 0; i < u16(end + 10); i++) {
      check(u32(offset) === 0x02014b50);
      const len = u16(offset + 28);
      const path = utf8.decode(bytes.subarray(offset + 46, offset + 46 + len));
      const local = u32(offset + 42);
      const start = local + 30 + u16(local + 26) + u16(local + 28);
      files.set(path, [start, u32(offset + 20), u16(offset + 10)]);
      offset += 46 + len + u16(offset + 30) + u16(offset + 32);
    }
    async function entry(path) {
      const [start, len, method] = files.get(
        "F1-Free-Data-Pack/01-RaceData/" + (path.endsWith(".csv") ? "" : "by-race/") + path,
      );
      let data = bytes.subarray(start, start + len);
      if (method === 8) data = await inflate(data, "deflate-raw");
      if (path.endsWith(".gz")) data = await inflate(data, "gzip");
      return path.endsWith(".csv") ? utf8.decode(data) : JSON.parse(utf8.decode(data));
    }
    const lookup = await entry("lookups.json");
    const labels = (rows, key, field) => new Map(rows.map((r) => [r[key], field(r)]));
    const drivers = labels(lookup.drivers, "driverId", (r) => r.forename + " " + r.surname);
    const teams = labels(lookup.constructors, "constructorId", (r) => r.name);
    const statuses = labels(lookup.statuses, "statusId", (r) => r.status);
    return {
      async race(year, round) {
        const event = await entry(year + "/" + String(round).padStart(2, "0") + ".json.gz");
        check(event.race.year === year && event.race.round === round);
        const view = localRows(event, drivers, teams, statuses);
        // Never promote a candidate to a measured value. Read the tiny fixed-schema
        // review table on demand, only for the two races that have conflicts.
        if (view.conflicts) {
          const csv = await entry("lap_conflicts.csv");
          const groups = new Map();
          for (const line of csv.trim().split(/\r?\n/).slice(1)) {
            const [race, id, n, position, time, ms] = line.split(",");
            if (+race !== event.race.raceId) continue;
            const key = id + "/" + n;
            if (!groups.has(key)) groups.set(key, { id: +id, name: drivers.get(+id), lap: +n, variants: [] });
            groups.get(key).variants.push({ position, time, ms: +ms });
          }
          view.disputes = [...groups.values()];
          check(
            view.disputes.length === view.conflicts &&
              view.disputes.every((item) => item.name && item.variants.length === 2),
          );
        }
        reviewTimes(year, round, view);
        return view;
      },
    };
  }
  // Formula1.com results 527 and 543. Keyed by car, with the driver's name as a
  // second check. No totals for retired or lapped drivers are assumed.
  const clocks = {
    1988: [
      60,
      {
        11: ["Alain Prost", 5766857],
        28: ["Gerhard Berger", 5776730],
        1: ["Nelson Piquet", 5835438],
        17: ["Derek Warwick", 5840205],
        27: ["Michele Alboreto", 5841413],
      },
    ],
    1989: [
      61,
      {
        27: ["Nigel Mansell", 5938744],
        2: ["Alain Prost", 5946553],
        15: ["Maurício Gugelmin", 5948114],
        20: ["Johnny Herbert", 5949237],
        9: ["Derek Warwick", 5956610],
        19: ["Alessandro Nannini", 5956985],
      },
    ],
  };
  // Four further observations from the official fastest-lap classifications.
  // Require an exact name, car, session, lap AND millisecond match.
  const fastest = {
    1988: { 2: ["Satoru Nakajima", 47, 93903], 23: ["Adrián Campos", 3, 101641] },
    1989: { 30: ["Philippe Alliot", 41, 98740], 11: ["Nelson Piquet", 3, 97665] },
  };
  function reviewTimes(year, round, view) {
    if (round !== 1 || !Object.hasOwn(clocks, year) || !view.disputes) return;
    const [laps, totals] = clocks[year];
    const positions = {
      "Eddie Cheever": 9,
      "Yannick Dalmas": 10,
      "Philippe Alliot": 11,
      "Satoru Nakajima": 12,
    };
    for (const row of view.rows) {
      const items = view.disputes.filter((d) => d.id === row.id && d.name === row.name);
      if (!items.length || view.rows.filter((r) => r.id === row.id).length !== 1) continue;
      const candidate = row.times.slice();
      const seen = new Set();
      let valid = true;
      for (const item of items) {
        const n = item.lap;
        if (
          !Number.isInteger(n) ||
          n < 1 ||
          n > row.laps ||
          seen.has(n) ||
          candidate[n - 1] != null ||
          item.variants.length !== 2 ||
          !item.variants.every((v) => Number.isSafeInteger(v.ms) && v.ms > 0)
        ) {
          valid = false;
          break;
        }
        seen.add(n);
        candidate[n - 1] = Math.max(...item.variants.map((v) => v.ms));
      }
      if (!valid) continue;
      // The upper bound is attained only when every strictly smaller duration
      // is rejected. Never pick a larger value for an incomplete series.
      const total = totals[row.no];
      const exact =
        total &&
        total[0] === row.name &&
        row.laps === laps &&
        candidate.length === laps &&
        Array.from(candidate).every((ms) => Number.isSafeInteger(ms) && ms > 0) &&
        candidate.reduce((sum, ms) => sum + ms, 0) === total[1];
      for (const item of items) {
        const [a, b] = item.variants;
        const pos = year === 1988 && item.lap === 24 ? positions[item.name] : null;
        if (pos && item.variants.filter((v) => +v.position === pos).length === 1) item.position = pos;
        const best = fastest[year][row.no];
        const published =
          best &&
          best[0] === row.name &&
          best[1] === item.lap &&
          item.variants.filter((v) => v.ms === best[2]).length === 1;
        if (a.ms === b.ms || exact || published) {
          item.resolution = published ? "Official best" : a.ms === b.ms ? "Agreed" : "Finish check";
          item.reviewed = published ? best[2] : candidate[item.lap - 1];
          if (!row.reviewed) row.reviewed = row.times.slice();
          row.reviewed[item.lap - 1] = item.reviewed;
        }
      }
    }
  }
  function localRows(event, drivers, teams, statuses) {
    const { race, data } = event;
    const entries = new Map();
    const rows = data.results.map((r) => {
      const [entry, id, team, no, grid, , raw, , points, laps, time] = r;
      const status = statuses.get(r[16]);
      const place = status === "Disqualified" ? "DSQ" : raw;
      const result = place === "DSQ" ? status : time || status;
      const row = {
        entry,
        id,
        no,
        name: drivers.get(id),
        team: teams.get(team),
        place,
        grid,
        points,
        laps,
        result,
        times: [],
      };
      entries.set(id, entries.has(id) ? null : row);
      return row;
    });
    const expected = car51.get(race.raceId);
    if (expected) {
      const linked = entries.get(868);
      check(
        race.year === 2026 &&
          linked?.no === "51" &&
          linked.laps === expected &&
          !entries.has(850) &&
          !data.clean_laps.some((r) => r[0] === 868),
        "Ambiguous event identity.",
      );
      const labels = data.clean_laps.filter((r) => r[0] === 850).map((r) => r[1]);
      check(
        labels.length === expected &&
          new Set(labels).size === expected &&
          labels.every((n) => n >= 1 && n <= expected),
      );
      entries.set(850, linked);
    }
    for (const [id, n, , ms] of data.clean_laps) {
      const row = entries.get(id);
      check(row && !row.times[n - 1] && Number.isInteger(ms) && ms > 0);
      row.times[n - 1] = ms;
    }
    return {
      rows,
      assigned: expected || 0,
      conflicts: event.conflicting_lap_keys_excluded,
      source: event.attribution,
    };
  }
  function compare(a, b, from, to) {
    check(a !== b, "Choose two different drivers.");
    check(
      Number.isInteger(from) &&
        Number.isInteger(to) &&
        from >= 1 &&
        from <= to &&
        to <= Math.max(a.length, b.length),
      "Enter a valid first and last lap.",
    );
    let gain = 0,
      quicker = 0,
      missing = 0;
    const pairs = [];
    for (let n = from; n <= to; n++) {
      const left = a[n - 1],
        right = b[n - 1];
      const ok = [left, right].every((x) => Number.isInteger(x) && x > 0);
      const delta = ok ? right - left : null;
      if (ok) {
        gain += delta;
        if (delta > 0) quicker++;
      } else missing++;
      pairs.push({ n, left, right, delta });
    }
    return { pairs, gain: missing ? null : gain, quicker, missing };
  }
  const api = { reviewTimes, decode, request, loader, openPack, compare, localRows };
  if (typeof module !== "undefined") module.exports = api;
  else root.RaceHistory = api;
})(globalThis);
