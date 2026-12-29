import { range, front } from "./lap.mjs";
import { beam, ply } from "./vehicle-models.mjs";
const sum = (a) => a.reduce((x, y) => x + y, 0),
  mean = (a) => sum(a) / a.length,
  sorted = (a) => [...a].sort((a, b) => a - b);
function rng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}
export function release(p) {
  // Published best lap durations are the only observed quantities in this counterfactual.
  const pace = [86.983, 86.995, 87.027],
    window = p.remaining,
    count = p.cars;
  if (window <= p.out + p.jitter || window > 720 || p.out <= 0 || p.jitter < 0)
    throw RangeError("Allow enough time for even the slowest out-lap.");
  // Model a rival train approaching the timing line. No inferred GPS positions.
  const rivals = range(count, (i) => ({
    start: 24 + p.phase + i * p.interval,
    lap: pace[i % 3],
  })).filter((a) => a.start < window);
  const slots = range(Math.floor(window - p.out - p.jitter), (i) => i);
  const trials = range(41, (i) => (p.jitter * (i - 20)) / 20);
  const rows = slots.map((sec) => {
    const clear = trials.map((delta) => {
      const start = sec + p.out + delta;
      // Gaps at equal progress are affine. A sign change is a catch on the flying lap.
      return rivals.reduce((gap, r) => {
        const gap0 = start - r.start,
          gap1 = gap0 + pace[0] - r.lap;
        return Math.min(
          gap,
          gap0 * gap1 <= 0 ? 0 : Math.min(Math.abs(gap0), Math.abs(gap1)),
        );
      }, window);
    });
    return [
      sec,
      (100 * clear.filter((v) => v < p.guard).length) / clear.length,
      Math.min(...clear),
      sec + p.out,
      window - sec - p.out - p.jitter,
    ];
  });
  const rank = [...rows].sort(
      (a, b) => a[1] - b[1] || b[2] - a[2] || a[0] - b[0],
    ),
    top = rank[0];
  return {
    columns: [
      "Wait · s",
      "Conflict · %",
      "Worst gap · s",
      "Start · s",
      "Time spare · s",
    ],
    rows,
    stats: { "Wait · s": top[0], "Risk · %": top[1], "Spare · s": top[4] },
    rivals,
    pace,
    caption:
      "Simulated releases. The 41 out-lap variations are equally weighted. Inspect any release to see how close it gets to the other laps.",
    detail:
      "Low confidence. Suzuka 2025 Q3 best lap durations supply pace only. Car positions, actual releases and stoppages are unknown. A legal start in this exercise crosses the line before the clock expires. No pit-lane queue rules are modeled.",
    warning:
      top[1] > 0
        ? "No conflict-free window across all tested out-laps."
        : "No measured positions. The schedule is a simulation.",
    table: {
      labels: ["Wait · s", "Risk · %", "Gap · s", "Start · s", "Spare · s"],
      data: rank.slice(0, 6),
    },
  };
}
const codes = [
  ["S", "M"],
  ["M", "H"],
  ["S", "M", "M"],
  ["M", "H", "S"],
];
export function pitPlan(code, first, second) {
  const tires = codes[code],
    stops = tires?.length === 3 ? [first, second] : [first];
  if (
    !tires ||
    new Set(tires).size < 2 ||
    stops.some(
      (s, i) =>
        !Number.isInteger(s) || s <= 0 || s >= 57 || s <= (stops[i - 1] || 0),
    )
  )
    throw RangeError("Stop laps must increase and leave a final stint.");
  return { tires, stops };
}
export function race(p, archive) {
  if (!archive?.pace || archive.laps !== 57)
    throw Error("The Bahrain reference is unavailable.");
  const roll = rng(p.seed),
    draws = range(320, () => ({
      rain: roll() < p.rain / 100 ? 19 + Math.floor(roll() * 27) : 0,
      caution: roll() < p.caution / 100 ? 5 + Math.floor(roll() * 49) : 0,
      age: 0.72 + roll() * 0.56,
      lag: range(57, () => roll()),
      loss: range(57, () => roll() - 0.5),
    }));
  const plans = [
    pitPlan(p.plan, p.first, p.second),
    pitPlan(0, 21, 0),
    pitPlan(1, 26, 0),
    pitPlan(2, 14, 32),
    pitPlan(3, 19, 41),
  ];
  for (const shift of [-4, -2, 2, 4]) {
    if (p.first + shift > 0 && (p.plan < 2 || p.first + shift < p.second))
      plans.push(pitPlan(p.plan, p.first + shift, p.second));
  }
  const sim = (plan) =>
    draws.map((d) => {
      let previous = 0,
        k = 0,
        clock = 0;
      for (let lap = 1; lap <= 57; lap++) {
        const wet = d.rain > 0 && lap > d.rain,
          slow = d.caution > 0 && lap >= d.caution && lap < d.caution + 3;
        const tire = plan.tires[k],
          age = lap - previous - 1;
        const hot =
          (tire === "S" ? -0.54 : tire === "H" ? 0.38 : 0) +
          age * p.deg * d.age * (tire === "S" ? 1.65 : tire === "H" ? 0.63 : 1);
        clock += archive.pace + (slow ? 30 : wet ? 9 : hot);
        if (lap === d.rain || (!wet && lap === plan.stops[k])) {
          previous = lap;
          clock +=
            p.loss * (slow ? 0.58 : 1) +
            d.loss[lap - 1] +
            p.traffic * d.lag[lap - 1];
          if (lap !== d.rain) k++;
        }
      }
      return clock;
    });
  const base = sim(plans[1]),
    out = plans.map((plan) => {
      const delta = sim(plan).map((v, i) => v - base[i]),
        v = sorted(delta);
      const label = plan.tires.join("–") + " · " + plan.stops.join("/");
      return {
        label,
        delta,
        row: [
          label,
          mean(v),
          v[32],
          v[160],
          v[287],
          (100 * v.filter((n) => n < 0).length) / v.length,
        ],
      };
    });
  const selected = out[0],
    delta = sorted(selected.delta),
    swing = selected.row;
  const summary = [...new Map(out.map((v) => [v.label, v.row])).values()].sort(
    (a, b) => a[1] - b[1],
  );
  const mh = sorted(out[2].delta),
    smm = sorted(out[3].delta);
  const rows = delta.map((v, i) => [
    (100 * (i + 0.5)) / delta.length,
    v,
    mh[i],
    smm[i],
  ]);
  return {
    columns: ["Percentile", "Selected Δ · s", "M–H Δ · s", "S–M–M Δ · s"],
    rows,
    plans: plans.slice(0, 5),
    pace: archive.pace,
    stats: {
      "Median Δ · s": swing[3],
      "Faster · %": swing[5],
      "P90 Δ · s": swing[4],
    },
    caption:
      "Simulated differences vs soft to medium on lap 21. Negative means faster. Each curve sorts the same 320 scenarios by time difference.",
    detail:
      "Recorded reference · Piastri, Bahrain 2025, " +
      archive.laps +
      " laps. His stops followed laps " +
      archive.stops.join(" and ") +
      ". Median clean lap " +
      archive.pace.toFixed(3) +
      " s. The ranking below is simulated, including nearby first-stop laps. Rain replaces the remaining stops with one switch to intermediates.",
    table: {
      labels: [
        "Plan · stops",
        "Mean · s",
        "P10",
        "Median",
        "P90",
        "Faster · %",
      ],
      data: summary,
    },
  };
}
export function ductPoint(p, d) {
  // Smooth circular tube with prescribed inlet speed and isothermal wall.
  const D = d / 1000,
    rho = 1.18,
    cp = 1005,
    k = 0.026,
    mu = 1.85e-5,
    pr = (mu * cp) / k,
    area = (Math.PI * D ** 2) / 4;
  const re = (rho * p.v * D) / mu,
    mdot = rho * p.v * area,
    ratio = p.length / D;
  if (!(
    re > 10000 &&
    re <= 100000 &&
    pr > 0.6 &&
    pr < 160 &&
    ratio >= 10 - 1e-9 &&
    p.loss >= 0 &&
    D > 0 &&
    p.wall > 25
  ))
    throw RangeError(
      "Stay above Re 10,000 and ten diameters of duct length. Increase speed or length.",
    );
  const Nu = 0.023 * re ** 0.8 * pr ** 0.4,
    h = (Nu * k) / D,
    friction = 0.3164 / re ** 0.25;
  const dp = ((friction * ratio + p.loss) * rho * p.v ** 2) / 2,
    areaWall = Math.PI * D * p.length;
  const Q =
    mdot * cp * (p.wall - 25) * (1 - Math.exp((-h * areaWall) / (mdot * cp)));
  return {
    d,
    mdot,
    h,
    re,
    Nu,
    area,
    dp,
    Q,
    work: dp * area * p.v,
    out: 25 + Q / (mdot * cp),
  };
}
export function duct(p) {
  const r = ductPoint(p, p.d),
    cases = range(21, (i) => 20 + i * 2).map((d) => ductPoint(p, d));
  return {
    columns: [
      "Bore · mm",
      "Cooling · W",
      "Pressure · Pa",
      "Air power · W",
      "Outlet · °C",
      "Re",
    ],
    rows: cases.map((a) => [a.d, a.Q, a.dp, a.work, a.out, a.re]),
    stats: {
      "Cooling · W": r.Q,
      "Loss · Pa": r.dp,
      "Flow · g/s": 1000 * r.mdot,
    },
    selected: r,
    initial: (p.d - 20) / 2,
    caption:
      "The top values use your chosen bore. Sweep a diameter below to compare the same inlet speed in larger passages.",
    detail:
      "Ideal air power is pressure loss times volume flow. It measures the cost of pushing air through the passage. Vehicle drag would require an external flow model. Use the brake cooling tool to test h. Real battery cold plates and engine radiators have different geometry and limits.",
    table: {
      labels: [
        "Bore · mm",
        "Heat · W",
        "Air power · W",
        "h · W/m²K",
        "Outlet · °C",
        "Re",
      ],
      data: cases.map((a) => [a.d, a.Q, a.work, a.h, a.out, a.re]),
    },
  };
}
// Lamina constants from NASA Table 2. Both examples use the same assumed density.
const materials = [
  [137.9, 9.38, 6, 0.28],
  [135.8, 9.03, 4.48, 0.34],
];
export function panelPoint(p, depth, angle, material) {
  if (!(
    depth >= 4 &&
    depth <= 40 &&
    angle >= 0 &&
    angle <= 90 &&
    p.load > 0 &&
    p.span > 0 &&
    p.shear > 0 &&
    materials[material]
  ))
    throw RangeError("Invalid laminate.");
  const t = depth / 1000,
    b = 0.1,
    L = p.span / 1000;
  let EI = 0;
  for (const [i, a] of [0, angle, -angle, 90].entries()) {
    const z = t / 2 + i * 0.000125;
    EI +=
      (2 *
        b *
        ply(a, materials[material])[0][0] *
        ((z + 0.000125) ** 3 - z ** 3)) /
      3;
  }
  const bend = beam(p.load, L, EI),
    shear = (p.load * L) / (4 * b * t * p.shear * 1e6);
  const mass = 1000 * b * L * (0.001 * 1550 + t * 80),
    sag = (bend + shear) * 1000;
  return {
    depth,
    angle,
    material,
    EI,
    mass,
    sag,
    valid: sag <= p.maxSag && sag <= p.span / 20 && mass <= p.massLimit,
  };
}
export function panelStudy(p) {
  const candidates = [];
  for (let d = 4; d <= 40; d += 2)
    for (const a of [0, 15, 30, 45, 60, 75, 90])
      for (const m of [0, 1]) candidates.push(panelPoint(p, d, a, m));
  const feasible = candidates.filter((a) => a.valid);
  const curve = front(feasible, "mass", "sag").sort((a, b) => a.mass - b.mass);
  const joint = panelPoint(p, p.core, p.angle, p.material);
  const profiles = candidates.filter(
    (r) => r.angle === p.angle && r.material === p.material,
  );
  const label = (a) => [
    a.material ? "8553" : "3501",
    a.depth,
    a.angle,
    a.mass,
    a.sag,
    a.EI,
    a.valid ? "Yes" : "No",
  ];
  return {
    columns: ["Core · mm", "Sag · mm", "Mass · g", "Rigidity · N·m²"],
    rows: profiles.map((a) => [a.depth, a.sag, a.mass, a.EI]),
    stats: {
      "Mass · g": joint.mass,
      "Sag · mm": joint.sag,
      Feasible: feasible.length,
    },
    initial: (p.core - 4) / 2,
    scatter: candidates.map((a) => [a.mass, a.sag, Number(curve.includes(a))]),
    axes: ["Mass · g", "Sag · mm"],
    caption:
      "Explore core depth at your chosen angle. The top values describe your own design and the count passing both constraints.",
    detail:
      "Selected design first, then the feasible frontier in gold. The grid tests 266 designs. The two resin systems use the same assumed density. A deflection check cannot establish strength or crash safety.",
    warning: !feasible.length
      ? "No design meets your limits. Relax a constraint or reduce the load."
      : !joint.valid
        ? "Selected design exceeds a limit. Compare feasible options below."
        : "",
    table: {
      labels: [
        "AS4",
        "Core · mm",
        "Angle · °",
        "Mass · g",
        "Sag · mm",
        "EI · N·m²",
        "Pass",
      ],
      data: [joint, ...curve].map(label),
    },
  };
}
export function detection(rows, column, threshold) {
  const c = { tp: 0, tn: 0, fp: 0, fn: 0 },
    delays = [];
  let start = null,
    had = false;
  for (const r of rows) {
    const hit = r[column] >= threshold;
    if (r[1]) {
      c[hit ? "tp" : "fn"]++;
      if (start === null) start = r[0];
      if (hit && !had) {
        delays.push(r[0] - start);
        had = true;
      }
    } else {
      c[hit ? "fp" : "tn"]++;
      start = null;
      had = false;
    }
  }
  const ratio = (x, y) => (y ? x / y : null);
  return {
    ...c,
    precision: ratio(c.tp, c.tp + c.fp),
    recall: ratio(c.tp, c.tp + c.fn),
    f1: ratio(2 * c.tp, 2 * c.tp + c.fp + c.fn),
    latency: delays.length ? mean(delays) : null,
    detected: delays.length,
  };
}
export function faultStudy(p, data) {
  const raw = data.scenarios[p.mode],
    rules = detection(raw, 2, p.cut),
    forest = detection(raw, 3, p.cut),
    d = p.which ? forest : rules;
  const rows = raw.map(([s, l, r, f]) => [s, r, f, l ? 100 : 0, p.cut]);
  const text = (a) => (a === null ? "—" : a);
  const compare = (name, x) => [
    name,
    x.tp,
    x.fp,
    x.tn,
    x.fn,
    text(x.precision),
    text(x.recall),
    text(x.f1),
    text(x.latency),
    x.detected,
  ];
  return {
    columns: [
      "Time · s",
      "Rules · %",
      "Forest percentile",
      "Injected mask",
      "Threshold",
    ],
    rows,
    stats: { Hits: d.tp, "False alerts": d.fp, Missed: d.fn },
    rules,
    forest,
    evidence: raw.map((r) => r[4]),
    classes: raw.map((r) => r[1]),
    gaps: raw.map((r) => r[5]),
    names: data.names,
    caption:
      "Archived Suzuka 2025 · Norris, lap 24. Playback follows the recorded clock. Orange marks injected events. The forest score is a percentile of earlier samples. A rule score is a fixed alarm scale. Neither is a probability.",
    detail:
      "Train " +
      data.fit +
      " unmodified windows. Calibrate on the next " +
      data.calibration +
      ". Evaluate " +
      rows.length +
      " held-out samples. Alerts are scored against injections only. Delay averages detected events. A dash means undefined. Archive gaps are shown separately. The strongest rule is context, not an explanation of the forest.",
    table: {
      labels: [
        "Detector",
        "TP",
        "FP",
        "TN",
        "FN",
        "Precision",
        "Recall",
        "F1",
        "Delay · s",
        "Events found",
      ],
      data: [compare("Rules", rules), compare("Isolation Forest", forest)],
    },
  };
}
