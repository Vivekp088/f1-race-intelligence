// Original educational courses and cyclic point-mass speed envelopes. SI internally.
import { base, force } from "./aero.mjs";
import { ceiling } from "./vehicle-models.mjs";
const { hypot, sin, cos, sqrt, min, max, PI } = Math,
  g = 9.80665;
export const range = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
const sum = (a) => a.reduce((x, y) => x + y, 0);
const dist = (a, b) => hypot(a[0] - b[0], a[1] - b[1]);
export function geometry(xy) {
  const n = xy.length;
  if (n < 8 || n > 1200 || xy.some((a) => !a.every(Number.isFinite)))
    throw RangeError("Incomplete circuit coverage");
  const ds = xy.map((a, i) => dist(a, xy[(i + 1) % n]));
  if (min(...ds) < 1e-6) throw RangeError("Repeated track point");
  const k = xy.map(([x, y], i) => {
    const j = (i + n - 1) % n,
      [u, v] = xy[j],
      [a, b] = xy[(i + 1) % n];
    return (
      (2 * ((x - u) * (b - y) - (y - v) * (a - x))) /
      (ds[j] * ds[i] * dist(xy[j], xy[(i + 1) % n]))
    );
  });
  if (!k.every(Number.isFinite)) throw RangeError("Degenerate track");
  return { xy, k, ds, L: sum(ds), bend: sum(k.map((c, i) => c * c * ds[i])) };
}
export function course(which, n = 240) {
  if (![0, 1, 2].includes(which) || !Number.isInteger(n) || n < 60 || n > 960)
    throw RangeError("Choose a teaching course");
  return range(n, (i) => {
    const a = (2 * PI * i) / n;
    if (which === 2) return [110 * cos(a), 110 * sin(a)];
    if (which === 1)
      return [345 * cos(a) + 38 * cos(3 * a), 166 * sin(a) - 40 * sin(2 * a)];
    return [
      345 * cos(a) + 45 * sin(2 * a),
      197 * sin(a) + 55 * sin(3 * a) + 32 * cos(2 * a),
    ];
  });
}
// All lines are periodic offsets from the same center stations, plus car margin.
export function lane(which, width, n = 240) {
  if (!(width >= 6 && width <= 22)) throw RangeError("Check road width");
  const xy = course(which, n),
    normal = xy.map((_, i) => {
      const [x, y] = xy[(i + n - 1) % n],
        [a, b] = xy[(i + 1) % n],
        d = hypot(a - x, b - y);
      return [(y - b) / d, (a - x) / d];
    });
  const offset = (o) =>
    xy.map(([x, y], i) => [x + normal[i][0] * o[i], y + normal[i][1] * o[i]]);
  return {
    xy,
    margin: width / 2 - 1,
    offset,
    edges: [-1, 1].map((sign) => offset(xy.map(() => (sign * width) / 2))),
  };
}
export const car = {
  mass: 800,
  mu: 1.55,
  kw: 480,
  brake: 34,
  cl: 3.3,
  cd: 0.88,
};
function factors(p) {
  if (!(
    p.mass >= 400 &&
    p.mass <= 1500 &&
    p.mu > 0 &&
    p.mu <= 3 &&
    p.kw > 0 &&
    p.kw <= 1200 &&
    p.brake > 0 &&
    p.brake <= 65
  ))
    throw RangeError("Invalid mass, grip, braking or power");
  const f = force({ ...base, speed: 1, cl: p.cl, cd: p.cd });
  return [p.mu * g, (p.mu * f.load) / p.mass, f.drag / p.mass];
}
export function envelope(track, p = car, plan = [0, 0, 0, 0]) {
  const [a, b, d] = factors(p),
    { ds, k } = track,
    n = ds.length;
  if (plan.length !== 4 || plan.some((t) => !(t >= 0 && t <= 350)))
    throw RangeError("Power outside the model");
  // Leave enough grip to balance drag at constant speed. Also cap the speed
  // at steady engine-only power unless electrical assistance is available.
  const zone = (i) => Math.floor((4 * i) / n);
  const cap = k.map((c, i) =>
    min(
      95,
      sqrt(a / max(1e-9, hypot(c, d) - b)),
      Math.cbrt(
        (1000 * (p.kw + 0.9 * plan[zone(i)])) / (p.mass * max(1e-12, d)),
      ),
    ),
  );
  const v = cap.slice();
  function spare(q, c) {
    return sqrt(max(0, (a + b * q) ** 2 - (q * c) ** 2));
  }
  let change = 1,
    iterations = 0;
  while (change > 1e-7 && iterations++ < 32) {
    change = 0;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n,
        q = v[i] ** 2;
      const power =
        1000 * (p.kw + 0.9 * min(plan[zone(i)], ceiling(v[i] * 3.6)));
      const acc = min(spare(q, k[i]), power / (p.mass * v[i])) - d * q;
      const next = min(v[j], sqrt(max(0, q + 2 * ds[i] * acc)));
      change = max(change, v[j] - next);
      v[j] = next;
    }
    for (let i = n - 1; i >= 0; i--) {
      const j = (i + 1) % n,
        q = v[j] ** 2;
      const decel = min(p.brake, spare(q, k[j])) + d * q;
      const next = min(v[i], sqrt(q + 2 * ds[i] * decel));
      change = max(change, v[i] - next);
      v[i] = next;
    }
  }
  if (!(min(...v) > 0) || change > 1e-7)
    throw RangeError("Speed envelope did not converge");
  let time = 0,
    s = 0,
    spent = 0,
    heat = 0,
    brakeLength = 0,
    driveLength = 0,
    load = 0;
  const rows = v.map((u, i) => {
    const j = (i + 1) % n,
      w = v[j],
      dt = (2 * ds[i]) / (u + w),
      ax = (w * w - u * u) / (2 * ds[i]),
      wheel = ax + d * u * u;
    const electric = min(
      plan[zone(i)],
      ceiling(3.6 * u),
      max(0, ((wheel * p.mass * u) / 1000 - p.kw) / 0.9),
    );
    const row = [s, u * 3.6, ax / g, k[i] * 1000, time, electric, spent];
    spent += (electric * dt) / 1000;
    time += dt;
    s += ds[i];
    if (wheel < -0.05) {
      heat -= (wheel * ds[i] * p.mass) / 1e6;
      brakeLength += ds[i];
    }
    if (ax > 0.5) driveLength += ds[i];
    load += u * u * dt;
    return row;
  });
  rows.push([s, ...rows[0].slice(1, 4), time, rows[0][5], spent]);
  return {
    rows,
    time,
    spent,
    heat,
    brakePct: (100 * brakeLength) / s,
    drivePct: (100 * driveLength) / s,
    rms: sqrt(load / time),
    maxV: max(...v) * 3.6,
  };
}
export const columns = [
  "Distance · m",
  "Speed · km/h",
  "Longitudinal · g",
  "Curvature · 1/km",
  "Elapsed · s",
  "Assist · kW DC",
  "Used · MJ",
];
export function lines(p) {
  const road = lane(p.course, p.width),
    n = road.xy.length,
    center = geometry(road.xy);
  const bend = center.k,
    peak = max(...bend.map(Math.abs)),
    wave = range(n, (i) => cos((4 * PI * i) / n));
  const wins = [null, null, null, null];
  for (const u of [0, 1, -1, 0.5, -0.5])
    for (const v of [0, -1, 1])
      for (const w of [0, -1, 1]) {
        if (p.course === 2 && (v || w)) continue;
        const shape = bend.map((c, i) => u + (v * c) / peak + w * wave[i]),
          m = max(1, ...shape.map(Math.abs));
        const offsets = shape.map((h) => (road.margin * h) / m);
        const t = geometry(road.offset(offsets)),
          run = envelope(t, p),
          choice = { ...run, ...t, offsets };
        if (!wins[0]) wins[0] = choice;
        for (const [i, key] of [
          [1, "L"],
          [2, "bend"],
          [3, "time"],
        ])
          if (!wins[i] || wins[i][key] > choice[key]) wins[i] = choice;
      }
  const selected = wins[p.line];
  return {
    columns: [...columns, "X · m", "Y · m", "Offset · m"],
    rows: selected.rows.map((row, i) => [
      ...row,
      ...selected.xy[i % n],
      selected.offsets[i % n],
    ]),
    stats: {
      "Lap · s": selected.time,
      "Path · m": selected.L,
      "Margin · m": road.margin - max(...selected.offsets.map(Math.abs)),
    },
    map: selected.xy,
    edges: road.edges,
    alternatives: wins.map((w) => w.xy),
    table: {
      labels: ["Line", "Time · s", "Distance · m", "∫κ² ds · 1/m"],
      data: wins.map((r, i) => [
        ["Center", "Shortest", "Least curvature", "Quickest"][i],
        r.time,
        r.L,
        r.bend,
      ]),
    },
    detail:
      "Gray marks the road edges. White dashes show the center, gold the shortest, purple the smoothest and cyan the quickest candidate. A white dot follows the selected line. Lines can overlap.",
  };
}
export function timeStudy(p) {
  const t = geometry(course(p.course, 120 * 2 ** p.mesh)),
    r = envelope(t, p);
  const table = {
    labels: ["Change", "Lap · s", "Difference · s"],
    data: [
      ["Mass +25 kg", "mass", 25],
      ["Grip +0.05", "mu", 0.05],
      ["Power +25 kW", "kw", 25],
      ["Drag +0.05", "cd", 0.05],
      ["Brakes +2 m/s²", "brake", 2],
    ].map(([key, k, delta]) => {
      const value = envelope(t, { ...p, [k]: p[k] + delta }).time;
      return [key, value, value - r.time];
    }),
  };
  return {
    columns,
    rows: r.rows,
    map: t.xy,
    stats: {
      "Lap · s": r.time,
      "Peak · km/h": r.maxV,
      "Braking · %": r.brakePct,
    },
    table,
    detail:
      "Cyan shows acceleration, red shows deceleration and gray shows steady speed. Compare single changes below.",
  };
}
export function front(items, x, y) {
  return items.filter(
    (r) =>
      !items.some(
        (a) => a[x] <= r[x] && a[y] <= r[y] && (a[x] < r[x] || a[y] < r[y]),
      ),
  );
}
export function aeroStudy(p) {
  const t = geometry(course(p.course));
  const run = (dc, dl, bias) => {
    const input = {
      ...car,
      cl: car.cl + dl,
      cd: car.cd + dc,
      mu: car.mu * (1 - 0.002 * Math.abs(bias)),
      mass: p.mass,
    };
    const r = envelope(t, input);
    return {
      ...r,
      dc,
      dl,
      bias,
      load: force({ ...base, cl: input.cl, cd: input.cd, speed: 60 }).load,
      drag: force({ ...base, cl: input.cl, cd: input.cd, speed: 60 }).drag,
    };
  };
  const a = run(0, 0, 0),
    b = run(p.dc, p.dl, p.bias),
    xs = [a, b];
  for (const dc of [-0.08, 0, 0.08])
    for (const dl of [-0.3, 0, 0.3]) xs.push(run(p.dc + dc, p.dl + dl, p.bias));
  const best = front(xs, "time", "drag");
  return {
    columns,
    rows: b.rows,
    map: t.xy,
    stats: {
      "Lap · s": b.time,
      "vs stock · s": b.time - a.time,
      "Drag · N": b.drag,
    },
    scatter: xs.map((r) => [r.drag, r.time, +best.includes(r)]),
    axes: ["Drag · N", "Lap · s"],
    table: {
      labels: [
        "Package",
        "ΔCd",
        "ΔCl",
        "Time · s",
        "Drag · N",
        "Load · N",
        "Frontier",
      ],
      data: xs
        .map((r, i) => [
          i === 0 ? "Stock" : i === 1 ? "Selected" : "Option " + (i - 1),
          r.dc,
          r.dl,
          r.time,
          r.drag,
          r.load,
          best.includes(r) ? "Yes" : "—",
        ])
        .sort((a, b) => a[3] - b[3]),
    },
    detail:
      "At 60 m/s, the gold options offer the quickest model lap for their drag or less. Below, ranked packages vary the selected coefficients by ±0.08 drag and ±0.30 downforce.",
  };
}
export function deploy(p) {
  const t = geometry(course(p.course)),
    input = { ...car, kw: p.kw },
    cost = (plan) => ({ ...envelope(t, input, plan), plan });
  // A finite search over four station groups always includes coast and even use.
  const candidates = [];
  for (let h = 0; h <= 8; h++)
    candidates.push(cost(Array(4).fill((p.limit * h) / 8)));
  const ok = (r) => r.spent <= p.budget + 1e-10;
  const even = candidates.filter(ok).sort((a, b) => a.time - b.time)[0];
  for (let code = 1; code < 81; code++)
    candidates.push(
      cost(range(4, (j) => (p.limit * (Math.floor(code / 3 ** j) % 3)) / 2)),
    );
  const legal = candidates.filter(ok).sort((a, b) => a.time - b.time),
    r = legal[0];
  return {
    columns,
    rows: r.rows,
    map: t.xy,
    stats: {
      "Lap · s": r.time,
      "Used · MJ": r.spent,
      "Saved · s": even.time - r.time,
    },
    plan: r.plan,
    even: even.time,
    table: {
      labels: ["Pattern", "Q1", "Q2", "Q3", "Q4", "Time · s", "Used · MJ"],
      data: [
        ["Off", candidates[0]],
        ["Even", even],
        ["Best", r],
        ["Full", candidates[8]],
      ].map(([s, row]) => [
        s + (ok(row) ? "" : " · over budget"),
        ...row.plan,
        row.time,
        row.spent,
      ]),
    },
    detail:
      "Gold marks electrical assist. Each quarter contains 60 stations. Requests below are kW DC. " +
      legal.length +
      " of " +
      candidates.length +
      " tested plans fit the budget, including repeated patterns. " +
      (ok(candidates[8])
        ? "The full request fits."
        : "The full request exceeds the energy budget."),
  };
}
// A reference drawing has no width data. Resample distance and smooth before
// taking curvature. Do not optimize a racing line on this unsurveyed path.
export function profile(p, archive) {
  const snap = archive?.[p.track];
  if (!snap?.xy?.length || !(snap.meters > 0))
    throw RangeError(
      "Profile unavailable. Missing reference geometry or length.",
    );
  const raw = snap.xy,
    ds = raw.map((a, i) => dist(a, raw[(i + 1) % raw.length])),
    scale = snap.meters / sum(ds);
  const n = Math.round(snap.meters / p.step);
  let ix = 0,
    len = 0;
  const pts = range(n, (i) => {
    const s = (i * snap.meters) / n / scale;
    while (ix < ds.length - 1 && s > len + ds[ix]) len += ds[ix++];
    const q = (s - len) / ds[ix],
      a = raw[ix],
      b = raw[(ix + 1) % raw.length];
    return [
      (a[0] * (1 - q) + b[0] * q) * scale,
      (a[1] * (1 - q) + b[1] * q) * scale,
    ];
  });
  let sm = pts;
  for (let j = 0; j < p.smoothing; j++)
    sm = sm.map((a, i) =>
      a.map(
        (v, k) => (sm[(i + n - 1) % n][k] + 2 * v + sm[(i + 1) % n][k]) / 4,
      ),
    );
  const t = geometry(sm),
    r = envelope(t, { ...car, mu: p.mu });
  const curve = (sum(t.k.map((k, i) => Math.abs(k) * t.ds[i])) * 1000) / t.L;
  const f = force({ ...base, speed: r.rms });
  return {
    columns,
    rows: r.rows,
    map: t.xy,
    stats: {
      "Braking · %": r.brakePct,
      "Drive · %": r.drivePct,
      "Brake work · MJ": r.heat,
    },
    table: {
      labels: ["Demand", "Measure", "Unit"],
      data: [
        ["Turning", curve, "rad/km"],
        ["Mean aero load", f.load, "N"],
        ["Braking", r.brakePct, "% of distance"],
        ["Accelerating", r.drivePct, "% of distance"],
        ["Recovery ceiling", (r.heat * p.eff) / 100, "MJ from brake work"],
      ],
    },
    detail:
      snap.name +
      " · " +
      snap.year +
      " reference drawing · " +
      raw.length +
      " vertices. " +
      n +
      " stations over " +
      t.L.toFixed(0) +
      " m after smoothing. Braking and recovery are simulated, with no measured energy data. Pin the run to compare another circuit.",
    coverage: {
      key: p.track,
      name: snap.name,
      year: snap.year,
      sourceM: snap.meters,
      intervalM: snap.meters / n,
      stations: n,
      realTelemetry: false,
    },
  };
}
