const $ = (s) => document.querySelector(s),
  set = (s, v) => ($(s).innerHTML = v);
const names = [
    "Ferrari strategy",
    "Following a car",
    "Tyre wear",
    "Pit windows",
    "Bahrain sectors",
  ],
  ids = ["ferrari", "following", "tyres", "pits", "bahrain"];
const colors = [
  "var(--redLine)",
  "var(--greenLine)",
  "var(--blueLine)",
  "var(--yellowLine)",
  "var(--strategy)",
];
const med = (xs) => {
  const a = xs.slice().sort((a, b) => a - b);
  return (a[Math.floor((a.length - 1) / 2)] + a[Math.floor(a.length / 2)]) / 2;
};
const sum = (a) => a.reduce((n, x) => n + x, 0),
  sec = (n) => ((Math.sign(n) * Math.round(Math.abs(n))) / 1000).toFixed(3),
  pct = (n, d) => ((100 * n) / d).toFixed(1) + "%",
  signed = (n) => (n > 0 ? "+" : "") + sec(n);
const list = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => i + a);
let ix, redraw, chartState, readIndex;
const get = (id) => $("#" + id).value;
function select(id, title, items, def) {
  return (
    "<label>" +
    title +
    '<select id="' +
    id +
    '">' +
    items
      .map(
        ([v, t]) =>
          '<option value="' +
          v +
          '" ' +
          (v == def ? "selected" : "") +
          ">" +
          t +
          "</option>",
      )
      .join("") +
    "</select></label>"
  );
}
function slider(id, title, a, b, d, step, unit) {
  return (
    '<label for="' +
    id +
    '">' +
    title +
    '<output id="' +
    id +
    'Out"></output><input type="range" aria-label="' +
    title +
    '" id="' +
    id +
    '" min="' +
    a +
    '" max="' +
    b +
    '" value="' +
    d +
    '" step="' +
    step +
    '" data-unit="' +
    unit +
    '"></label>'
  );
}
function refresh() {
  document
    .querySelectorAll("#controls input")
    .forEach((x) => ($("#" + x.id + "Out").value = x.value + x.dataset.unit));
  redraw();
}
function story(k, h, p, controls, fn) {
  set(
    "#story",
    '<div class="kicker">' + k + "</div><h1>" + h + "</h1><p>" + p + "</p>",
  );
  set("#controls", controls);
  redraw = fn;
  refresh();
}
function result(h, stats, p) {
  set(
    "#result",
    "<h2>" +
      h +
      '</h2><div class="stats">' +
      stats
        .map(
          ([l, v]) =>
            "<div><label>" + l + "</label><strong>" + v + "</strong></div>",
        )
        .join("") +
      "</div><p>" +
      p +
      "</p>",
  );
}
function context(a, b, c, d, method, sources, session, drivers, lap) {
  set(
    "#context",
    "<div><h3>" +
      a +
      "</h3><p>" +
      b +
      "</p></div><div><h3>" +
      c +
      "</h3><p>" +
      d +
      "</p></div>",
  );
  set("#method div", method);
  const open = "https://api.openf1.org/v1/",
    root = "../";
  set(
    "#sources",
    '<p>Analysis by Vivek Patel for The Race Decoded. Timing and tyre records from the project’s saved <a href="https://openf1.org/docs/">OpenF1</a> laps and stints. Race catalogue adapted from <a href="https://github.com/f1db/f1db">F1DB</a> v2026.23.0 under <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. Calculations and charts are our own. Source records may change.</p>' +
      (session
        ? "<p>Session " +
          session +
          ' · <a href="' +
          open +
          "laps?session_key=" +
          session +
          '">Lap records</a> · <a href="' +
          open +
          "stints?session_key=" +
          session +
          '">Tyre records</a> · <a href="' +
          root +
          "replay.html?session=" +
          session +
          "&amp;drivers=" +
          drivers +
          "&amp;lap=" +
          lap +
          '">Open race replay ↗</a></p>'
        : "") +
      "<p>" +
      sources +
      '</p><p class="muted">Independent analysis. No affiliation with the teams or championship. <a href="../assets/evolution/LICENSES.txt">Design credits</a></p>',
  );
}
function raw(cols, rows, info = "") {
  const csv = [cols, ...rows].map((row) => row.join(",")).join("\r\n");
  set(
    "#raw div",
    "<p>" +
      info +
      '</p><a download="' +
      ids[ix] +
      '.csv" href="data:text/csv;charset=utf-8,' +
      encodeURIComponent(csv) +
      '">Download ' +
      rows.length +
      ' rows ↓</a><div class="scroll" tabindex="0"><table><thead><tr>' +
      cols.map((c) => "<th>" + c + "</th>").join("") +
      "</tr></thead><tbody>" +
      rows
        .map(
          (row) =>
            "<tr>" + row.map((c) => "<td>" + c + "</td>").join("") + "</tr>",
        )
        .join("") +
      "</tbody></table></div>",
  );
}
function plot(title, labels, series, desc, initial, mark) {
  chartState = [title, labels, series, desc, initial, mark];
  const w = $("#chart").clientWidth,
    h = 224,
    x = (i) => 48 + (i * (w - 70)) / Math.max(labels.length - 1, 1);
  const vals = series.flatMap((s) => s[2]).filter((n) => n != null);
  const lo = Math.min(...vals),
    hi = Math.max(...vals, lo + 0.01),
    y = (n) => h - 32 - ((n - lo) * 162) / (hi - lo || 1);
  let svg = "";
  for (let i = 0; i <= 4; i++) {
    const v = lo + (i * (hi - lo)) / 4;
    svg +=
      '<path stroke="var(--edge)" d="M44 ' +
      y(v) +
      "H" +
      (w - 12) +
      '"/><text x="0" y="' +
      (y(v) + 4) +
      '">' +
      v.toFixed(2) +
      "</text>";
  }
  if (lo < 0 && hi > 0)
    svg +=
      '<path stroke="#a6baca" stroke-dasharray="4 4" d="M44 ' +
      y(0) +
      "H" +
      (w - 12) +
      '"/>';
  if (mark != null)
    svg +=
      '<path stroke="var(--yellowLine)" stroke-dasharray="4 4" d="M' +
      x(mark) +
      ' 18V195"/><text text-anchor="end" x="' +
      (x(mark) - 5) +
      '" y="14">Report</text>';
  labels.forEach((l, i) => {
    let skip = Math.ceil(labels.length / (w / 55));
    if (
      i === labels.length - 1 ||
      (!(i % skip) && i <= labels.length - 1 - skip)
    )
      svg +=
        '<text text-anchor="middle" x="' + x(i) + '" y="216">' + l + "</text>";
  });
  for (const [name, c, a] of series) {
    svg +=
      '<path fill="none" stroke="' +
      c +
      '" stroke-width="2.4" stroke-linejoin="round" d="' +
      a
        .map((v, i) =>
          v == null
            ? ""
            : (i === 0 || a[i - 1] == null ? "M" : "L") + x(i) + " " + y(v),
        )
        .join(" ") +
      '"/>';
    svg += a
      .map((v, i) =>
        v == null
          ? ""
          : '<circle fill="' +
            c +
            '" cx="' +
            x(i) +
            '" cy="' +
            y(v) +
            '" r="3"/>',
      )
      .join("");
  }
  set(
    "#chart",
    '<div class="row"><b>' +
      title +
      "</b><div>" +
      series
        .map(
          ([n, c]) =>
            '<span class="key"><i class="dot" style="background:' +
            c +
            '"></i>' +
            n +
            "</span>",
        )
        .join(" &nbsp; ") +
      '</div></div><svg role="img" aria-label="' +
      title +
      '" viewBox="0 0 ' +
      w +
      " " +
      h +
      '">' +
      svg +
      '<path id="hair" stroke="var(--ink)" opacity=".6" d="M0 23V196"/></svg><input id="scrub" type="range" aria-label="Inspect chart point" min="0" max="' +
      (labels.length - 1) +
      '" value="' +
      initial +
      '">',
  );
  const inspect = (i) => {
    readIndex = i;
    $("#hair").setAttribute("transform", "translate(" + x(i) + " 0)");
    $("#scrub").value = i;
    $("#scrub").setAttribute("aria-valuetext", desc(i));
    $("#inspect").textContent = desc(i);
  };
  $("#scrub").oninput = (e) => inspect(+e.target.value);
  $("#chart svg").onpointerdown = (e) =>
    inspect(
      Math.max(
        0,
        Math.min(
          labels.length - 1,
          Math.round(
            ((e.clientX - e.currentTarget.getBoundingClientRect().left - 48) /
              (w - 70)) *
              (labels.length - 1),
          ),
        ),
      ),
    );
  inspect(initial);
}
function ferrari() {
  const t = data[9662],
    s = t[55],
    n = t[4],
    laps = list(1, 58),
    gap = 5832;
  const gain = sum(n.slice(24, 27)) - sum(s.slice(24, 27));
  const curve = laps.map(
    (i) => (gap - sum(s.slice(i)) + sum(n.slice(i))) / 1000,
  );
  context(
    "What did Ferrari try?",
    "Carlos Sainz came in for fresh hard tyres on lap 25. Lando Norris waited one lap. The idea is called an undercut. Stopping first gives a driver more time on fresh tyres. Hard tyres are designed to last longer than mediums.",
    "What would have to change?",
    "The real stop cycle helped Sainz. He still lost time over the remaining 31 laps. Try lap 22 with no extra pace. Then add a few hundredths per lap. A different stop changes tyre age and the cars he might meet, so this is a sensitivity test.",
    "<p>Compare laps 25–27 together so both cars pay for entering and leaving the pits. Norris took " +
      sec(sum(n.slice(24, 27))) +
      " s and Sainz " +
      sec(sum(s.slice(24, 27))) +
      " s. Their difference includes driving, traffic and pit time. From lap 28 through 58 Sainz lost " +
      sec(sum(s.slice(27)) - sum(n.slice(27))) +
      " s.</p><p>We anchor the chart to the official 5.832 s finish, then work backwards by subtracting each lap’s time difference. The raw full-race sum gives 5.909 s, a 0.077 s discrepancy. Intermediate gaps are estimates. For a different stop, move Sainz’s recorded pit entry and exit laps together. In the affected block only, fill ordinary laps before the stop with his median medium time from laps 20–24 (89.191 s), and those after it with the median hard time from laps 27–31 (88.388 s). The block runs from the earlier stop to one lap after the later stop. All other laps keep their real times. Your independent pace saving applies from lap 28 to the finish, including any moved pit laps. Later laps benefit from less fuel, so treating the full difference as a tyre benefit can flatter early stops. This model holds Norris’s response fixed. Crossing zero means a quicker total time, not a guaranteed pass.</p>",
    '<a href="https://www.formula1.com/en/results/2024/races/1252/abudhabil/race-result">Formula 1 race result</a> · <a href="https://www.formula1.com/en/latest/article/norris-sails-to-victory-ahead-of-sainz-and-leclerc-in-abu-dhabi-as-mclaren.52fogZq77Kgmdt75WN8kGM">Formula 1 race report</a>. Cars 55 and 4.',
    9662,
    "SAI,NOR",
    25,
  );
  story(
    "01 / Abu Dhabi · 2024",
    "Could an earlier stop have won it for Ferrari?",
    "Sainz already stopped first. He gained " +
      sec(gain) +
      " seconds across the pit stops, yet Norris won by 5.832. Try changing what happened next.",
    slider("stop", "Sainz pit lap · actual 25", 22, 28, 25, 1, "") +
      slider("pace", "Extra gain per lap after lap 27", 0, 0.3, 0, 0.01, " s") +
      select(
        "range",
        "Chart range",
        [
          [0, "Full race"],
          [22, "From lap 23"],
          [27, "Final 31 laps"],
        ],
        22,
      ),
    () => {
      const pit = +get("stop"),
        alt = s.slice();
      for (let i = Math.min(25, pit); i <= Math.max(25, pit) + 1; i++) {
        alt[i - 1] =
          i === pit
            ? s[24]
            : i === pit + 1
              ? s[25]
              : i < pit
                ? med(s.slice(19, 24))
                : med(s.slice(26, 31));
      }
      const stop = sum(s) - sum(alt),
        pace = Math.round(+get("pace") * 1000),
        start = +get("range"),
        net = gap - stop - 31 * pace;
      const scenario = curve.map(
        (v, i) =>
          v -
          (sum(s.slice(0, i + 1)) -
            sum(alt.slice(0, i + 1)) +
            Math.max(0, i - 26) * pace) /
            1000,
      );
      result(
        net === 0
          ? "A tie on time."
          : (net > 0 ? "Norris" : "Sainz") +
              " ahead by " +
              sec(Math.abs(net)) +
              " s",
        [
          ["Real stop-cycle gain", sec(gain) + " s"],
          ["Pit timing gain", signed(stop) + " s"],
          [
            "Per lap needed to lead",
            sec(Math.floor((gap - stop) / 31) + 1) + " s",
          ],
        ],
        "The real stop was lap 25. Moving it swaps in estimated tyre times. A negative gain means the move cost time. The last figure shows the gain needed per lap with that stop, assuming Norris never responds. The lines overlap until you change a setting.",
      );
      plot(
        "Sainz’s deficit in seconds by lap",
        laps.slice(start),
        [
          ["Reconstructed", colors[2], curve.slice(start)],
          ["Scenario", colors[0], scenario.slice(start)],
        ],
        (i) =>
          "Lap " +
          (i + start + 1) +
          " · Reconstructed " +
          curve[i + start].toFixed(3) +
          " s · Scenario " +
          scenario[i + start].toFixed(3) +
          " s. Negative means Sainz leads.",
        Math.max(0, 26 - start),
      );
      raw(
        [
          "lap",
          "SAI_ms",
          "NOR_ms",
          "gap_est_ms",
          "scenario_ms",
          "model_SAI_ms",
        ],
        laps.map((i, j) => [
          i,
          s[j],
          n[j],
          Math.round(curve[j] * 1000),
          Math.round(scenario[j] * 1000),
          alt[j] - (i >= 28 ? pace : 0),
        ]),
        "Reconstructed from the official finish. The two lines overlap until you change a saving.",
      );
    },
  );
}
function precise(n, sign = true) {
  return (
    (sign && n > 0 ? "+" : "") + (n / 1000).toFixed(Number.isInteger(n) ? 3 : 4)
  );
}
function following() {
  const t = data[10006];
  context(
    "Why might a car struggle?",
    "A racing car disturbs the air behind it. The following car can lose grip in corners but gain speed on straights. A stopwatch sees the combined effect, along with everything else that happened on that lap.",
    "Try the other pair",
    "Compare Piastri behind Norris with Norris behind Verstappen. The closer laps tend to come later in the race. A driver who is already faster will also catch the next car, which can reverse the story the averages seem to tell.",
    "<p>For laps 24–53, take the difference between the two approximate OpenF1 lap-start timestamps. This estimates the gap at the timing line, not through every corner. Classify that lap using your threshold. Subtract the leading car’s lap duration from the follower’s and take the median in each group. A median is the middle result after sorting, so one odd lap matters less. A negative difference means the follower was quicker.</p><p>All three drivers used hard tyres throughout this sample. Piastri changed a lap earlier. The full chart includes pit exits. We exclude lap 26 for Norris (car 6 between the pair) and lap 31 for Piastri (car 44 between them) from the medians. On all other selected laps the pair was adjacent in the recorded same-lap crossing order. This does not eliminate lapped cars, differing energy use, traffic, the straight-line boost from opening the rear wing or tyre management. The threshold is a comparison choice, not a physical boundary. The smaller the sample, the less weight to give it.</p>",
    '<a href="https://www.formula1.com/en/latest/article/piastri-insists-pace-in-japan-was-mega-as-he-explains-mclarens-fair-response.2WgyHMFUlXOdkYILIWHKdk">Formula 1 interview with Piastri</a>. Cars 81, 4 and 1.',
    10006,
    "PIA,NOR",
    40,
  );
  story(
    "02 / Japan · 2025",
    "Does following closely cost time?",
    "At Suzuka, two McLarens chased the same win. Compare each driver with the car directly ahead on the same lap. Move the gap threshold to decide what counts as close.",
    select(
      "pair",
      "Following pair",
      [
        [4, "Norris behind Verstappen"],
        [81, "Piastri behind Norris"],
      ],
      4,
    ) +
      slider("threshold", "Close means within", 1.2, 2, 1.5, 0.1, " s") +
      select(
        "window",
        "Sample",
        [
          [24, "Laps 24–53"],
          [33, "Laps 33–53"],
        ],
        24,
      ),
    () => {
      const f = +get("pair"),
        lead = f === 4 ? 1 : 4,
        limit = Math.round(+get("threshold") * 1000),
        laps = list(+get("window"), 53);
      const rows = laps.map((l) => [
        l,
        f,
        lead,
        t["t" + f][l - 1] - t["t" + lead][l - 1],
        t[f][l - 1],
        t[lead][l - 1],
        t[f][l - 1] - t[lead][l - 1],
      ]);
      const paired = rows.filter((r) => r[0] !== (f === 4 ? 26 : 31));
      const near = paired.filter((r) => r[3] <= limit).map((r) => r[6]),
        far = paired.filter((r) => r[3] > limit).map((r) => r[6]),
        small = Math.min(near.length, far.length) < 3;
      const d = small ? 0 : med(near) - med(far);
      result(
        small
          ? "Too few laps for a fair comparison."
          : d === 0
            ? "Both groups had the same median."
            : "The follower was " +
              precise(Math.abs(d), false) +
              " s " +
              (d > 0 ? "slower" : "quicker") +
              " relative to the car ahead when close.",
        [
          [
            "Close · " + near.length + " laps",
            near.length ? precise(med(near)) + " s" : "No laps",
          ],
          [
            "Farther · " + far.length + " laps",
            far.length ? precise(med(far)) + " s" : "No laps",
          ],
        ],
        (small
          ? "Try another threshold. Each group needs at least three laps here. "
          : "") +
          "Negative means the follower gained time. We compare the middle lap difference in each group. The split alone cannot isolate the cost of disturbed air." +
          (+get("window") === 24
            ? " We excluded lap " +
              (f === 4 ? 26 : 31) +
              " because a car leaving the pits crossed between them."
            : "") +
          "",
      );
      plot(
        "Starting gap in seconds by lap",
        laps,
        [
          ["Gap", colors[1], rows.map((r) => r[3] / 1000)],
          ["Threshold", colors[3], laps.map(() => limit / 1000)],
        ],
        (i) =>
          "Lap " +
          laps[i] +
          " · " +
          sec(rows[i][3]) +
          " s apart · Follower " +
          signed(rows[i][6]) +
          " s on this lap · " +
          (laps[i] === (f === 4 ? 26 : 31)
            ? "Excluded · pit exit"
            : rows[i][3] <= limit
              ? "Close"
              : "Farther"),
        laps.indexOf(40),
      );
      raw(
        [
          "lap",
          "follower",
          "ahead",
          "gap_ms",
          "follower_ms",
          "ahead_ms",
          "delta_ms",
          "included",
        ],
        rows.map((r) => [...r, Number(r[0] !== (f === 4 ? 26 : 31))]),
        "Car 4 is Norris, 81 is Piastri and 1 is Verstappen. Included is 0 when another car crossed between them.",
      );
    },
  );
}
function tyres() {
  const n = data[9515][4],
    v = data[9515][1],
    laps = list(29, 63);
  context(
    "What happened on lap 60?",
    "The Guardian’s live coverage reported that Norris had radioed a loss of grip. It also noted mistakes on lap 58. A slower lap can reflect a mistake, a car ahead or tyre wear. The same warning can mean several things.",
    "Would you trust the alert?",
    "Try requiring two consecutive readings. Count the earlier alerts as well. With no complete radio transcript or tyre measurements we cannot label those warnings true or false, or prove when Norris first felt a change.",
    "<p>Norris changed to hard tyres for lap 23. Skip his first lap out of the pits. At the end of each lap from 29, compare the middle time of the latest three laps with the middle time of the three immediately before. No later lap enters that calculation. The first reading uses laps 24–29. A run starts when the slowdown meets your threshold for the selected number of readings. Overlapping readings are related.</p><p>With the default 0.300 s threshold, laps 54–56 have a median of 80.168 s and laps 57–59 have a median of 80.489 s. The 0.321 s rise is visible by lap 59. These settings are retrospective. Fuel burn, track changes and driver errors are unadjusted. The chart marks the live report, which can lag the actual transmission.</p>",
    '<a href="https://www.theguardian.com/sport/live/2024/may/19/emilia-romagna-grand-prix-formula-one-live">The Guardian, Emilia-Romagna live coverage, laps 58 and 60</a>. OpenF1 cars 4 and 1. No private team radio data used.',
    9515,
    "NOR,VER",
    59,
  );
  story(
    "03 / Imola · 2024",
    "Can the stopwatch spot a loss of grip?",
    "On lap 60, a live report mentioned Lando Norris losing grip. Use only completed laps to look for a slowdown before that report. Then see how often the same rule would have warned earlier.",
    slider("sensitivity", "Slowdown threshold", 0.1, 0.5, 0.3, 0.05, " s") +
      select(
        "repeat",
        "Trigger after",
        [
          [1, "One reading"],
          [2, "Two in a row"],
          [3, "Three in a row"],
        ],
        1,
      ),
    () => {
      const limit = Math.round(+get("sensitivity") * 1000),
        needed = +get("repeat");
      let count = 0;
      const rows = laps.map((i) => {
        const a = med(n.slice(i - 6, i - 3)),
          b = med(n.slice(i - 3, i));
        count = b - a >= limit ? count + 1 : 0;
        return [i, n[i - 1], v[i - 1], a, b, b - a, +(count === needed)];
      });
      const alerts = rows.filter((r) => r[6] && r[0] < 60).map((r) => r[0]),
        recent = alerts.filter((l) => l >= 57);
      result(
        recent.length
          ? "A warning on lap " + recent.at(-1) + ", before the report."
          : "No new alert in the three laps before the report.",
        [
          ["Lap 59 slowdown", "+0.321 s"],
          ["Pre-report alerts", alerts.length],
          ["Report", "Lap 60"],
        ],
        (alerts.length
          ? "Alerts before the report came on " + alerts.join(", ") + ". "
          : "No warnings before the report. ") +
          "This detects a change in pace. It cannot diagnose a worn tyre or establish when the driver spoke.",
      );
      plot(
        "Change in pace by lap · seconds",
        laps,
        [
          ["Slowdown", colors[2], rows.map((r) => r[5] / 1000)],
          ["Trigger level", colors[3], laps.map(() => limit / 1000)],
        ],
        (i) =>
          "Lap " +
          laps[i] +
          " · Norris " +
          sec(rows[i][1]) +
          " s · Change " +
          signed(rows[i][5]) +
          " s" +
          (rows[i][6] ? " · New alert" : ""),
        30,
        31,
      );
      raw(
        [
          "lap",
          "NOR_ms",
          "VER_ms",
          "prior_median_ms",
          "latest_median_ms",
          "change_ms",
          "new_alert",
        ],
        list(24, 63).map((i) =>
          i < 29 ? [i, n[i - 1], v[i - 1], "", "", "", ""] : rows[i - 29],
        ),
        "The first five laps provide context for the first calculation. Verstappen is included for comparison only.",
      );
    },
  );
}
function pits() {
  const test = data.pool.filter((r) => r[0] === 2025),
    cities = [...new Set(test.map((r) => r[1]))].sort();
  context(
    "Why the misses matter",
    "A team may stop early to escape traffic or take advantage of a Safety Car. Weather, damage and pit-lane timing can change the plan. A model that knows only a tyre and a circuit will miss decisions like those.",
    "What would improve it?",
    "The next test would add recent pace and traffic using information available before each lap. We would need a fresh season to judge it. Repeatedly tuning on these 2025 results would make the score look better than it is.",
    "<p>We examined 1,399 driver entries across the 2023–25 race catalogue. We excluded 96 without usable consecutive first and second stints starting from lap 1, 89 wet or unknown starts and 117 without a matching pit exit flag. A stint is a run on one set of tyres. The target is the final lap of the first stint, with a recorded pit exit on the next lap. A red flag change without a pit exit does not qualify.</p><p>Training used 361 examples from 2023 and 386 from 2024. For each 2025 start we take the median stop lap for that starting tyre, rounding halves up. The circuit version uses the same city and tyre if there are at least five earlier examples, otherwise it falls back to the tyre alone. Miami and Miami Gardens count as one venue. Neither rule uses that driver’s eventual race length.</p><p>We score 350 qualifying starts across 20 rounds, not all starts. A hit includes both ends of the chosen window. Mean absolute error is the average distance in laps between prediction and actual stop. Each driver counts once per race. Teammates share race conditions. These are descriptive results on a held-out year, not independent probabilities or a live forecast.</p>",
    'The full training and test records are available below. For any session ID in the table use the OpenF1 <a href="https://api.openf1.org/v1/stints?session_key=10006">stints</a> and <a href="https://api.openf1.org/v1/laps?session_key=10006">lap flags</a> endpoints, shown here for Suzuka. Driver codes and venues from F1DB.',
  );
  story(
    "04 / Backtest · 2023 to 2025",
    "How often can we call the first stop?",
    "Imagine making your prediction on the starting grid. We used two seasons of stops to predict the next one. Does knowing the circuit help, or is the starting tyre enough?",
    select(
      "venue",
      "2025 races",
      [["All", "All 20 eligible races"], ...cities.map((c) => [c, c])],
      "All",
    ) +
      select(
        "compound",
        "Starting tyre",
        [
          ["All", "All dry tyres"],
          ["SOFT", "Soft"],
          ["MEDIUM", "Medium"],
          ["HARD", "Hard"],
        ],
        "All",
      ) +
      slider("tol", "Window either side", 0, 10, 3, 1, " laps"),
    () => {
      const sample = test.filter(
          (r) =>
            (get("venue") === "All" || r[1] === get("venue")) &&
            (get("compound") === "All" || r[4] === get("compound")),
        ),
        tol = +get("tol"),
        n = sample.length;
      if (!n) {
        chartState = null;
        result("No matching starts.", [], "Choose another tyre or race.");
        set("#chart", "");
        set("#inspect", "");
        rawPits(sample);
        return;
      }
      const hits = (j, w) =>
          sample.filter((r) => Math.abs(r[j] - r[6]) <= w).length,
        err = (j) => sum(sample.map((r) => Math.abs(r[j] - r[6]))) / n;
      const a = hits(7, tol),
        b = hits(8, tol),
        wins =
          a === b
            ? "Both rules hit equally often."
            : a > b
              ? "The tyre-only rule hit more often."
              : "The circuit rule hit more often.";
      result(
        wins,
        [
          ["Tyre only · " + a + "/" + n, pct(a, n)],
          ["Tyre + circuit · " + b + "/" + n, pct(b, n)],
          ["Circuit fallbacks", sample.filter((r) => r[9] < 5).length],
        ],
        "Average error across selected starts, including hits, was " +
          err(7).toFixed(2) +
          " laps for tyre only and " +
          err(8).toFixed(2) +
          " for tyre plus circuit. A wider window makes more predictions count as hits." +
          (n < 10 ? " This is a small sample." : ""),
      );
      const windows = list(0, 10);
      plot(
        "Hits (%) by window size in laps",
        windows,
        [
          ["Tyre only", colors[3], windows.map((w) => (hits(7, w) * 100) / n)],
          ["Circuit", colors[1], windows.map((w) => (hits(8, w) * 100) / n)],
        ],
        (i) =>
          "±" +
          i +
          " laps · Tyre only " +
          hits(7, i) +
          " of " +
          n +
          " · Circuit " +
          hits(8, i) +
          " of " +
          n,
        tol,
      );
      rawPits(sample);
    },
  );
}
function rawPits(sample) {
  const cols = [
    "year",
    "city",
    "session",
    "driver",
    "tyre",
    "race_laps",
    "actual",
    "tyre_pick",
    "circuit_pick",
    "prior_matches",
  ];
  raw(
    cols,
    sample,
    "Selected 2025 starts. A prediction of 20 with a window of three covers laps 17 through 23. Fewer than five prior matches mean the circuit rule used the tyre-only prediction.",
  );
  const csv = [
    cols,
    ...data.pool.map((r) => r.concat(Array(10 - r.length).fill(""))),
  ]
    .map((r) => r.join(","))
    .join("\r\n");
  $("#raw div").insertAdjacentHTML(
    "beforeend",
    '<a download="pit-training-and-test.csv" href="data:text/csv;charset=utf-8,' +
      encodeURIComponent(csv) +
      '">All 1,097 training and test rows ↓</a>',
  );
}
// OpenF1 session 10014. Each driver has a lap total and three sectors in ms.
const bahrainRows = [
  [36, 95140, 30548, 41215, 23377, 95518, 30752, 41505, 23261],
  [37, 95375, 30644, 41272, 23459, 95842, 30762, 41601, 23479],
  [38, 95997, 30732, 41780, 23485, 96207, null, null, null],
  [39, 96174, 30738, 41913, 23523, 96398, null, null, null],
  [40, 96360, 30889, 41986, 23485, 96471, null, null, null],
  [41, 96326, 30912, 41839, 23575, 96391, null, null, null],
  [42, 96249, 30950, 41813, 23486, 96280, null, null, null],
  [43, 96118, 30841, 41710, 23567, 96665, null, null, null],
  [44, 96289, 30843, 41882, 23564, 96885, null, null, null],
  [45, 96035, 30853, 41629, 23553, 96746, null, null, null],
  [46, 95898, 30839, 41526, 23533, 96456, null, null, null],
  [47, 96090, 30847, 41685, 23558, 96708, null, null, null],
  [48, 96357, 30826, 41850, 23681, 96746, null, null, null],
  [49, 96815, 31036, 42078, 23701, 97315, null, null, null],
  [50, 96263, 30885, 41878, 23500, 96973, null, null, null],
  [51, 96105, 30851, 41653, 23601, 97377, null, null, null],
  [52, 95961, 30858, 41503, 23600, 97281, null, null, null],
  [53, 96333, 30865, 41789, 23679, 97412, null, null, null],
  [54, 96229, 30936, 41680, 23613, 97369, null, null, null],
  [55, 96259, 30814, 41864, 23581, 97387, null, null, null],
  [56, 96243, 30915, 41772, 23556, 97844, null, null, null],
  [57, 96588, 31162, 41763, 23663, 97956, null, null, null]
];

// Generated by scripts/bahrain_estimates.py. Keep separate from recorded timing.
const bahrainEstimates = {
  "validation": {
    "trace": {"errors": [[49, -55, 6], [-4, -109, 113]], "mae": 56.0, "max": 113},
    "partial": {"errors": [[68, -71, 3], [12, 70, -82]], "mae": 51.0, "max": 82},
    "model": {"errors": [[-297, 163, 134], [-203, 208, -5]], "mae": 168.3, "max": 297}
  },
  "rows": {
    "38": ["trace", 30841, 41874, 23492],
    "39": ["trace", 30740, 42020, 23638],
    "40": ["trace", 30866, 42046, 23559],
    "41": ["trace", 30761, 42133, 23497],
    "42": ["trace", 30845, 41887, 23548],
    "43": ["trace", 30933, 42062, 23670],
    "44": ["trace", 31021, 42091, 23773],
    "45": ["partial", 31018, 42094, 23634],
    "46": ["model", 30754, 42077, 23625],
    "47": ["model", 30835, 42187, 23686],
    "48": ["model", 30847, 42203, 23696],
    "49": ["model", 31028, 42452, 23835],
    "50": ["model", 30919, 42303, 23751],
    "51": ["model", 31048, 42479, 23850],
    "52": ["model", 31017, 42437, 23827],
    "53": ["model", 31059, 42494, 23859],
    "54": ["model", 31045, 42476, 23848],
    "55": ["model", 31051, 42483, 23853],
    "56": ["model", 31197, 42682, 23965],
    "57": ["model", 31233, 42731, 23992]
  }
};

const estimateMethods = {
  trace: "Position and speed",
  partial: "Partial trace",
  model: "Lap-time model",
};

function estimateNotes(method) {
  const evidence = {
    trace: "Position crossings and car speed give all three estimates. They are scaled to the recorded lap time.",
    partial: "Tracking stops during lap 45. Position and speed inform sector 1 only. The model divides the remaining time between sectors 2 and 3.",
    model: "No usable trace. These lower-confidence estimates divide Russell’s lap time using his earlier sector proportions. They cannot reveal where he actually gained time.",
  };
  const score = bahrainEstimates.validation[method];
  return '<div class="estimate-note"><strong>Estimated · ' + estimateMethods[method] +
    '</strong><p>' + evidence[method] + '</p>On laps 36–37, this method missed by ' +
    Math.round(score.mae) + ' ms per sector on average, up to ' + score.max +
    ' ms. Small differences are inconclusive.</div>';
}

function estimateValidation() {
  const scores = bahrainEstimates.validation;
  return '<h3>How close were the estimates?</h3>' +
    '<p>We withheld Russell’s sector times on laps 36 and 37. Each method used the recorded lap total. The errors below are estimated minus recorded time, in milliseconds. Positive means slower. These six comparisons per method are a small check, not an error bound for later laps.</p>' +
    '<div class="scroll" tabindex="0"><table><caption>Sector errors in milliseconds</caption><thead><tr><th>Method</th><th>Lap</th><th>S1</th><th>S2</th><th>S3</th></tr></thead><tbody>' +
    Object.entries(scores).map(([key, score]) => score.errors.map((errors, i) =>
      '<tr><th scope="row">' + estimateMethods[key] + '</th><td>' + (36 + i) + '</td>' +
      errors.map((v) => '<td>' + (v > 0 ? "+" : "") + v + '</td>').join("") + '</tr>'
    ).join("")).join("") + '</tbody></table></div>' +
    '<p>Calibration used 28 earlier laps (2–12 and 15–31). We learned the approximate location and travel direction at each timing line. Between position samples, we used speed to interpolate crossing times. For laps 38–44 we scaled the three durations to the official lap total.</p>' +
    '<p>On lap 45, only the first sector crossing remained usable. For the rest of that lap and laps 46–57, we used the median share of lap time in each sector, adjusted to sum to the remaining time. The model cannot capture changes in tyre performance or traffic within a lap. Estimated values are rounded for display and never determine sector winners.</p>';
}

function bahrain() {
  chartState = null;
  const gaps = bahrainRows.map((row) => row[5] - row[1]);
  const peak = Math.max(...gaps);
  const margin = (ms) => (ms > 0 ? "Piastri" : "Russell") + " by " + sec(Math.abs(ms)) + " s";
  const replay = (lap) =>
    '<a href="../replay.html?session=10014&amp;drivers=PIA%2CRUS&amp;lap=' +
    lap + '">Replay lap ' + lap + ' →</a>';
  story(
    "05 / Bahrain · 2025",
    "How did Piastri pull away from Russell?",
    "Oscar Piastri was quicker on all 22 laps after the Safety Car. The closest was lap 42, when just 0.031 s separated their lap times. Select a lap to compare the two drivers.",
    select("bahrainLap", "Compare lap times", bahrainRows.map((row) => [
      row[0], "Lap " + row[0] + (row.every(Number.isInteger) ? " · Recorded splits" : ""),
    ]), 36) +
      select("bahrainMode", "Russell’s missing sectors", [
        ["estimates", "Show labelled estimates"], ["official", "Recorded times only"],
      ], "estimates") +
      '<div class="coverage"><strong>Piastri’s advantage per lap (seconds)</strong>' +
      '<div class="lap-bars" aria-hidden="true">' +
      gaps.map((ms) => '<span style="height:' + (100 * ms / peak) + '%"></span>').join("") +
      '</div><div class="lap-axis"><span>Lap 36</span><span>Lap 57</span></div>' +
      '<p id="lap-summary"></p>Both drivers have recorded splits on laps 36 and 37 only.</div>',
    () => {
      const lap = Number(get("bahrainLap"));
      const index = bahrainRows.findIndex(([n]) => n === lap);
      const row = bahrainRows[index];
      const complete = row.every(Number.isInteger);
      const estimate = !complete && get("bahrainMode") === "estimates"
        ? bahrainEstimates.rows[lap] : null;
      const delta = complete ? [2, 3, 4].map((i) => row[i + 4] - row[i]) : null;
      document.querySelectorAll("#controls .lap-bars span").forEach((bar, i) =>
        bar.classList.toggle("selected", i === index),
      );
      set("#lap-summary", "Lap " + lap + " · " + sec(gaps[index]) + " s faster");
      result(
        "Lap " + lap + " · " + margin(gaps[index]),
        [
          ["Piastri", sec(row[1]) + " s"],
          ["Russell", sec(row[5]) + " s"],
          ["Gain since lap 36", sec(sum(gaps.slice(0, index + 1))) + " s"],
        ],
        lap === 36
          ? "Piastri gained 0.494 s in the first two sectors. Russell took back 0.116 s in the third, less than a quarter of what he lost."
          : lap === 37
            ? "Piastri was faster in every sector. Sector two alone accounted for 0.329 s of his 0.467 s advantage."
            : estimate
              ? "Both lap times are recorded. Russell’s sector estimates below are unofficial and do not affect the lap comparison."
              : "The FIA and OpenF1 report Russell’s lap time but no sector splits for this lap. We can compare the full lap, but cannot tell where either driver gained time.",
      );
      const table = '<table class="split-times"><caption>' +
        (estimate ? "Seconds · Russell estimated" : "Sector times in seconds") + '</caption>' +
        '<thead><tr><th scope="col">Sector</th><th scope="col">Piastri</th><th scope="col">Russell</th></tr></thead><tbody>' +
        [2, 3, 4].map((i) => '<tr><th scope="row">' + (i - 1) + '</th><td>' +
          sec(row[i]) + '</td><td>' + (estimate
            ? '<span class="split-estimate">≈ ' + (Math.round(estimate[i - 1] / 10) / 100).toFixed(2) + '</span>'
            : row[i + 4] == null ? "Unavailable" : sec(row[i + 4])) +
          '</td></tr>').join("") + '</tbody></table>';
      if (complete) {
        set("#chart",
          '<div class="split-key"><b>← Piastri</b><b>Russell →</b></div>' +
          delta.map((ms, i) =>
            '<div class="split-line"><span>Sector ' + (i + 1) + '</span><strong>' +
            margin(ms) + '</strong></div><div class="split-track" aria-hidden="true"><i class="' +
            (ms > 0 ? "pia" : "rus") + '" style="width:' +
            (50 * Math.abs(ms) / 350) + '%"></i></div>'
          ).join("") + table);
      } else {
        set("#chart", table + (estimate ? estimateNotes(estimate[0]) : ""));
      }
      set("#inspect", replay(lap));
      context(
        "How much time did Piastri gain?",
        "Piastri took 15.023 s less than Russell to complete laps 36–57. His biggest gain came on lap 56, when he was 1.601 s faster. The total excludes the gap between the cars at the start of lap 36.",
        "What about the tyres?",
        'Both final stints began on lap 33. Piastri had fresh mediums. Russell’s softs already had three laps on them. Lap times alone cannot separate tyre effects from traffic or restart pace. <a href="../learn/tyres/#stint-lab">Compare tyres →</a>',
        "<p>Subtract Piastri’s time from Russell’s in milliseconds. A positive difference favours Piastri. The running gain adds the differences from lap 36 through the selected lap. Each vertical bar shows one lap’s difference on a shared scale from zero to 1.601 s. Each horizontal sector bar starts at zero and extends toward the faster driver, with 0.350 s at each edge. The lap difference measures time taken, not the gap between cars on track.</p><p>Only laps with all six sector times qualify for the sector comparison. Each driver’s three sectors add up to the recorded lap time on both laps.</p>" + estimateValidation(),
        'Bahrain 2025 · <a href="https://api.openf1.org/v1/location?session_key=10014&amp;driver_number=63">Position</a> · <a href="https://api.openf1.org/v1/car_data?session_key=10014&amp;driver_number=63">Car telemetry</a> · <a href="https://www.fia.com/sites/default/files/2025_04_brn_f1_r0_timing_racesectoranalysis_v01.pdf#page=18">FIA sector analysis (pages 18–19)</a> · <a href="https://api.openf1.org/v1/laps?session_key=10014&amp;driver_number=81">Piastri (81)</a> · <a href="https://api.openf1.org/v1/laps?session_key=10014&amp;driver_number=63">Russell (63)</a>',
        10014, "PIA%2CRUS", lap,
      );
    },
  );
  raw(
    ["lap", "PIA_lap_ms", "PIA_s1_ms", "PIA_s2_ms", "PIA_s3_ms",
      "RUS_lap_ms", "RUS_s1_ms", "RUS_s2_ms", "RUS_s3_ms"],
    bahrainRows.map((row) => row.map((v) => v ?? "")),
    "Recorded laps 36–57 in milliseconds. Missing sectors stay blank in the original CSV.",
  );
  const exportRows = Object.entries(bahrainEstimates.rows).map(([lap, [key, ...values]]) =>
    [lap, "estimate", estimateMethods[key], ...values].join(","));
  const csv = ["lap,status,method,RUS_est_s1_ms,RUS_est_s2_ms,RUS_est_s3_ms", ...exportRows];
  $("#raw div").insertAdjacentHTML("beforeend",
    '<a download="bahrain-estimates.csv" href="data:text/csv;charset=utf-8,' +
    encodeURIComponent(csv.join("\r\n")) + '">Download 20 estimated laps separately ↓</a>');

}

function route() {
  ix = Math.max(0, ids.indexOf(location.hash.slice(1)));
  document.title = names[ix] + " | The Race Decoded Research Lab";
  $("#study").style.setProperty("--accent", colors[ix]);
  set(
    "#studies",
    names
      .map(
        (s, i) =>
          '<a href="#' +
          ids[i] +
          '" ' +
          (i === ix ? 'aria-current="page"' : "") +
          "><small>0" +
          (i + 1) +
          "</small>" +
          s +
          "</a>",
      )
      .join(""),
  );
  document.querySelectorAll("#study details").forEach((d) => (d.open = false));
  [ferrari, following, tyres, pits, bahrain][ix]();
  $("#mail").href =
    "mailto:theracedecoded@gmail.com?subject=" +
    encodeURIComponent("Research Lab · " + names[ix]);
  $("#next").href = "#" + ids[(ix + 1) % ids.length];
  $("#next").textContent = names[(ix + 1) % ids.length] + " →";
  window.scrollTo(0, 0);
}
$("#controls").oninput = refresh;
window.addEventListener("hashchange", route);
window.addEventListener("resize", () => {
  if (chartState) {
    chartState[4] = readIndex;
    plot(...chartState);
  }
});
route();
