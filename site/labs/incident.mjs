// OBS-03. Replay original scheduled packet times. Published labels come from OBS-02.
export function clock(data, scores) {
  const base = Date.parse(scores.test_from);
  const input = data["4"].car_data.filter((r) => Date.parse(r[0]) >= base);
  const origin = Date.parse(input[0][0]);
  if (input.length !== scores.scenarios[0].length)
    throw Error("Mismatched time base.");
  return input.map(([utc, speed, rpm], i) => {
    const t = (Date.parse(utc) - origin) / 1000;
    if (
      Math.abs(t - scores.scenarios[0][i][0]) > 0.002 ||
      !Number.isFinite(speed + rpm)
    )
      throw Error("Mismatched packet clock.");
    return { t, speed, rpm };
  });
}
export function correlation(rows) {
  const pairs = rows.filter((a) => a.every(Number.isFinite)),
    n = pairs.length;
  if (n < 5) return null;
  const avg = (k) => pairs.reduce((s, v) => s + v[k], 0) / n,
    u = avg(0),
    v = avg(1);
  let xy = 0,
    xx = 0,
    yy = 0;
  for (const [x, y] of pairs) {
    xy += (x - u) * (y - v);
    xx += (x - u) ** 2;
    yy += (y - v) ** 2;
  }
  return xx * yy ? xy / Math.sqrt(xx * yy) : null;
}
export function incident(data, scores, p) {
  const packets = clock(data, scores);
  let state = p.seed >>> 0;
  const rnd = () =>
    (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296;
  if (
    !scores.scenarios[p.mode] ||
    ![1, 2, 3, 4].includes(p.stride) ||
    ![p.loss, p.jitter, p.buffer, p.cut].every(Number.isFinite) ||
    p.loss < 0 ||
    p.loss > 100 ||
    p.jitter < 0 ||
    p.buffer < 0
  )
    throw Error("Invalid network settings.");
  let start = -1;
  const frames = packets
    .map(({ t, speed, rpm }, i) => {
      const [, label, a, b, reason, gap] = scores.scenarios[p.mode][i];
      if (!i || scores.scenarios[p.mode][i - 1][1] !== label) start = i;
      const k = i - start + 1;
      const value =
        label === 1
          ? speed + 290
          : label === 2
            ? speed + 7 * k
            : label === 3
              ? packets[start - 1].speed
              : label === 4
                ? null
                : label === 6
                  ? packets[start - 1].speed - 8 * k
                  : speed;
      const lost = rnd() * 100 < p.loss,
        ms = Math.round(18 + p.jitter * rnd());
      return {
        i,
        t,
        label,
        reason,
        gap: Boolean(gap),
        speed: value,
        rpm,
        ms,
        lost,
        score: p.detector ? b : a,
      };
    })
    .filter((f) => f.i % p.stride === 0);
  function receive(limit, hold) {
    let last = null,
      alerts = 0,
      hits = 0,
      misses = 0,
      unknown = 0,
      retained = 0,
      masked = 0;
    const rows = frames.map((f) => {
      const reason = f.lost
        ? "Lost packet"
        : f.ms > limit
          ? "Too late"
          : f.speed === null
            ? "No speed"
            : f.gap
              ? "Archive gap"
              : "";
      const flagged = !reason && f.score >= p.cut;
      let shown = reason ? null : f.speed,
        estimated = false;
      if (reason) {
        unknown++;
        if (f.label) masked++;
        if (hold && last && f.t - last.t <= 1 && !f.gap) {
          estimated = true;
          retained++;
          shown = last.speed;
        }
      } else {
        last = f;
        if (flagged) {
          if (f.label) hits++;
          else alerts++;
        } else if (f.label) misses++;
      }
      return {
        ...f,
        reasonText: reason || f.reason,
        available: !reason,
        flagged,
        estimated,
        shown,
        status: reason ? "Unknown" : flagged ? "Alert" : "Quiet",
      };
    });
    return {
      rows,
      hits,
      alerts,
      misses,
      unknown,
      retained,
      masked,
      correlation: correlation(
        rows.filter((x) => x.available).map((x) => [x.speed, x.rpm]),
      ),
    };
  }
  return {
    run: receive(p.buffer, p.hold),
    reference: receive(80, false),
    names: scores.names,
    source: scores.source,
  };
}
