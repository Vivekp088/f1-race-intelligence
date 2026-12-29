// SI throughout. Coordinate u runs from 0 to 3, one distance fraction per timing sector.
// A speed gap reserves coordinate space but never yields a sample or an event.
export const VERSION = "1.0.0";
const G = 9.80665;
const bad = (why) => {
  throw new RangeError(why);
};
function range(n, lo, hi) {
  if (!Number.isFinite(n) || n < lo || n > hi)
    bad("Outside the supported range.");
  return n;
}
export function prepare(rows, splits, excluded = false) {
  if (
    !Array.isArray(rows) ||
    rows.length < 3 ||
    rows.length > 4096 ||
    splits.length !== 3
  )
    bad("Incomplete lap.");
  const anchors = [0];
  for (const dt of splits) anchors.push(anchors.at(-1) + range(dt, 0.01, 300));
  const end = anchors.at(-1),
    points = [],
    gaps = [];
  let d = 0;
  for (const sample of rows) {
    const { t, v } = sample;
    range(t, 0, end + 1e-6);
    range(v, 0, 125);
    const prev = points.at(-1);
    if (prev) {
      if (t <= prev.t || v + prev.v <= 0)
        bad("Time and distance must increase.");
      d += ((t - prev.t) * (v + prev.v)) / 2;
      if (t - prev.t > 1) gaps.push([prev.t, t]);
    }
    points.push({ ...sample, d });
  }
  const first = points[0],
    last = points.at(-1);
  if (first.t > 1 || end - last.t > 1) bad("Lap edges missing.");
  // Recorded crossing times anchor the clock. Edge speeds are held only for quadrature.
  const cuts = [-first.t * first.v];
  for (const t of anchors.slice(1, 3)) {
    const i = points.findIndex((p) => p.t >= t),
      a = points[i - 1],
      b = points[i];
    if (!a || !b || (b.t - a.t > 1 && t !== b.t))
      bad("No reliable sector crossing.");
    const dt = t - a.t;
    cuts.push(a.d + dt * (a.v + ((b.v - a.v) * dt) / (b.t - a.t) / 2));
  }
  cuts.push(d + (end - last.t) * last.v);
  if (cuts.some((c, i) => i && c <= cuts[i - 1]))
    bad("Invalid sector distance.");
  for (const p of points) {
    const i = p.t < anchors[1] ? 0 : p.t < anchors[2] ? 1 : 2;
    p.u = i + (p.d - cuts[i]) / (cuts[i + 1] - cuts[i]);
    p.d -= cuts[0];
  }
  const clock = points.map(({ u, t }) => ({ u, t }));
  for (const [i, t] of anchors.entries())
    if (!clock.some((p) => Math.abs(p.u - i) < 1e-9)) clock.push({ u: i, t });
  clock.sort((a, b) => a.u - b.u);
  return { points, clock, anchors, splits, gaps, excluded };
}
export function timeAt(lap, u) {
  if (!Number.isFinite(u) || u < 0 || u > 3) return null;
  if (Number.isInteger(u)) return lap.anchors[u];
  const i = lap.clock.findIndex((p) => p.u >= u),
    a = lap.clock[i - 1],
    b = lap.clock[i];
  if (!b) return null;
  if (b.u === u) return b.t;
  if (!a || b.t - a.t > 1) return null;
  return a.t + ((u - a.u) / (b.u - a.u)) * (b.t - a.t);
}
function interval(lap, start, end) {
  const a = timeAt(lap, start),
    b = timeAt(lap, end);
  if (a == null || b == null || lap.gaps.some(([x, y]) => a < y && b > x))
    return null;
  return b - a;
}
export function delta(ref, run, n) {
  if (!Number.isInteger(n)) bad("Choose a whole number of intervals.");
  range(n, 1, 30);
  const diff = (u) => {
    const a = timeAt(ref, u),
      b = timeAt(run, u);
    return a == null || b == null ? null : b - a;
  };
  const rows = Array.from({ length: 3 * n }, (_, i) => {
    const u = i / n,
      end = (i + 1) / n,
      a = interval(ref, u, end),
      b = interval(run, u, end);
    return {
      sector: 1 + Math.floor(u),
      start: u,
      end,
      split: a == null || b == null ? null : b - a,
      total: diff(end),
    };
  });
  return {
    rows,
    finish: diff(3),
    best: ref.splits.reduce((s, v, i) => s + Math.min(v, run.splits[i]), 0),
    sectors: run.splits.map((v, i) => v - ref.splits[i]),
  };
}

// Require an off-to-on transition, sustained switch and a confirmed release.
// Short false releases below 0.18 s are bridged. Never cross a missing channel.
export function brakes(lap, hold = 0.2) {
  range(hold, 0.05, 1);
  if (lap.excluded) return [];
  const events = [],
    p = lap.points;
  let start = -1,
    off = -1;
  const good = (r) => r && typeof r.brake === "boolean" && !r.excluded;
  for (let i = 1; i < p.length; i++) {
    const r = p[i],
      prev = p[i - 1];
    if (!good(r) || !good(prev) || r.t - prev.t > 1) {
      start = off = -1;
      continue;
    }
    if (start < 0) {
      if (r.brake && !prev.brake) start = i;
      continue;
    }
    if (!r.brake && off < 0) off = i;
    if (off >= 0 && r.t - p[off].t >= 0.18) {
      const a = p[start],
        b = p[off],
        span = b.t - a.t;
      if (span >= hold && b.v < a.v) {
        const segment = p.slice(start, off + 1),
          coarse = segment.some(
            (v, k) => k > 0 && v.t - segment[k - 1].t > 0.5,
          );
        events.push({
          index: start,
          start: a.u,
          end: b.u,
          t: a.t,
          entry: a.v,
          exit: b.v,
          minimum: Math.min(...segment.map((x) => x.v)),
          distance: b.d - a.d,
          g: (b.v - a.v) / (span * G),
          gear: a.gear,
          quality: coarse || off - start < 2 ? "Sparse" : "Sampled",
        });
      }
      start = r.brake ? i : -1;
      off = -1;
    } else if (r.brake) off = -1;
  }
  return events;
}
export function coasts(lap, ref, threshold = 5, minimum = 0.3) {
  range(threshold, 0, 30);
  range(minimum, 0.05, 2);
  if (lap.excluded || ref.excluded) return [];
  const p = lap.points,
    events = [];
  for (const stop of brakes(lap)) {
    let i = stop.index;
    while (i > 0) {
      const a = p[i - 1],
        b = p[i];
      if (
        a.excluded ||
        a.brake !== false ||
        a.throttle == null ||
        a.throttle > threshold ||
        b.t - a.t > 1
      )
        break;
      i--;
    }
    const a = p[i],
      b = p[stop.index],
      prior = p[i - 1];
    if (
      !prior ||
      prior.excluded ||
      prior.brake !== false ||
      !(prior.throttle > threshold) ||
      a.t - prior.t > 1 ||
      b.t - a.t < minimum
    )
      continue;
    const comparison = interval(ref, a.u, b.u);
    events.push({
      start: a.u,
      end: b.u,
      t: a.t,
      duration: b.t - a.t,
      distance: b.d - a.d,
      change: comparison == null ? null : b.t - a.t - comparison,
      quality: stop.index - i === 1 ? "One sample" : "Candidate",
    });
  }
  return events;
}
function median(data) {
  const a = [...data].sort((x, y) => x - y),
    k = Math.floor(a.length / 2);
  return a.length % 2 ? a[k] : (a[k] + a[k - 1]) / 2;
}
export function stints(laps) {
  if (!Array.isArray(laps) || laps.length > 100) bad("Invalid stint coverage.");
  const groups = [];
  for (const [i, [compound, age, ms, pos, temp, , flags]] of laps.entries()) {
    if (
      i === 0 ||
      compound !== laps[i - 1][0] ||
      age !== laps[i - 1][1] + 1 ||
      flags.includes("O")
    )
      groups.push([]);
    const reason =
      flags ||
      (!Number.isFinite(ms) || ms <= 0 || !Number.isFinite(age)
        ? "missing"
        : "");
    groups
      .at(-1)
      .push({
        lap: i + 1,
        compound,
        age,
        time: ms > 0 ? ms / 1000 : null,
        pos,
        temp,
        reason,
      });
  }
  return groups;
}
function line(rows) {
  const slopes = [];
  rows.forEach((b, i) => {
    for (const a of rows.slice(0, i)) {
      if (b.age <= a.age) bad("Age must increase within a set.");
      slopes.push((b.time - a.time) / (b.age - a.age));
    }
  });
  const slope = median(slopes),
    intercept = median(rows.map((r) => r.time - slope * r.age));
  return { slope, intercept };
}
export function fit(rows) {
  const clean = rows.filter(
    (r) => !r.reason && Number.isFinite(r.time) && Number.isFinite(r.age),
  );
  if (clean.length < 5 || rows.length > 100)
    bad("At least five usable laps are required.");
  const { slope, intercept } = line(clean);
  const jack = clean.map((_, i) => line(clean.filter((r, j) => i !== j)).slope);
  return {
    slope,
    intercept,
    low: Math.min(...jack),
    high: Math.max(...jack),
    count: clean.length,
    residuals: clean.map((r) => ({
      ...r,
      fitted: intercept + slope * r.age,
      residual: r.time - (intercept + slope * r.age),
    })),
  };
}
export function sensitivity(rows, burn, penalty, evolution) {
  range(burn, 0, 4);
  range(penalty, 0, 0.12);
  range(evolution, -0.1, 0.1);
  const base = fit(rows),
    relief = burn * penalty - evolution;
  const scenarios = [0.75, 1, 1.25].map((f) => ({
    burn: f * burn,
    slope: base.slope + f * burn * penalty - evolution,
  }));
  return {
    base,
    scenarios,
    slope: base.slope + relief,
    low: base.low + 0.75 * burn * penalty - evolution,
    high: base.high + 1.25 * burn * penalty - evolution,
    identifiable: false,
  };
}
// Integrate dv/a(v) and v dv/a(v) with midpoint quadrature. CdA is effective drag area.
export function braking({ v0, v1, a, mass, mu, area }, n = 200) {
  range(v0, 1, 125);
  range(v1, 0, v0);
  range(a, 0.01, 100);
  range(mass, 100, 3000);
  range(mu, 0.05, 8);
  range(area, 0, 5);
  if (v1 >= v0 || !Number.isInteger(n) || n < 2 || n > 2000)
    bad("Check speeds and solver steps.");
  const limit = Math.min(a, mu * G),
    step = (v0 - v1) / n,
    series = [];
  let t = 0,
    d = 0;
  for (let i = 0; i <= n; i++) {
    const v = v0 - step * i;
    if (i) {
      const mid = v + step / 2,
        dt = step / (limit + (0.5 * 1.2 * area * mid ** 2) / mass);
      t += dt;
      d += dt * mid;
    }
    series.push({ v, t, d, energy: 0.5 * mass * (v0 * v0 - v * v) });
  }
  return {
    series,
    d,
    t,
    energy: series.at(-1).energy,
    limit,
    ideal: (v0 * v0 - v1 * v1) / (2 * limit),
  };
}
