// Only allow catalog entries to select a module. Never interpret URL values as HTML or paths.
const revision = new URL(import.meta.url).search;
const [M, draw, { trace, fingerprint }] = await Promise.all(
  ["models", "plots", "adapter"].map(
    (x) => import("./" + x + ".mjs" + revision),
  ),
);
const $ = (id) => document.getElementById(id);
const set = (id, text) => {
  $(id).textContent = text;
};
const el = (type, parent, text) => {
  const n = document.createElement(type);
  if (text != null) n.textContent = text;
  parent.append(n);
  return n;
};
const link = (parent, text, url) => {
  const a = el("a", parent, text);
  const dest = new URL(url, location.href);
  const local = dest.origin === location.origin && dest.protocol === location.protocol;
  const reference = ["https://openf1.org","https://docs.scipy.org","https://github.com"].includes(dest.origin);
  if ((local || reference) && !dest.username && !dest.password) a.href = dest.href;
  return a;
};
const fmt = (v, d = 2) => (Number.isFinite(v) ? v.toFixed(d) : "—");
const sign = (v, d = 3) =>
  Number.isFinite(v) ? (v >= 0 ? "+" : "") + fmt(v, d) : "—";
const sum = (a) => a.reduce((x, y) => x + y, 0);
const catalog = {
  "TEL-01": [
    "Lap delta",
    "Where did the lap time change?",
    "Derived",
    "Switch the reference car. A gain becomes a loss. Choose more splits to narrow down where the difference arose.",
    "Within each timing sector, integrate speed with the trapezoid rule, then divide by that car’s estimated sector distance. Compare the clocks at equal fractions. Positive means the comparison car took longer.",
    "Δ(u) = tᵦ(u) − tₐ(u)  ·  split = Δ(end) − Δ(start)",
    "Between samples we interpolate elapsed time. At each edge we hold the nearest speed for integration only. A gap reserves estimated distance but blanks crossing splits. Timing lines stay anchored. The best combination takes the quicker of the two recorded times for each sector.",
  ],
  "TEL-02": [
    "Braking zones",
    "Who slowed down earlier?",
    "Derived",
    "Compare the speed entering each braking zone. Increase the minimum hold to filter out brief switch pulses.",
    "Track off-to-on transitions. Keep sustained braking with a speed drop and a release confirmed after 0.18 s. Pair the nearest unused reference onset within 5% of the same sector’s length. Positive offset means later along the sector.",
    "distance ≈ Σ ½(v₁ + v₂) Δt  ·  mean g = Δv / (9.80665 Δt)",
    "Entry and exit refer to switch samples, not a measured apex. Sparse means fewer than two braking samples or a spacing above 0.5 s. Sampling limits onset accuracy. No brake pressure, lateral acceleration or precise GPS is inferred.",
  ],
  "TEL-03": [
    "Lift and coast",
    "Where did the throttle close before braking?",
    "Estimated",
    "Raise the minimum duration. Watch which amber areas remain. Check a candidate against the same distance in the reference lap.",
    "Look for a throttle drop below the cutoff with the brake off, followed by sustained braking. The time comparison uses the same sector-distance window on the reference lap.",
    "coast = t(brake on) − t(first low throttle)  ·  Δt = coast − reference time",
    "A short release could be a gear change or corner adjustment. A threshold match cannot establish driver intent, fuel saved or the causal cost of lifting. Missing values interrupt detection.",
  ],
  "TEL-04": [
    "Tire trend",
    "Did this set get slower with age?",
    "Estimated",
    "Choose Piastri’s second set, then his third. Compare the slopes and the number of laps left after exclusions. A positive slope means slower laps.",
    "For every pair of usable laps on one set, divide the change in lap time by the change in tire age. The median of those slopes is the Theil–Sen trend. Refit without each lap in turn to test sensitivity.",
    "β = median[(tⱼ − tᵢ) / (ageⱼ − ageᵢ)]  ·  intercept = median(t − β age)",
    "The range shows leave-one-out sensitivity, not a confidence interval. These are pace changes. Fuel, traffic, track conditions and driver decisions can mask tire wear. Comparing different stints cannot prove a compound advantage.",
  ],
  "TEL-05": [
    "Fuel effect",
    "Could fuel use hide a loss of grip?",
    "Estimated + simulated",
    "Set burn to zero, then vary the assumed fuel mass consumed each lap. Check how much the trend moves while the observed lap times stay fixed.",
    "Fit one observed pace trend. Add back a hypothetical time saving from carrying less fuel. Subtract assumed track evolution, where a negative value means the track gets faster. Sweep burn by ±25%.",
    "adjusted slope = observed slope + kg/lap × s/kg − track trend",
    "Fuel burn and tire age move together on this stint. They cannot be separately identified. Position alone cannot control for traffic. The range combines leave-one-out fits and scenario extremes, not statistical confidence or measured fuel levels.",
  ],
  "DYN-02": [
    "Braking physics",
    "How much road do you need to slow down?",
    "Simulated",
    "Compare a high-speed stop with a slower approach. Then remove drag and check the distance against the constant-deceleration equation.",
    "The smaller of requested deceleration and grip times gravity sets the tire limit. Add aerodynamic drag using an assumed air density of 1.2 kg/m³. Integrate over 200 equal speed steps at midpoint speed. The dashed baseline uses identical inputs with zero drag.",
    "a(v) = min(a, μg) + ρ CdA v²/(2m)  ·  d₀ = (v₀² − v₁²)/(2 min(a, μg))  ·  ΔE = m(v₀² − v₁²)/2",
    "Hypothetical level road with constant grip, no downforce, brake fade or reaction delay. Kinetic energy removed includes drag work. These are teaching inputs, independent of any team.",
  ],
};
const query = new URL(location.href).searchParams;
const id = Object.hasOwn(catalog, query.get("lab"))
  ? query.get("lab")
  : "TEL-01";
const [name, question, mode, guide, method, limitsMath, limits] = catalog[id];
const race = ["TEL-01", "TEL-02", "TEL-03"].includes(id),
  physics = id === "DYN-02",
  fuel = id === "TEL-05";
set("lapTitle", name);
document.title = name + " · Engineering Labs · F1 Race Intelligence";
for (const [key, value] of Object.entries({
  identity: id + "  /  " + mode,
  question,
  guide,
  method,
  equation: limitsMath,
  limits,
}))
  set(key, value);
const controls = {},
  settings = () =>
    Object.fromEntries(
      Object.entries(controls).map(([key, n]) => [
        key,
        n.type === "number" ? n.valueAsNumber : n.value,
      ]),
    );
function input(key, title, choices, initial, change) {
  const label = el("label", $("parameters"), title);
  const field = (controls[key] = el(
    Array.isArray(choices) ? "select" : "input",
    label,
  ));
  const hints = {
    penalty: "Assumed lap-time cost of carrying one extra kilogram",
    evolution:
      "Assumed change from track conditions alone. Negative is faster.",
    area: "Drag coefficient times frontal area",
    grip: "Assumed tire force divided by normal load",
    hold: "Shortest brake application to include",
    bins: "Equal parts of each sector by integrated distance",
    cutoff: "Largest throttle opening counted as a release",
  };
  if (hints[key]) field.title = hints[key];
  field.name = key;
  if (Array.isArray(choices))
    for (const [v, text] of choices) field.add(new Option(text, v));
  else
    Object.assign(field, {
      type: "number",
      step: "any",
      required: true,
      ...choices,
    });
  field.value = String(initial);
  field.addEventListener("change", change || update);
  if (field.type === "number") field.addEventListener("input", update);
  return field;
}
function choices(numbers, unit = "") {
  return numbers.map((n) => [n, n + unit]);
}
function refresh(key, options) {
  const f = controls[key];
  f.replaceChildren();
  for (const [v, label] of options) f.add(new Option(label, v));
}
function metrics(rows) {
  $("readings").replaceChildren();
  for (const [k, v] of rows) {
    const cell = el("div", $("readings"));
    el("span", cell, k);
    el("b", cell, v);
  }
}
function table(head, body, title) {
  if (title) el("p", $("tables"), title);
  const box = el("div", $("tables"));
  box.className = "scroll";
  box.tabIndex = 0;
  box.setAttribute("role", "region");
  box.setAttribute("aria-label", title || $("tableTitle").textContent);
  const t = el("table", box),
    tr = el("tr", el("thead", t));
  for (const h of head) el("th", tr, h).scope = "col";
  const tbody = el("tbody", t);
  for (const row of body) {
    const line = el("tr", tbody);
    for (const val of row) el("td", line, val ?? "—");
  }
  return tbody;
}
function related(items) {
  $("next").replaceChildren();
  for (const [title, path] of items) link($("next"), title + " →", path);
}
let sessions, drivers, tires, current, refreshCursor, manifest, view;
const us = () => $("units").value === "us";
const speed = (v) => RaceUnits.speed(v * 3.6),
  speedUnit = () => RaceUnits.speedLabel();
const dist = (m) => fmt(m * (us() ? 3.28084 : 1), 0) + (us() ? " ft" : " m");
const placeholders = {
  source_id: "ideal-braking",
  source_url: null,
  retrieved_at_utc: null,
  source_version_or_commit: M.VERSION,
  input_sha256: null,
  license_or_terms_url: null,
  redistribution_status: "Original scenario",
  session_identity: null,
  units: "SI",
  time_basis: "Seconds since brake application",
  sampling_resolution: "200 velocity increments",
  coverage: "One speed interval",
  transformations: "Midpoint integration",
  missingness: "No observations required",
  limitations: limits,
  evidence_mode: "simulated",
};
async function request(path, kind) {
  const response = await fetch(path, { signal: AbortSignal.timeout(12000) });
  if (!response.ok) throw Error("Missing saved session");
  return response[kind]();
}
// Validate linked values against the currently loaded archive. Hidden or unknown
// options must never select another session, driver or stint.
let restoring = true;
function restoreOption(field, key) {
  const value = query.get(key);
  if (restoring && [...field.options].some(option => option.value === value)) field.value = value;
}
function connectModes(x) {
  if (physics) return;
  for (const link of document.querySelectorAll("#labModes a")) {
    const target = link.dataset.mode;
    if (!/^TEL-0[1-5]$/.test(target)) continue;
    const q = new URLSearchParams({lab:target, units:$("units").value});
    for (const key of race ? ["venue", "reference", "comparison"] : ["driver", "stint"])
      q.set(key, controls[key].value);
    if (Number.isFinite(x)) q.set("at", x);
    link.href = "?" + q;
  }
}
async function chooseRace() {
  $("results").hidden = true;
  set("notice", "Reading the saved lap…");
  buttons(false);
  const group = controls.venue.value,
    session = sessions[group];
  const snapshot = await request(
    "../assets/" + session.file + revision,
    "text",
  );
  if (
    (await fingerprint(snapshot)) !==
    session.manifest.input_sha256[session.file]
  )
    throw Error("Snapshot revision changed");
  const raw = JSON.parse(snapshot);
  if (group !== controls.venue.value) return;
  current = session;
  manifest = session.manifest;
  drivers = Object.fromEntries(
    session.cars.map((c) => [
      c.code,
      trace(raw, c, RaceInstruments, session.year, M.prepare),
    ]),
  );
  for (const key of ["reference", "comparison"])
    refresh(
      key,
      session.cars.map((c) => [c.code, c.code + "  #" + c.number]),
    );
  controls.comparison.selectedIndex = 1;
  restoreOption(controls.reference, "reference");
  restoreOption(controls.comparison, "comparison");
  update();
}
async function setup() {
  if (race) {
    await new Promise((resolve, reject) => {
      const s = el("script", document.head);
      s.onload = resolve;
      s.onerror = reject;
      s.src = "../assets/layouts.js" + revision;
    });
    input(
      "venue",
      "Race · lap 24",
      [
        ["suzuka", "2025 · Suzuka"],
        ["yas", "2026 · Yas Marina"],
      ],
      "suzuka",
      () => chooseRace().catch(unavailable),
    );
    input("reference", "Reference", [], "");
    input("comparison", "Compare", [], "");
    if (id === "TEL-01")
      input("bins", "Splits per sector", choices([4, 8, 12, 16]), 8);
    if (id === "TEL-02")
      input(
        "hold",
        "Min. brake hold",
        choices([0.1, 0.2, 0.4, 0.6], " s"),
        0.2,
      );
    if (id === "TEL-03") {
      input("cutoff", "Throttle at most", choices([0, 5, 10, 15, 20], " %"), 5);
      input(
        "minimum",
        "Min. coast",
        choices([0.15, 0.3, 0.5, 0.8, 1], " s"),
        0.3,
      );
    }
    restoreOption(controls.venue, "venue");
    await chooseRace();
    return;
  }
  if (physics) {
    manifest = placeholders;
    input(
      "plot",
      "Graph",
      [
        ["velocity", "Speed / distance"],
        ["energy", "Energy / time"],
      ],
      "velocity",
    );
    input(
      "preset",
      "Scenario",
      [
        ["fast", "Fast straight"],
        ["slow", "Short approach"],
        ["ideal", "No drag"],
        ["manual", "Custom"],
      ],
      "fast",
      () => {
        const p = controls.preset.value;
        if (p !== "manual") {
          for (const [key, v] of Object.entries({
            entry: p === "slow" ? 180 : 300,
            exit: p === "slow" ? 85 : 100,
            dec: 28,
            mass: 800,
            grip: 3,
            area: p === "ideal" ? 0 : 1.15,
          }))
            controls[key].value = v;
        }
        update();
      },
    );
    for (const [k, title, min, max, initial] of [
      ["entry", "Entry (km/h)", 4, 450, 300],
      ["exit", "Exit (km/h)", 0, 449, 100],
      ["dec", "Demand (m/s²)", 0.1, 80, 28],
      ["mass", "Mass (kg)", 100, 3000, 800],
      ["grip", "Grip μ", 0.05, 8, 3],
      ["area", "Drag CdA (m²)", 0, 5, 1.15],
    ])
      input(k, title, { min, max }, initial).addEventListener("input", () => {
        controls.preset.value = "manual";
      });
    update();
    return;
  }
  manifest = sessions.bahrain;
  const html = await request("../learn/tyres/" + revision, "text");
  // Read the static, already verified payload. No DOM injection or HTML execution.
  const board = html.match(/class="stint-board" data-runs="([^"]+)"/)?.[1];
  if (!board || board.length > 200000) throw Error("Missing tire data.");
  if ((await fingerprint(board)) !== manifest.input_sha256["stint-board"])
    throw Error("Tire data revision changed");
  tires = JSON.parse(board.replaceAll("&quot;", '"'));
  input(
    "driver",
    "Bahrain 2025",
    Object.keys(tires).map((x) => [x, x]),
    "PIA",
    chooseStint,
  );
  input("stint", "Tire set", [], "");
  if (fuel) {
    input("burn", "Burn (kg/lap)", { min: 0, max: 4 }, 1.5);
    input("penalty", "Penalty (s/kg)", { min: 0, max: 0.12 }, 0.03);
    input("evolution", "Track trend (s/lap)", { min: -0.1, max: 0.1 }, 0);
  }
  restoreOption(controls.driver, "driver");
  chooseStint();
}
function chooseStint() {
  const sets = M.stints(tires[controls.driver.value].laps);
  refresh(
    "stint",
    sets.map((r, i) => [
      i,
      "L" + r[0].lap + "–" + r.at(-1).lap + " · " + r[0].compound,
    ]),
  );
  controls.stint.selectedIndex = sets.length > 1 ? 1 : 0;
  restoreOption(controls.stint, "stint");
  update();
}
function sessionStudy(s) {
  const a = drivers[s.reference],
    b = drivers[s.comparison],
    pair = s.comparison + " vs " + s.reference;
  const layout = window.lapLayouts[Ghost.keys.indexOf(current.key)];
  const replay =
    "../replay.html?session=" +
    current.session +
    "&lap=24&units=" + encodeURIComponent($("units").value) + "&drivers=" +
    [...new Set([s.reference, s.comparison])].join(",");
  related([
    ["Replay lap 24", replay],
    [
      "Circuit 3D",
      "../studio.html?view=map&session=" + current.session + "&lap=24&drivers=" + s.reference + "," + s.comparison + "&camera=stationary&venue=" +
        Ghost.keys.indexOf(current.key),
    ],
    ["World Tour", "../explore.html#atlas"],
    ["Telemetry guide", "../learn/telemetry/"],
    ["Driver DNA", "../studio.html?view=dna&session=" + current.session + "&lap=24&drivers=" + s.reference + "," + s.comparison],
  ]);
  set(
    "identity",
    id +
      "  /  " +
      mode +
      " from recorded samples · " +
      current.venue +
      " " +
      current.year,
  );
  set("figureTitle", current.venue + " · Lap 24");
  const gaps = a.gaps.length + b.gaps.length;
  const note =
    " Dashes mark unavailable data. " +
    gaps +
    " gaps over 1 s across the two traces. Position uses the " +
    layout.year +
    " reference layout.";
  const common = { axis: "Sector distance", layout };
  if (id === "TEL-01") {
    const n = +s.bins,
      d = M.delta(a, b, n);
    metrics([
      [pair + " · finish", sign(d.finish) + " s"],
      ["Best combined sectors", fmt(d.best, 3) + " s"],
      [
        "Usable splits",
        d.rows.filter((r) => r.split != null).length + " / " + d.rows.length,
      ],
    ]);
    const rows = [
      { x: 0, y: [0], label: "Start · 0.000 s" },
      ...d.rows.map((r, i) => ({
        x: r.end,
        y: [r.total],
        break: r.split == null,
        label:
          "S" +
          r.sector +
          " · " +
          ((i % n) + 1) +
          "/" +
          n +
          "   Split " +
          sign(r.split) +
          " s   Total " +
          sign(r.total) +
          " s",
      })),
    ];
    const marks = d.rows
      .filter((r) => r.split != null)
      .map((r) => ({
        ...r,
        color: r.split > 0 ? "#ffbc55" : r.split < 0 ? "#66dcf4" : "#cdd6e0",
      }));
    set("figureNote", "Cyan gain · Amber loss · Gray gap or tie." + note);
    set("tableTitle", "Recorded sectors · seconds");
    table(
      ["Sector", s.reference, s.comparison, "Δ s"],
      a.splits.map((x, i) => [
        "S" + (i + 1),
        fmt(x, 3),
        fmt(b.splits[i], 3),
        sign(d.sectors[i]),
      ]),
    );
    const body = table(
      ["Split", "Within split (s)", "Cumulative (s)"],
      d.rows.map((r, i) => [
        "S" + r.sector + " · " + ((i % n) + 1),
        sign(r.split),
        sign(r.total),
      ]),
      "Mini-sectors · calculated",
    );
    const k = d.sectors
      .map(Math.abs)
      .indexOf(Math.max(...d.sectors.map(Math.abs)));
    set(
      "finding",
      d.sectors.every((x) => x === 0)
        ? "These sector times match. Try a different comparison."
        : "The largest difference came in sector " +
            (k + 1) +
            ". " +
            s.comparison +
            " was " +
            fmt(Math.abs(d.sectors[k]), 3) +
            " s " +
            (d.sectors[k] > 0 ? "slower" : "faster") +
            " than " +
            s.reference +
            " there. The finish delta uses both recorded lap times.",
    );
    return {
      ...common,
      rows,
      marks,
      body,
      offset: 1,
      title: "Cumulative time difference · s",
      digits: 3,
      names: [s.comparison + " minus " + s.reference],
      csv: [
        ["sector", "end_fraction", "split_s", "total_s"],
        ...d.rows.map((r) => [
          r.sector,
          r.end - r.sector + 1,
          r.split,
          r.total,
        ]),
      ],
      extra: { sector_delta_s: d.sectors, best_s: d.best },
    };
  }
  const coast = id === "TEL-03";
  const hits = coast
    ? M.coasts(b, a, +s.cutoff, +s.minimum)
    : M.brakes(b, +s.hold);
  const other = coast ? [] : M.brakes(a, +s.hold);
  const rows = b.points.map((p, i) => ({
    x: p.u,
    y: [speed(p.v)],
    break: i && p.t - b.points[i - 1].t > 1,
    label:
      fmt(p.t, 2) +
      " s  ·  " +
      fmt(speed(p.v), 0) +
      " " +
      speedUnit() +
      "  ·  Gear " +
      (p.gear ?? "—") +
      "  ·  Throttle " +
      (p.throttle ?? "—") +
      "%  ·  Brake " +
      (p.brake == null ? "—" : p.brake ? "on" : "off"),
  }));
  set(
    "figureNote",
    (coast
      ? "Amber marks possible coasting."
      : "Amber marks detected brake applications.") + note,
  );
  const v = {
    ...common,
    rows,
    title: s.comparison + " · recorded speed (" + speedUnit() + ")",
    names: ["Speed"],
    digits: 0,
    marks: hits,
    regions: hits,
  };
  if (coast) {
    const sweep = [0, 5, 10, 15, 20].map((x) => [
      x,
      M.coasts(b, a, x, +s.minimum).length,
    ]);
    metrics([
      ["Candidates", hits.length],
      ["Time coasting", fmt(sum(hits.map((r) => r.duration))) + " s"],
      ["Integrated distance", dist(sum(hits.map((r) => r.distance)))],
    ]);
    set("tableTitle", "Candidate windows · " + pair);
    table(
      ["At (s)", "Duration", "Distance", "Δ vs ref.", "Support"],
      hits.map((r) => [
        fmt(r.t),
        fmt(r.duration) + " s",
        dist(r.distance),
        sign(r.change, 2) + " s",
        r.quality,
      ]),
    );
    table(
      ["Throttle cutoff (%)", "Matches"],
      sweep,
      "Threshold sensitivity · same minimum duration",
    );
    set(
      "finding",
      hits.length
        ? "A negative time difference means " +
            s.comparison +
            " covered that stretch faster. Compare the speeds on entry before attributing the difference to coasting."
        : "No supported release met both thresholds. Try a shorter duration or a different driver.",
    );
    return {
      ...v,
      csv: [
        ["start_s", "coast_s", "distance_m", "difference_s"],
        ...hits.map((r) => [r.t, r.duration, r.distance, r.change]),
      ],
      extra: { cutoff_counts: sweep },
    };
  }
  const pairs = hits.map((r) => {
    const eligible = other.filter(
      (o) =>
        Math.floor(o.start) === Math.floor(r.start) &&
        Math.abs(o.start - r.start) <= 0.05,
    );
    const ref = eligible.sort(
      (a, b) => Math.abs(a.start - r.start) - Math.abs(b.start - r.start),
    )[0];
    if (ref) other.splice(other.indexOf(ref), 1);
    return { ...r, ref, offset: ref ? (r.start - ref.start) * 100 : null };
  });
  metrics([
    ["Braking zones", hits.length],
    ["Matched onsets", pairs.filter((p) => p.ref).length],
    ["Braking distance", dist(sum(hits.map((r) => r.distance)))],
  ]);
  set("tableTitle", "Brake applications · " + pair);
  const speeds = (r) =>
    r
      ? [r.entry, r.minimum, r.exit].map((v) => fmt(speed(v), 0)).join(" / ")
      : "—";
  table(
    ["At (s)", "Gear", "Entry / min / exit", "Distance", "Mean g", "Support"],
    hits.map((r) => [
      fmt(r.t),
      r.gear,
      speeds(r),
      dist(r.distance),
      fmt(r.g, 1),
      r.quality,
    ]),
    s.comparison + " · " + speedUnit(),
  );
  table(
    ["Zone", "Onset Δ (% sector)", "Ref. speeds", "Ref. distance", "Ref. g"],
    pairs.map((r, i) => [
      i + 1,
      sign(r.offset, 1),
      speeds(r.ref),
      r.ref ? dist(r.ref.distance) : "—",
      fmt(r.ref?.g, 1),
    ]),
    s.reference + " · same units",
  );
  set(
    "finding",
    "Read the onset difference as a percentage of that sector’s distance. The switch can change between samples. Check the entry speed before comparing stopping distances.",
  );
  return {
    ...v,
    csv: [
      ["sector", "onset_delta_pct", "distance_m", "mean_g", "minimum_m_s"],
      ...pairs.map((r) => [
        1 + Math.floor(r.start),
        r.offset,
        r.distance,
        r.g,
        r.minimum,
      ]),
    ],
  };
}
function tireStudy(s) {
  const stint = M.stints(tires[s.driver].laps)[s.stint];
  const result = fuel
      ? M.sensitivity(stint, s.burn, s.penalty, s.evolution)
      : M.fit(stint),
    fit = fuel ? result.base : result;
  const offset = fit.residuals[0].age;
  const rows = stint.map((p) => {
    const r = fit.residuals.find((a) => a.lap === p.lap);
    const y = fuel
      ? [
          r?.fitted ?? null,
          r ? r.fitted + (result.slope - fit.slope) * (r.age - offset) : null,
        ]
      : [r?.time ?? null, r?.fitted ?? null];
    return {
      x: p.lap,
      y,
      label:
        "L" +
        p.lap +
        " · age " +
        p.age +
        "  ·  " +
        (r
          ? fmt(y[0], 3) + " / " + fmt(y[1], 3) + " s"
          : "Excluded · " + p.reason),
    };
  });
  set("identity", id + "  /  " + mode + " · Bahrain 2025 · " + s.driver);
  metrics([
    [fuel ? "Adjusted trend" : "Pace trend", sign(result.slope) + " s/lap"],
    ["Usable laps", fit.count + " / " + stint.length],
    ["Sensitivity · s/lap", sign(result.low) + " to " + sign(result.high)],
  ]);
  set("tableTitle", s.driver + " · " + stint[0].compound + " set");
  const body = table(
    [
      "Lap",
      "Age",
      "Track",
      "Pos.",
      "Time (s)",
      "Fit (s)",
      "Residual (s)",
      "Excluded",
    ],
    stint.map((p) => {
      const r = fit.residuals.find((r) => r.lap === p.lap);
      return [
        p.lap,
        p.age,
        RaceUnits.temperature(p.temp),
        p.pos,
        fmt(p.time, 3),
        fmt(r?.fitted, 3),
        sign(r?.residual),
        p.reason || "—",
      ];
    }),
  );
  el(
    "p",
    $("tables"),
    "I = pit entry · O = pit exit · S = safety car · X = timing flagged. The fit excludes every marked lap.",
  );
  const sweep = fuel
    ? result.scenarios.map((x) => [fmt(x.burn, 3) + " kg/lap", x.slope])
    : [
        ["Low", fit.low],
        ["Full fit", fit.slope],
        ["High", fit.high],
      ];
  set(
    "figureTitle",
    fuel ? "Fuel burn sweep · s/lap" : "Refit sensitivity · s/lap",
  );
  set(
    "figureNote",
    fuel
      ? "Each bar uses the same recorded laps. The middle one uses your selected burn."
      : "Low and high show the most extreme trends when one eligible lap is left out.",
  );
  set(
    "finding",
    fuel
      ? "Fuel effect is not identifiable from this stint. The assumed correction moves the slope by " +
          sign(result.slope - fit.slope) +
          " s/lap. Both lines start at the first usable fitted time."
      : result.low <= 0 && result.high >= 0
        ? "The sensitivity range includes zero. Removing a single lap can change the direction of the trend."
        : "The fitted pace gets " +
          (fit.slope > 0 ? "slower" : "faster") +
          " as this set ages. Keep track temperature, traffic and fuel in mind before interpreting the trend.",
  );
  related([
    ["Tire lab", "../learn/tyres/#stint-lab"],
    [
      "Replay this stint",
      "../replay.html?mode=ghost&session=10014&drivers=" +
        s.driver +
        "&lap=" +
        stint[0].lap,
    ],
    ["Race archive", "../app/#historical-library"],
    ["Championship", "../studio.html?view=title"],
    [
      fuel ? "Tire trend" : "Fuel effect",
      "?lab=" + (fuel ? "TEL-04" : "TEL-05"),
    ],
  ]);
  return {
    title: fuel ? "Modeled pace · seconds" : "Lap time · seconds",
    axis: "Race lap",
    body,
    rows,
    comparison: sweep.map(([k, v]) => [k, v, sign(v)]),
    names: fuel
      ? ["Observed fit", "Adjusted scenario"]
      : ["Recorded", "Robust fit"],
    csv: [
      ["lap", "fitted_s", "residual_s", "scenario_s"],
      ...fit.residuals.map((p) => [
        p.lap,
        p.fitted,
        p.residual,
        fuel ? p.fitted + (result.slope - fit.slope) * (p.age - offset) : null,
      ]),
    ],
    extra: {
      trend_s_per_lap: result.slope,
      range: [result.low, result.high],
      scenarios: result.scenarios,
    },
  };
}
function stopping(s) {
  const input = {
    v0: s.entry / 3.6,
    v1: s.exit / 3.6,
    a: s.dec,
    mass: s.mass,
    mu: s.grip,
    area: s.area,
  };
  if (input.v0 <= input.v1)
    throw Error("Choose an entry speed above the exit speed.");
  const run = M.braking(input),
    base = M.braking({ ...input, area: 0 });
  const energy = s.plot === "energy";
  const velocities = run.series.map((r, i) => ({
    x: r.d * (us() ? 3.28084 : 1),
    y: [
      speed(r.v),
      speed(Math.sqrt(Math.max(0, input.v0 ** 2 - 2 * run.limit * r.d))),
    ],
    label:
      fmt(r.t) +
      " s  ·  " +
      dist(r.d) +
      "  ·  " +
      fmt(speed(r.v), 0) +
      " " +
      speedUnit() +
      "  ·  " +
      fmt(r.energy / 1e6) +
      " MJ",
  }));
  const rows = energy
    ? run.series.map((r, i) => ({
        x: r.t,
        y: [
          r.energy / 1e6,
          (0.5 *
            input.mass *
            (input.v0 ** 2 - (input.v0 - run.limit * r.t) ** 2)) /
            1e6,
        ],
        label: velocities[i].label,
      }))
    : velocities;
  metrics([
    ["Braking distance", dist(run.d)],
    ["Elapsed time", fmt(run.t) + " s"],
    ["Energy removed", fmt(run.energy / 1e6) + " MJ"],
  ]);
  set("figureTitle", "Distance to target speed");
  set(
    "figureNote",
    "The dashed baseline ends at the edge of the plot. With no drag, the total distance is " +
      dist(base.d) +
      " in total.",
  );
  set(
    "finding",
    "Tire deceleration is " +
      fmt(run.limit, 1) +
      " m/s², limited by " +
      (run.limit < s.dec ? "grip" : "your braking demand") +
      ". Drag reduces distance by " +
      dist(Math.max(0, base.d - run.d)) +
      " in this scenario.",
  );
  set("tableTitle", "Energy and speed along the road");
  table(
    ["Time (s)", "Distance", "Speed (" + speedUnit() + ")", "Removed (MJ)"],
    run.series
      .filter((_, i) => i % 10 === 0)
      .map((p) => [
        fmt(p.t),
        dist(p.d),
        fmt(speed(p.v), 1),
        fmt(p.energy / 1e6, 3),
      ]),
  );
  related([
    ["Compare recorded braking", "?lab=TEL-02"],
    ["Brake assembly", "../car/#components"],
    ["Wind tunnel", "../car/?car=2025&view=tunnel#assembly"],
    ["Sensors", "../car/cockpit/#instruments"],
  ]);
  const comparison = [
    ["No drag", base.d],
    ["Experiment", run.d],
    ["Difference", Math.max(0, base.d - run.d)],
  ].map(([k, v]) => [k, v, dist(v)]);
  return {
    rows,
    title: energy ? "Kinetic energy removed · MJ" : "Speed · " + speedUnit(),
    names: ["Experiment", "Without drag"],
    axis: energy ? "Time · seconds" : us() ? "Distance · ft" : "Distance · m",
    digits: energy ? 2 : 0,
    comparison,
    csv: [
      ["time_s", "distance_m", "speed_m_s", "removed_J", "baseline_m_s"],
      ...run.series.map((r, i) => [
        r.t,
        r.d,
        r.v,
        r.energy,
        velocities[i].y[1] / speed(1),
      ]),
    ],
    extra: {
      constant_distance_m: run.ideal,
      elapsed_s: run.t,
      energy_J: run.energy,
    },
  };
}
function paint(v, index) {
  const seek = $("seek");
  seek.max = v.rows.length - 1;
  const pick = (i) => {
    seek.value = i;
    refreshCursor(i);
  };
  const graph = draw.plot($("plot"), v, pick);
  const figure = race
    ? draw.circuit($("figure"), v.layout, v.marks, v.rows)
    : draw.comparison($("figure"), v.comparison, $("figureTitle").textContent);
  let previous;
  refreshCursor = (i) => {
    graph(i);
    figure(i);
    connectModes(v.rows[i].x);
    set("sample", v.rows[i].label);
    seek.setAttribute("aria-valuetext", v.rows[i].label);
    previous?.classList.remove("current");
    previous = v.body?.rows[i - (v.offset || 0)];
    previous?.classList.add("current");
  };
  pick(index);
  seek.oninput = () => refreshCursor(seek.valueAsNumber);
}
function buttons(ok) {
  for (const k of ["save", "config"]) $(k).disabled = !ok;
}
function update() {
  if (race && current !== sessions[controls.venue.value]) return;
  set("notice", "");
  $("tables").replaceChildren();
  $("results").hidden = true;
  buttons(false);
  try {
    const invalid = Object.values(controls).find((c) => !c.validity.valid);
    if (invalid)
      throw Error(
        invalid.parentNode.firstChild.textContent +
          " must be between " +
          invalid.min +
          " and " +
          invalid.max +
          ".",
      );
    const s = settings();
    view = race ? sessionStudy(s) : physics ? stopping(s) : tireStudy(s);
    $("work").hidden = false;
    $("results").hidden = false;
    set("plotTitle", view.title);
    $("keys").replaceChildren();
    view.names.forEach(
      (title, i) =>
        (el("b", $("keys"), title).style.color = i ? "#ffbc55" : "#66dcf4"),
    );
    set(
      "seekLabel",
      "Move through the " + (race ? "lap" : physics ? "braking zone" : "stint"),
    );
    const src = $("sources");
    src.replaceChildren();
    el(
      "p",
      src,
      "Model " +
        M.VERSION +
        " · " +
        manifest.transformations +
        " " +
        manifest.missingness +
        " " +
        manifest.limitations,
    );
    if (!physics) {
      link(src, "Recorded timing · OpenF1", "https://openf1.org/docs/");
      if (!race) {
        src.append(" · ");
        link(src, "TracingInsights archive", manifest.source_url);
      }
      src.append(" · ");
      link(src, "Source credits", "../credits.html");
    }
    if (!race && !physics) {
      src.append(" · ");
      link(
        src,
        "Median slope",
        "https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.theilslopes.html",
      );
    }
    const middle = Math.floor(view.rows.length * 0.45);
    const selected = view.rows.findIndex(
      (r, i) => i >= middle && Number.isFinite(r.y[0]),
    );
    let position = selected >= 0 ? selected : 0;
    if (!physics && restoring && query.has("at") && query.get("at").trim()) {
      const x = Number(query.get("at"));
      // Sector anchors include the start and finish. Recorded samples can
      // fall just inside those boundaries. Snap to the nearest real observation.
      if (Number.isFinite(x) && (race ? x >= 0 && x <= 3
          : x >= view.rows[0].x && x <= view.rows.at(-1).x))
        position = view.rows.reduce((best, row, i) =>
          Math.abs(row.x - x) < Math.abs(view.rows[best].x - x) ? i : best, 0);
    }
    paint(view, position);
    buttons(true);
  } catch (e) {
    set("notice", e.message);
    $("results").hidden = true;
  }
}
function unavailable() {
  set(
    "notice",
    "This saved session could not be opened. Reload to try again or use the braking simulator.",
  );
  set("lab-message", "");
  $("work").hidden = false;
  $("results").hidden = true;
  buttons(false);
}
function download(data, extension, mime) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([data], { type: mime }));
  a.download = id + "-" + M.VERSION + "." + extension;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}
$("save").onclick = () => {
  const cfg = settings();
  const csv = view.csv.map((row, i) =>
    [
      i ? id : "module_id",
      i ? M.VERSION : "model_version",
      i ? manifest.source_id : "source",
      i ? mode : "evidence",
      ...(i ? Object.values(cfg) : Object.keys(cfg)),
      ...row,
    ].join(","),
  );
  download(csv.join("\r\n") + "\r\n", "csv", "text/csv");
};
$("config").onclick = async () => {
  const config = {
    display_units: $("units").value,
    module_id: id,
    model_version: M.VERSION,
    parameter_values: settings(),
    units: physics
      ? "km/h, m/s², kg, m²"
      : fuel
        ? "kg/lap, s/kg, s/lap"
        : "s, %",
    source_snapshot: manifest.input_sha256,
    seed: null,
  };
  const result = {
    ...config,
    evidence_mode: physics
      ? "simulated"
      : fuel
        ? ["estimated", "simulated"]
        : id === "TEL-02" || id === "TEL-03"
          ? ["derived", "estimated"]
          : race
            ? "derived"
            : "estimated",
    series: view.csv.slice(1),
    units: view.csv[0],
    assumptions: method,
    uncertainty: limits,
    quality_flags: race
      ? {
          policy: manifest.missingness,
          unavailable_s: Object.fromEntries(
            Object.entries(drivers).map(([code, d]) => [code, d.gaps]),
          ),
        }
      : manifest.missingness,
    source_manifest: manifest,
    ...view.extra,
  };
  result.config_hash = await fingerprint(JSON.stringify(config));
  download(
    JSON.stringify({ config, result }, null, 2),
    "json",
    "application/json",
  );
};
$("reset").onclick = () => location.replace("?lab=" + id);
$("units").addEventListener("change", () => {
  if (view) update();
});
// Rebuilding the SVG can change its own container height. Never write
// layout during ResizeObserver delivery, especially on WebKit.
let lastWidth, resizeFrame;
new ResizeObserver(([entry]) => {
  const width = Math.round(entry.contentRect.width);
  if (!width || width === lastWidth) return;
  lastWidth = width;
  cancelAnimationFrame(resizeFrame);
  resizeFrame = requestAnimationFrame(() => {
    if (view && !$("results").hidden && $("plot").clientWidth)
      paint(view, $("seek").valueAsNumber);
  });
}).observe($("plot"));
try {
  if (!physics) sessions = await request("sessions.json" + revision, "json");
  set("lab-message", "");
  restoreOption($("units"), "units");
  await setup();
  restoring = false;
} catch {
  unavailable();
}
