// Single clock per race. Only interpolate within a recorded lap.
(function (root) {
  const keys = [
    63, 149, 10, 46, 49, 151, 23, 22, 75, 2, 19, 7, 4, 39, 153, 144, 5, 61, 9,
    65, 14, 152, 150, 70, 6, 15, 55, 12,
  ];
  const clamp = (x) => Math.max(0, Math.min(1, x));
  function splits(row, length, layout) {
    const s1 = row?.duration_sector_1,
      s2 = row?.duration_sector_2,
      s3 = row?.duration_sector_3;
    if (s1 > 0 && s2 > 0 && s1 + s2 < length) return [0, s1, s1 + s2, length];
    if (s2 > 0 && s3 > 0 && s2 + s3 < length)
      return [0, length - s2 - s3, length - s3, length];
    const [a, b, c] = layout.splits;
    return [
      0,
      (length * a) / (a + b + c),
      (length * (a + b)) / (a + b + c),
      length,
    ];
  }
  function openingRows(rows) {
    return rows.map(
      ([
        driver_number,
        lap_number,
        start,
        lap_duration,
        duration_sector_1,
        duration_sector_2,
        duration_sector_3,
        out,
      ]) => ({
        driver_number,
        lap_number,
        lap_duration,
        date_start: new Date(start).toISOString(),
        duration_sector_1,
        duration_sector_2,
        duration_sector_3,
        is_pit_out_lap: !!out,
      }),
    );
  }
  function build(race, pack, codes, from, to, layout, openings = {}, fullGrid = false) {
    const supplement = openingRows(openings[race.id] || []);
    if (!pack?.laps.length)
      throw Error("Race timing unavailable. Reload to retry.");
    if (
      ![from, to].every(Number.isInteger) ||
      from < 1 ||
      from > to ||
      to > race.laps
    )
      throw Error("Check the first and last lap.");
    if (
      codes.length < 2 ||
      codes.length > (fullGrid ? race.drivers.length : 5) ||
      new Set(codes).size !== codes.length
    )
      throw Error("Pick two to five different drivers.");
    const cars = [],
      missing = [];
    for (const code of codes) {
      const entry = race.drivers.find((d) => d[0] === code);
      if (!entry) throw Error("Driver missing from this race.");
      const [, num, status, completed] = entry;
      const byNumber = new Map();
      for (const row of [...pack.laps, ...supplement])
        if (row.driver_number === num) byNumber.set(row.lap_number, row);
      const rows = Array.from(byNumber.values()).sort(
        (a, b) => a.lap_number - b.lap_number,
      );
      const laps = [];
      for (const [i, r] of rows.entries()) {
        const n = r.lap_number,
          start = Date.parse(r.date_start) / 1000,
          next = rows[i + 1];
        if (n < from || n > to || !Number.isFinite(start) || n > completed)
          continue;
        const stamp =
          next?.lap_number === n + 1 ? Date.parse(next.date_start) / 1000 : NaN;
        const duration = r.lap_duration || stamp - start;
        if (!(duration > 20)) continue;
        // Preserve the next measured crossing when rounding differs. Leave long gaps blank.
        const end =
          stamp > start && stamp - start - duration < 2
            ? stamp
            : start + duration;
        if (!(end > start + 20)) continue;
        laps.push({
          n,
          start,
          end,
          cuts: splits(r, end - start, layout),
          out: r.is_pit_out_lap,
          into: next?.lap_number === n + 1 && !!next.is_pit_out_lap,
        });
      }
      if (!laps.length) {
        missing.push(code);
        continue;
      }
      const last = laps.at(-1);
      cars.push({
        code,
        num,
        laps,
        byLap: new Map(laps.map((l) => [l.n, l])),
        start: laps[0].start,
        end: last.end,
        completed,
        status,
        finish:
          last.n < Math.min(to, completed)
            ? "Timing ends"
            : completed <= to && !/^\d+$/.test(status)
              ? status
              : last.n < to
                ? "−" + (to - last.n) + " lap" + (to - last.n === 1 ? "" : "s")
                : "Finish",
      });
    }
    if (cars.length < 2)
      throw Error(
        "Fewer than two drivers recorded laps here. Choose earlier laps or change " +
          missing.join(", ") +
          ".",
      );
    const start = Math.min(...cars.map((c) => c.start)),
      end = Math.max(...cars.map((c) => c.end));
    const marks = [],
      battles = [],
      stops = [];
    for (let n = from; n <= to; n++) {
      const times = cars
        .flatMap((c) =>
          c.byLap.has(n) ? [{ ...c.byLap.get(n), code: c.code }] : [],
        )
        .sort((a, b) => a.end - b.end);
      if (!times.length) continue;
      marks.push({ n, t: Math.min(...times.map((l) => l.start)) - start });
      for (const [i, l] of times.entries()) {
        if (l.into && l.end - l.start < 400)
          stops.push({ n, t: l.start + l.cuts[2] - start, code: l.code });
        if (i)
          battles.push({
            n,
            t: Math.max(0, times[i - 1].end - start - 8),
            gap: l.end - times[i - 1].end,
            pair: times[i - 1].code + " / " + l.code,
          });
      }
    }
    return {
      cars,
      start,
      span: end - start,
      missing,
      marks,
      stops: stops.sort((a, b) => a.t - b.t),
      battles: battles.sort((a, b) => a.gap - b.gap),
    };
  }
  function state(car, time) {
    const lap = car.laps.find((l) => time >= l.start && time < l.end);
    if (!lap)
      return {
        label:
          time < car.start
            ? "Waiting"
            : time >= car.end
              ? car.finish
              : "No timing",
      };
    if (lap.end - lap.start > 400)
      return { label: "Long interval", resume: lap.end };
    const t = time - lap.start,
      sector = t < lap.cuts[1] ? 0 : t < lap.cuts[2] ? 1 : 2;
    return {
      lap,
      sector,
      f: clamp(
        (t - lap.cuts[sector]) / (lap.cuts[sector + 1] - lap.cuts[sector]),
      ),
    };
  }
  const api = { keys, clamp, splits, build, state };
  if (typeof module !== "undefined") module.exports = api;
  else root.Ghost = api;
})(globalThis);
