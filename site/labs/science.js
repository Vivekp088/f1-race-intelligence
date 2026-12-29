import {
  $,
  controls,
  local,
  select,
  range,
  guide,
  stats,
  draw,
  feedback,
  publish,
  clickTime,
  svg,
  textAt as label,
  rect,
  line,
  dot,
  trace,
  num,
  esc,
  ink,
  aqua,
  gold,
  red,
  grid,
  rev,
  link,
  table,
} from "./investigate.js";
const qs = new URL(location.href).searchParams;
const percentage = (fraction) =>
  Number.isFinite(fraction) ? num(100 * fraction, 1) + "%" : "—";
const signed = (v, digits = 3, suffix = "") =>
  Number.isFinite(v) ? (v > 0 ? "+" : "") + num(v, digits) + suffix : "—";
const axis = (a, b, s, c = ink, n = 17) => label(a, b, s, c, n, "middle");
const slug = (id) => "?lab=" + id;
const action = (id, label) =>
  '<button type="button" id="' + id + '">' + esc(label) + "</button>";
const cards = (...items) => {
  $("extraX").innerHTML =
    '<div class="pairX">' +
    items
      .map(
        ([title, body, more = ""]) =>
          "<article><h3>" +
          esc(title) +
          "</h3><p>" +
          esc(body) +
          "</p>" +
          more +
          "</article>",
      )
      .join("") +
    "</div>";
};
const dataTable = (cols, rows) =>
  '<div class="xScroll" role="region" aria-label="' +
  esc(cols[0]) +
  '" tabindex="0">' +
  table(cols, rows) +
  "</div>";
const f1refs = (c) =>
  link(c.url, "F1DB v2026.23.0 · adapted results") +
  " · " +
  link("https://creativecommons.org/licenses/by/4.0/", "CC BY 4.0");
const tiRefs = (c) =>
  link(
    "https://github.com/TracingInsights-Archive/2025/tree/" + c.revision,
    "TracingInsights · 2025 · selected and time-aligned laps",
  ) +
  " · " +
  link("../assets/evolution/tracing-LICENSE.txt", "Apache 2.0");
const numbers = [2023, 2024, 2025, 2026].map((y) => [y, y]);
const byYear = (events, year) => events.filter((r) => r.year === year);
const raceLab = (event, view, desc) =>
  link("../studio.html?view=" + view + "&session=" + event.session, desc);
const prefix = { book: "science" };
const redraw = (f) => {
  const id = document.activeElement?.id;
  f();
  if (id) $(id)?.focus({ preventScroll: true });
};
const seen = new Intl.DateTimeFormat("en-GB", {
  timeZone: "UTC",
  hour12: false,
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});
const time = (t) => (Number.isFinite(t) ? seen.format(t) : "—");
const stamp = (t) => (Number.isFinite(t) ? new Date(t).toISOString() : null);
const sub = (id, str) => {
  $(id).textContent = str;
};
function tags(el, items, chosen, fn) {
  $(el).innerHTML = items
    .map(
      (text, i) =>
        '<button type="button" aria-pressed="' +
        (i === chosen) +
        '">' +
        esc(text) +
        "</button>",
    )
    .join("");
  const buttons = Array.from($(el).children);
  buttons.forEach(
    (b, i) =>
      (b.onclick = () => {
        fn(i);
        $(el).children[i]?.focus({ preventScroll: true });
      }),
  );
}
export async function start(id, m) {
  const data = await local("./weekends.json", m.weekends);
  const events = data.rows.events;
  if (id === "DS-01" || id === "DS-05") {
    const core = await import("./championship.mjs" + rev);
    if (id === "DS-01") return points(events, data, core);
    return queryLab(events, data, core.query);
  }
  if (id === "DS-02")
    return forecast(events, data, await import("./podium.mjs" + rev));
  const archive = await local("./conditions.json", m.conditions),
    tools = await import("./conditions.mjs" + rev);
  if (id === "DS-03") return teammates(events, data, archive, tools.comparison);
  return climate(events, data, archive, tools.weather);
}
function points(events, data, { standings, scales }) {
  const initial = () => ({
    year: 2025,
    round: 24,
    scale: 0,
    sprints: 1,
    fast: 0,
  });
  let p = initial(),
    panel = 0;
  const y = +qs.get("season"),
    r = +qs.get("round");
  if (events.some((e) => e.year === y && e.round === r))
    p = { ...p, year: y, round: r };
  function controlsView() {
    controls(
      select("year", "Season", numbers, p.year) +
        range(
          "round",
          "Through round",
          1,
          byYear(events, p.year).length,
          1,
          p.round,
        ) +
        select(
          "scale",
          "Grand Prix points",
          [
            "Standard · top 10",
            "Top 8 · 10–8–6",
            "Top 6 · 10–6–4",
            "Race wins · one each",
          ],
          p.scale,
        ) +
        select(
          "sprints",
          "Sprint points",
          ["Ignore", "Keep as awarded"],
          p.sprints,
        ) +
        select(
          "fast",
          "Fastest lap in the top 10",
          ["Follow that season", "No bonus", "Give one point"],
          p.fast,
        ),
      (key, v) => {
        p[key] = +v;
        if (key === "year") {
          p.round = byYear(events, p.year).length;
          redraw(controlsView);
        } else render();
      },
    );
    render();
  }
  function render() {
    const { table: rows, held, round } = standings(events, p),
      [a, b] = rows;
    const actual = rows.find((r) => r.actualRank === 1),
      tie = a.score === b.score;
    stats([
      ["Published", actual.code],
      ["Your leader", a.shared ? "Tied" : a.code],
      ["Lead", num(a.score - b.score) + " pts"],
    ]);
    let s = "";
    if (panel === 0) {
      const top = rows.slice(0, 7),
        max = Math.max(...top.flatMap((x) => [x.score, x.actual]), 1);
      s +=
        label(8, 18, "Your points", aqua) +
        label(202, 18, "Published", gold) +
        label(530, 18, "Rank change", ink, 15, "end");
      top.forEach((row, i) => {
        const y = 50 + i * 38;
        s +=
          label(5, y + 6, row.code, ink, 18) +
          rect(60, y - 9, (290 * row.score) / max, 10, aqua) +
          rect(60, y + 4, (290 * row.actual) / max, 6, gold) +
          label(368, y + 6, num(row.score), aqua, 16) +
          label(422, y + 6, num(row.actual), gold, 16) +
          label(
            526,
            y + 6,
            row.shared ? "Tie" : signed(row.actualRank - row.rank, 0),
            ink,
            17,
            "end",
          );
      });
      draw(
        "Top seven under your rules with published totals alongside. Full order in the results table.",
        svg(s, 300, 540),
      );
    } else {
      const traceRows = byYear(events, p.year)
        .slice(0, p.round)
        .map((e) => standings(events, { ...p, round: e.round }).table);
      const max = Math.max(1, a.score),
        x = (i) => 30 + (465 * i) / Math.max(1, p.round - 1),
        y = (n) => 255 - (196 * n) / max;
      s =
        label(12, 24, "Cumulative points", ink, 17) +
        line(30, 255, 495, 255) +
        line(30, 152, 495, 152) +
        label(30, 283, "R1") +
        label(505, 283, "R" + p.round, ink, 16, "end");
      [a, b].forEach((row, j) => {
        const color = j ? gold : aqua,
          path = traceRows.map((arr, i) => [
            x(i),
            y(arr.find((r) => r.code === row.code)?.score || 0),
          ]);
        s +=
          trace(path, color, 3) +
          dot(...path.at(-1), color, 5) +
          label(240 + 145 * j, 24, row.code + " " + row.score, color, 17);
      });
      draw(
        "Cumulative points for your leading pair through the selected round",
        svg(s, 300, 540),
      );
    }
    tags("directX", ["Standings", "Title fight"], panel, (i) => {
      panel = i;
      render();
    });
    const reason = !tie
      ? a.code +
        " leads " +
        b.code +
        " by " +
        num(a.score - b.score) +
        " points."
      : a.shared
        ? "The selected countback still leaves a tie."
        : a.places[0] !== b.places[0]
          ? a.code +
            " wins on countback with " +
            a.places[0] +
            " victories to " +
            b.places[0] +
            "."
          : a.code +
            " takes it on countback. Compare second places, then third places and so on.";
    feedback(
      round.venue +
        " · round " +
        p.round +
        " of " +
        p.year +
        ". Grand Prix awards from first down are " +
        scales[p.scale].join(", ") +
        ".",
      reason +
        " " +
        (a.code === actual.code
          ? "The published leader stays on top."
          : "The same finishes give a different leader."),
    );
    sub(
      "readX",
      a.code +
        " earned " +
        a.gps +
        " in Grands Prix, " +
        a.sprint +
        " from sprints and " +
        a.bonus +
        " in bonuses.",
    );
    cards(
      [
        "How a tie breaks",
        "First count race wins, then seconds, then thirds. If all finishes match, the 2026 rule also compares qualifying results. Earlier unresolved ties share a rank here.",
        dataTable(
          ["Driver", "Wins", "2nd", "3rd", "4th"],
          rows.slice(0, 3).map((r) => [r.code, ...r.places.slice(0, 4)]),
        ),
      ],
      [
        "What stayed the same?",
        "We keep the classified order after penalties. Disqualifications score zero. Sprints keep their recorded awards when enabled. From 2025 there was no fastest-lap bonus. " +
          (held.length
            ? "Frozen exceptions · " + held.join(", ")
            : "All selected awards reconcile to full points.") +
          " Teams could have raced differently under other rules.",
        "<p>" +
          raceLab(round, "title", "Open this race in Championship") +
          "</p>",
      ],
    );
    publish({
      id: "DS-01",
      kind: "Recorded standings and simulated awards",
      inputs: { ...p, awards: scales[p.scale] },
      source: data.credit,
      held,
      columns: [
        "Driver",
        "Published rank",
        "New rank",
        "Published pts",
        "New pts",
        "Rank gain",
        "GP",
        "Sprint",
        "Bonus",
        "Wins",
        "Shared rank",
      ],
      rows: rows.map((x) => [
        x.code,
        x.actualRank,
        x.rank,
        x.actual,
        x.score,
        x.actualRank - x.rank,
        x.gps,
        x.sprint,
        x.bonus,
        x.places[0],
        x.shared,
      ]),
    });
  }
  guide({
    ...prefix,
    trial:
      "In 2025 just two points separated the leaders. Award points to the top six only. Who wins if both drivers are tied?",
    button: "Try the 165-point tie",
    action: () => {
      p = { ...initial(), scale: 2 };
      panel = 0;
      controlsView();
    },
    reset: () => {
      p = initial();
      panel = 0;
      controlsView();
    },
    method:
      "Total = GP awards + selected sprint points + eligible fastest laps. The season option gives a bonus only in 2023 and 2024. The top six and top eight presets change only the GP scale. Points outside a standard schedule are frozen at their recorded value for that session. An unexplained cumulative adjustment stops the exercise. Only drivers on the published standings appear. Rank gain equals published position minus new position.",
    refs:
      f1refs(data) +
      " · " +
      link(
        "https://www.fia.com/system/files/documents/fia_2026_f1_regulations_-_section_a_general_regulatory_provisions_-_iss_01_-_2025-12-10_0.pdf#page=10",
        "FIA 2026 §A · scoring and tie breaks",
      ) +
      " · " +
      link(
        "https://www.formula1.com/en/latest/article/from-fastest-lap-to-increased-rookie-running-7-rule-changes-you-need-to-know.pgdSMDnDyv1aJUgtcKPp6",
        "2025 bonus change",
      ),
    next: link(slug("DS-05"), "Explore the original results"),
  });
  controlsView();
}

function queryLab(events, data, query) {
  const initial = () => ({
    year: 2025,
    kind: 0,
    venue: "",
    team: "",
    metric: 1,
    minimum: 1,
  });
  let p = initial(),
    limit = 0;
  const metricNames = [
    "Grand Prix points",
    "Wins",
    "Podium rate",
    "First in qualifying",
  ];
  const opts = (values, all) => [
    ["", all],
    ...[...new Set(values)].sort().map((v) => [v, v]),
  ];
  function settings() {
    const pool = events.filter((r) => !p.year || r.year === p.year);
    controls(
      select("metric", "What do you want to count?", metricNames, p.metric) +
        select("kind", "Group by", ["Driver", "Constructor"], p.kind) +
        select(
          "year",
          "Season",
          [[0, "All four seasons"], ...numbers],
          p.year,
        ) +
        select(
          "venue",
          "Circuit city",
          opts(
            pool.map((r) => r.venue),
            "Every city",
          ),
          p.venue,
        ) +
        select(
          "team",
          "Constructor",
          opts(
            pool.flatMap((r) => r.results.map((a) => a[1])),
            "All constructors",
          ),
          p.team,
        ) +
        range("minimum", "Minimum entries per group", 1, 24, 1, p.minimum),
      (key, v) => {
        p[key] = ["venue", "team"].includes(key) ? v : +v;
        if (key === "year") {
          p.venue = p.team = "";
          redraw(settings);
        } else render();
      },
    );
    render();
  }
  function render() {
    const rows = query(events, p),
      winner = rows[0],
      entries = rows.reduce((s, r) => s + r.n, 0);
    const count = limit ? 10 : 6,
      shown = rows.slice(0, count),
      unit = p.metric === 2 ? "%" : "",
      format = (n) => num(n) + unit;
    stats([
      ["Entries", entries],
      [p.kind ? "Teams" : "Drivers", rows.length],
      ["Highest", winner ? format(winner.value) : "—"],
    ]);
    let s =
      label(6, 20, metricNames[p.metric], ink, 18) +
      label(528, 20, String(p.year || "2023–26"), gold, 17, "end");
    const score = winner?.value || 1;
    shown.forEach((r, i) => {
      const y = 46 + (252 / count) * (i + 0.5),
        w = p.kind ? 272 : 373;
      const x = p.kind ? 165 : 64;
      s +=
        label(5, y + 4, r.key, ink, p.kind ? 14 : 17) +
        rect(x, y - 9, w, 15, "#22384d") +
        rect(
          x,
          y - 9,
          (w * r.value) / score,
          15,
          r.value === winner.value ? gold : aqua,
        ) +
        label(529, y + 4, format(r.value), ink, 17, "end");
    });
    if (!winner)
      s +=
        axis(270, 130, "No matching entries", gold, 23) +
        axis(270, 168, "Try a lower minimum or another city");
    draw(
      "Highest " +
        metricNames[p.metric] +
        " by " +
        (p.kind ? "constructor" : "driver") +
        ". See the full results below.",
      svg(s, 317, 540),
    );
    tags("directX", ["Top 6", "Top 10"], limit, (i) => {
      limit = i;
      render();
    });
    const tied = rows.filter((r) => r.value === winner?.value);
    feedback(
      "Each entry is one driver at one Grand Prix. The chart shows the highest values. The table and downloads include all matching groups.",
      !winner
        ? "No rows qualify. Reset to return to the 2025 win count."
        : !winner.value
          ? "No matching entry has a positive value for this measure."
          : (tied.length > 1
              ? tied.length + " groups tie at "
              : winner.key + " leads with ") +
            format(winner.value) +
            ". " +
            (winner.n < 5
              ? "The first row has fewer than five entries. Small samples can be misleading."
              : "Compare counts and rates before deciding who had a better year."),
    );
    sub(
      "readX",
      (p.venue || "All cities") +
        " · " +
        (p.team || "All constructors") +
        " · at least " +
        p.minimum +
        " per group",
    );
    cards(
      [
        "Can you find the champion?",
        "In 2025, count race wins, then switch to Grand Prix points. Open Points calculator to add sprints. Does the driver with the most wins also take the title?",
        "<p>" + link(slug("DS-01"), "Check the championship") + "</p>",
      ],
      [
        "Test a small sample",
        "Choose one city and compare podium rates. Raise the minimum number of entries to four. A perfect score after a single appearance can disappear from the chart.",
        "<p>" +
          link("./weekends.json", "Download the source rows · JSON") +
          "</p>",
      ],
    );
    publish({
      id: "DS-05",
      kind: "Recorded results, derived aggregates",
      source: data.credit,
      url: data.url,
      inputs: { ...p, measure: metricNames[p.metric] },
      columns: [
        p.kind ? "Team" : "Driver",
        "Entries",
        "GP points",
        "Wins",
        "Podiums",
        "Podium %",
        "Qualifying P1",
      ],
      rows: rows.map((x) => [
        x.key,
        x.n,
        x.points,
        x.wins,
        x.podiums,
        +((x.podiums * 100) / x.n).toFixed(3),
        x.poles,
      ]),
    });
  }
  guide({
    ...prefix,
    trial:
      "Which team put a car on the podium most often in 2025? Switch to a percentage to see how often each entry finished in the top three.",
    button: "Compare team podium rates",
    action: () => {
      p = { ...initial(), kind: 1, metric: 2 };
      settings();
    },
    reset: () => {
      p = initial();
      limit = 0;
      settings();
    },
    method:
      "Filter a maximum of 100 race records and 24 entries per race, group the eligible rows, apply a minimum group size, then rank descending. Equal values sort alphabetically. Podium % = 100 × top-three finishes / entries. Non-starts and retirements remain in the denominator. Team counts combine both cars. Grand Prix points include applicable fastest-lap points and exclude sprints. Qualifying P1 uses recorded qualifying order, before grid adjustments. Missing qualifying records add no P1. Constructor names follow each season.",
    refs: f1refs(data),
    next: link(slug("DS-02"), "Build a podium prediction"),
  });
  settings();
}
function forecast(events, data, core) {
  const rows = core.samples(events),
    model = core.train(rows),
    runs = {};
  const initial = () => ({ year: 2026, round: 1, driver: "NOR", boost: 0 });
  let p = initial(),
    panel = 0,
    reveal = false,
    pick = null;
  function settings() {
    const races = byYear(events, p.year);
    const list = rows.filter((r) => r.year === p.year && r.round === p.round);
    if (!list.some((r) => r.driver === p.driver)) p.driver = list[0].driver;
    controls(
      select(
        "year",
        "Evaluation season",
        [
          [2025, "2025 · validation"],
          [2026, "2026 · final test"],
        ],
        p.year,
      ) +
        select(
          "round",
          "Grand Prix",
          races.map((e) => [e.round, e.round + " · " + e.venue]),
          p.round,
        ) +
        select(
          "driver",
          "Pick a driver",
          list.map((r) => [r.driver, data.rows.drivers[r.driver]]),
          p.driver,
        ) +
        range(
          "boost",
          "Adjust the driver’s recent podium rate",
          -50,
          50,
          5,
          p.boost,
          " pp",
        ),
      (key, v) => {
        p[key] = key === "driver" ? v : +v;
        if (key === "boost") return render();
        if (key === "year") p.round = 1;
        p.boost = 0;
        reveal = false;
        pick = null;
        redraw(settings);
      },
    );
    render();
  }
  function render() {
    const run = (runs[p.year] ??= core.evaluate(rows, model, p.year));
    const field = run.results
      .filter((r) => r.round === p.round)
      .sort((a, b) => b.p - a.p);
    const chosen = field.find((r) => r.driver === p.driver);
    const x = [...chosen.x];
    x[0] = Math.max(0, Math.min(1, x[0] + p.boost / 100));
    const calc = core.predict(model, x);
    const band = run.bins[Math.min(4, Math.floor(chosen.p * 5))];
    stats([
      ["Model", percentage(chosen.p)],
      ["Your scenario", percentage(calc.p)],
      ["Constant guess", percentage(model.base)],
    ]);
    let s = "";
    if (panel === 0) {
      s =
        label(8, 19, "Estimated podium chance", aqua, 18) +
        label(
          530,
          19,
          reveal ? "Actual top 3" : "Before the race",
          gold,
          16,
          "end",
        );
      const top = field.slice(0, 7);
      if (!top.includes(chosen)) top[6] = chosen;
      top.forEach((r, i) => {
        const y = 49 + i * 36;
        s +=
          label(5, y + 6, r.driver, r === chosen ? gold : ink, 17) +
          rect(60, y - 9, 303, 14, "#213449") +
          rect(60, y - 9, 303 * r.p, 14, r === chosen ? gold : aqua) +
          label(380, y + 4, percentage(r.p), ink, 17);
        if (r === chosen)
          s += line(
            60 + 303 * calc.p,
            y - 13,
            60 + 303 * calc.p,
            y + 10,
            "#ffffff",
            3,
          );
        if (reveal)
          s += label(
            523,
            y + 5,
            r.y ? "Yes" : "No",
            r.y ? gold : ink,
            17,
            "end",
          );
      });
    } else if (panel === 1) {
      s =
        label(12, 20, "Actual podium rate", ink, 16) +
        label(525, 20, "Perfect agreement", gold, 15, "end") +
        line(56, 240, 505, 40, gold, 1.6);
      for (const t of [0, 0.25, 0.5, 0.75, 1]) {
        const left = 56 + 449 * t,
          y = 240 - 200 * t;
        s +=
          line(56, y, 505, y, grid) +
          label(48, y + 4, percentage(t), ink, 14, "end") +
          axis(left, 262, percentage(t), ink, 14);
      }
      for (const b of run.bins)
        if (b.n) {
          const x = 56 + 449 * b.forecast;
          s +=
            line(
              x,
              240 - 200 * b.bounds[0],
              x,
              240 - 200 * b.bounds[1],
              ink,
              2,
            ) + dot(x, 240 - 200 * b.observed, b === band ? gold : aqua, 6);
        }
      s += axis(285, 289, "Average prediction per group", ink, 16);
    } else {
      s =
        label(6, 23, "What moves this estimate?", ink, 19) +
        line(270, 41, 270, 260, grid);
      ["Driver podiums", "Team podiums", "Driver top 10s"].forEach(
        (name, i) => {
          const y = 59 + i * 73,
            v = calc.effects[i],
            w = Math.min(244, Math.abs(v) * 64);
          s +=
            label(5, y, name + " · " + percentage(x[i]), ink, 16) +
            label(519, y, signed(v, 2), ink, 16, "end") +
            rect(v < 0 ? 270 - w : 270, y + 11, w, 14, v < 0 ? gold : aqua);
        },
      );
      s +=
        label(6, 286, "Lower odds", gold, 16) +
        label(525, 286, "Higher odds", aqua, 16, "end");
    }
    draw(
      [
        "Leading forecasts and selected driver",
        "Calibration by probability range",
        "Signed model contributions in log odds",
      ][panel],
      svg(s, 304, 540),
    );
    tags("directX", ["Drivers", "Accuracy", "Why this pick?"], panel, (i) => {
      panel = i;
      render();
    });
    feedback(
      [
        "Gold marks your driver. The white tick moves when you change recent form. Give the driver a better or worse podium record, in percentage points.",
        "Each dot groups similar forecasts. Close to the diagonal means the predicted and actual rates match. Vertical bars show approximate uncertainty.",
        "Each bar adds to or subtracts from the starting log odds. The longer the bar, the bigger the effect in this model. These features overlap.",
      ][panel],
      (p.boost
        ? "You changed one input from " +
          percentage(chosen.x[0]) +
          " to " +
          percentage(x[0]) +
          ". The original test score stays fixed. "
        : "") +
        (reveal
          ? chosen.driver +
            (chosen.y
              ? " did finish on the podium."
              : " finished outside the podium.") +
            " One race cannot tell you if the model is good. Check Accuracy."
          : "Would you pick " +
            chosen.driver +
            " to finish in the top three? Make your call below the chart."),
    );
    $("readX").innerHTML = reveal
      ? esc(
          (pick === !!chosen.y ? "Correct. " : "Try another race. ") +
            "Top three · " +
            field
              .filter((r) => r.y)
              .map((r) => r.driver)
              .join(" · "),
        ) +
        " " +
        action("hideResult", "Pick again")
      : "<span>Will " +
        esc(chosen.driver) +
        ' make the podium?</span> <div class="vButtons">' +
        action("yesResult", "Yes") +
        action("noResult", "No") +
        "</div>";
    function choose(v) {
      pick = v;
      reveal = v !== null;
      render();
      $(reveal ? "hideResult" : "yesResult").focus({ preventScroll: true });
    }
    if (reveal) $("hideResult").onclick = () => choose(null);
    else {
      $("yesResult").onclick = () => choose(true);
      $("noResult").onclick = () => choose(false);
    }
    const card =
      band.n +
      " similar forecasts in " +
      p.year +
      " averaged " +
      percentage(band.forecast) +
      ". The actual podium rate was " +
      percentage(band.observed) +
      " (approximate 95% range " +
      band.bounds.map(percentage).join(" to ") +
      ").";
    cards(
      [
        "How good is the model?",
        "Lower Brier scores mean smaller squared probability errors. Across " +
          run.n +
          " entries in " +
          p.year +
          ", the model scored " +
          num(run.brier, 4) +
          " against " +
          num(run.baseline, 4) +
          " for the constant guess. Binary log loss was " +
          num(run.logLoss, 4) +
          ". " +
          card,
        dataTable(
          ["Model range", "Entries", "Forecast", "Observed"],
          run.bins.map((b, i) => [
            i * 20 + "–" + (i + 1) * 20 + "%",
            b.n,
            percentage(b.forecast),
            percentage(b.observed),
          ]),
        ),
      ],
      [
        "What did it know?",
        chosen.driver +
          " · " +
          chosen.team +
          " · " +
          chosen.date +
          ". Form uses " +
          chosen.history +
          " prior driver entries and " +
          chosen.teamHistory +
          " team entries. Latest race available was " +
          chosen.asOf +
          ". We fit the model to " +
          model.n +
          " entries in 2023–24 and freeze its weights. Past form updates after each completed race. 2025 is for validation and 2026 is the test." +
          (chosen.history < 5
            ? " Short driver history makes this estimate especially uncertain."
            : ""),
        dataTable(
          ["Feature", "Before race", "Scenario", "Log odds"],
          ["Driver podium rate", "Team podium rate", "Driver top 10"].map(
            (s, j) => [
              s,
              percentage(chosen.x[j]),
              percentage(x[j]),
              signed(calc.effects[j], 3),
            ],
          ),
        ) +
          "<p>" +
          link("./weekends.json", "Download training and test data") +
          "</p>",
      ],
    );
    publish(
      {
        id: "DS-02",
        kind: "Retrospective estimates with recorded labels",
        source: data.credit,
        inputs: { ...p, adjusted: x[0] },
        model,
        bins: run.bins,
        brier: run.brier,
        baseline: run.baseline,
        logLoss: run.logLoss,
        scenario: calc,
        columns: [
          "Date",
          "Driver",
          "Prior race",
          "Forecast",
          "Actual podium",
          "Prior driver podium",
          "Prior team podium",
          "Prior top 10",
        ],
        rows: field.map((r) => [r.date, r.driver, r.asOf, r.p, r.y, ...r.x]),
      },
      field.map((r) => [
        r.date,
        r.driver,
        r.asOf,
        percentage(r.p),
        reveal ? (r.y ? "Yes" : "No") : "Hidden",
        ...r.x.map(percentage),
      ]),
    );
  }
  guide({
    trial:
      "Pick a driver. Guess yes or no under the chart, then try changing their form. A 30% estimate means about three in ten similar entries.",
    button: "Improve recent form",
    action: () => {
      p.boost = p.boost === 25 ? 0 : 25;
      panel = 2;
      settings();
    },
    reset: () => {
      p = initial();
      reveal = false;
      panel = 0;
      pick = null;
      settings();
    },
    book: "podium",
    method:
      "We fit a binary logistic regression in the browser. Probability = 1 / (1 + exp(−z)), where z is an intercept plus three weighted standardized rates. Add two prior entries at rates 15%, 15% and 50% to stabilize short histories. Keep the previous five driver entries and ten team entries. Holdout performance uses original forecasts. Exports include outcomes. Entries are taken from final lists, so this is a retrospective exercise. No current grid or finish enters the predictors. Independent probabilities need not sum to three. Brier = mean squared error. Wilson intervals describe grouped outcomes, assuming independent entries, which shared races can violate.",
    refs:
      f1refs(data) +
      " · " +
      link(
        "https://scikit-learn.org/stable/modules/calibration.html",
        "Probability calibration",
      ),
    next: link(slug("DS-03"), "Compare two drivers on similar laps"),
  });
  settings();
}

const meeting = (events, e) =>
  events.find((v) => v.year === 2025 && v.round === e.round);
const venuePicker = (event) =>
  select(
    "event",
    "2025 race",
    ["Melbourne · Australia", "Sakhir · Bahrain"],
    event,
  );
function teammates(events, data, archive, comparison) {
  const initial = () => ({ event: 0, pair: 0, ageGap: 2, window: 57, flip: 0 });
  let p = initial(),
    choice = 0;
  if (qs.get("session") === "10014") p.event = 1;
  function settings() {
    const e = archive.events[p.event];
    controls(
      venuePicker(p.event) +
        select(
          "pair",
          "Teammates",
          e.pairs.map((row) => row.join(" vs ")),
          p.pair,
        ) +
        range(
          "ageGap",
          "Max tire age difference",
          0,
          10,
          1,
          p.ageGap,
          " laps",
        ) +
        range("window", "Compare up to lap", 2, 57, 1, p.window),
      (k, v) => {
        p[k] = +v;
        if (k === "event") redraw(settings);
        else render();
      },
    );
    render();
  }
  function render() {
    const e = archive.events[p.event],
      race = meeting(events, e);
    const {
      pairs,
      one,
      two,
      n,
      pace,
      mad,
      qual,
      start,
      bounds,
      excluded,
      team,
    } = comparison(e, race, p);
    const fmt = (v) => signed(v, 3, " s");
    stats([
      ["Matched laps", n],
      ["Median gap", fmt(pace)],
      ["Qualifying", fmt(qual?.delta)],
    ]);
    const scale = Math.max(0.15, ...pairs.map((r) => Math.abs(r.delta)));
    const x = (lap) => 30 + (480 * (lap - 2)) / 55;
    const col = (r) => (r.delta <= 0 ? aqua : gold);
    let s =
      label(8, 20, one + " faster", aqua, 17) +
      label(530, 20, fmt(-scale), aqua, 16, "end") +
      line(20, 143, 520, 143, ink, 1.5) +
      label(8, 272, two + " faster", gold, 17) +
      label(530, 272, fmt(scale), gold, 16, "end");
    for (let i = 2; i <= p.window; i++) s += dot(x(i), 143, grid, 2.5);
    pairs.forEach((r) => {
      const h = (101 * r.delta) / scale;
      s += rect(
        x(r.lap) - 3.3,
        Math.min(143, 143 + h),
        6.6,
        Math.max(1, Math.abs(h)),
        col(r),
        1,
      );
    });
    if (n) {
      choice = Math.min(n - 1, choice);
      const current = pairs[choice],
        v = x(current.lap);
      s +=
        line(v, 30, v, 250, ink, 1.4) +
        dot(v, 143 + (101 * current.delta) / scale, ink, 5);
      sub(
        "readX",
        "Lap " +
          current.lap +
          " · " +
          current.a.tire.toLowerCase() +
          " · " +
          one +
          " " +
          num(current.a.seconds, 3) +
          " s vs " +
          two +
          " " +
          num(current.b.seconds, 3) +
          " s · " +
          fmt(current.delta),
      );
    } else {
      s += axis(270, 117, "No comparable laps yet", ink, 22);
      sub("readX", "Try a later lap or a larger tire age difference.");
    }
    for (let i = 10; i <= 50; i += 10) s += axis(x(i), 302, "L" + i, ink, 15);
    draw(
      "Paired lap gaps. Above the middle favors " +
        one +
        " and below favors " +
        two +
        ". Select a bar to inspect a lap.",
      svg(s, 320, 540),
    );
    $("diagramX").onclick = null;
    if (n > 1)
      clickTime(
        $("diagramX"),
        pairs.map((r) => r.lap),
        (i) => {
          choice = i;
          render();
        },
        x(pairs[0].lap) / 540,
        x(pairs.at(-1).lap) / 540,
      );
    $("directX").innerHTML =
      action("earlierPair", "Earlier lap") +
      action("laterPair", "Later lap") +
      action("swapPair", "Swap drivers");
    $("earlierPair").disabled = !n || choice <= 0;
    $("laterPair").disabled = !n || choice >= n - 1;
    for (const [id, step] of [
      ["earlierPair", -1],
      ["laterPair", 1],
      ["swapPair", 0],
    ])
      $(id).onclick = () => {
        if (!step) p.flip = 1 - p.flip;
        else choice += step;
        render();
        ($(id).disabled
          ? $(step > 0 ? "earlierPair" : "laterPair")
          : $(id)
        ).focus({ preventScroll: true });
      };
    const verdict = n
      ? pace === 0
        ? "The median gap is zero."
        : (pace < 0 ? one : two) +
          " was quicker by " +
          num(Math.abs(pace), 3) +
          " s on the median matched lap."
      : "No estimate is available.";
    feedback(
      team +
        " · " +
        one +
        " minus " +
        two +
        " in seconds. Tap a bar for the lap times. Gray dots are unmatched laps.",
      verdict +
        " " +
        (n < 6
          ? "Small sample. Below six pairs the range stays hidden."
          : "The middle 95% of resampled medians runs from " +
            fmt(bounds[0]) +
            " to " +
            fmt(bounds[1]) +
            ". " +
            (bounds[0] <= 0 && bounds[1] >= 0
              ? "That includes zero."
              : "Traffic and setup may still explain the gap.")),
    );
    const starts = start.map((v) => signed(v, 0));
    cards(
      [
        "Where the other laps went",
        "We checked " +
          (p.window - 1) +
          " laps after the start. Each rejection is counted once. Both cars need the same compound, matching fresh or used status, similar tire ages, matching rain and track temperature within 1 °C.",
        dataTable(
          ["First rejection", "Laps"],
          [
            ["Missing data", excluded.missing],
            ["Timing, pits or flags", excluded.timing],
            ["Weather or missing sample", excluded.conditions],
            ["Tire mismatch", excluded.tires],
          ],
        ),
      ],
      [
        "Start, qualifying and consistency",
        "Grid position minus position after lap one gives places gained. A smaller median absolute deviation (MAD) means more similar times on the matched laps. A dash means missing data. " +
          (qual
            ? "The qualifying gap is from " +
              qual.segment +
              ", their last common segment."
            : "No common qualifying time is available."),
        dataTable(
          ["Driver", "Places gained", "MAD, s"],
          [one, two].map((d, i) => [
            d,
            starts[i],
            n >= 2 ? num(mad[i], 3) : "—",
          ]),
        ) +
          "<p>" +
          raceLab(race, "dna", "Check this weekend in Driver DNA") +
          "</p>",
      ],
    );
    publish({
      id: "DS-03",
      kind: "Matched observations, derived summaries and resampling interval",
      inputs: { ...p },
      source: [data.credit, archive.credit],
      session: race.session,
      drivers: [one, two],
      pace,
      mad: n >= 2 ? mad : [null, null],
      qual,
      start,
      excluded,
      bounds,
      columns: [
        "Lap",
        one + " s",
        two + " s",
        "Gap s",
        "Compound",
        "Age A",
        "Age B",
        "Track A °C",
        "Track B °C",
        "Rain",
        "Fresh",
      ],
      rows: pairs.map((r) => [
        r.lap,
        r.a.seconds,
        r.b.seconds,
        r.delta,
        r.a.tire,
        r.a.age,
        r.b.age,
        r.a.track,
        r.b.track,
        r.a.rain,
        r.a.fresh,
      ]),
    });
  }
  guide({
    ...prefix,
    trial:
      "Who was quicker on similar tires? Start with a few laps, then widen the window. Look for a gap that changes sign.",
    button: "Use only the opening 10 laps",
    action: () => {
      p.window = p.window === 10 ? 57 : 10;
      choice = 0;
      settings();
    },
    reset: () => {
      p = initial();
      choice = 0;
      settings();
    },
    method:
      "Match equal numbered race laps. Exclude inaccurate, deleted, flagged or pit laps and samples outside the lap. Compute median(A − B) and MAD = median of absolute differences from each driver’s own median. Resample the paired gaps 1,000 times with replacement using seed 1848. The central 95% is descriptive. Consecutive laps are dependent. Unknown fuel, damage, tire management and traffic prevent causal driver rankings. Grid to lap one includes the entire first lap.",
    refs: f1refs(data) + " · " + tiRefs(archive),
    next: link(slug("DS-04"), "See what the weather was doing"),
  });
  settings();
}

function climate(events, data, archive, weather) {
  const initial = () => ({
    event: 0,
    driver: "NOR",
    field: 0,
    lap: 44,
    us: 0,
    clean: 0,
  });
  let p = initial();
  let interval = null;
  const stop = () => {
    clearInterval(interval);
    interval = null;
    if ($("lapPlayX")) sub("lapPlayX", "Play laps");
  };
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop();
  });
  window.addEventListener("pagehide", stop);
  const channels = [
    "Track temperature",
    "Air temperature",
    "Wind speed",
    "Rain at station",
  ];
  function settings() {
    const e = archive.events[p.event];
    stop();
    const keys = Object.keys(e.drivers);
    if (!keys.includes(p.driver)) p.driver = keys[0];
    const max = e.drivers[p.driver].samples.length;
    p.lap = Math.min(p.lap, max);
    controls(
      venuePicker(p.event) +
        select(
          "driver",
          "Driver",
          keys.map((k) => [k, data.rows.drivers[k]]),
          p.driver,
        ) +
        select("field", "Weather channel", channels, p.field) +
        range("lap", "Inspect lap", 1, max, 1, p.lap) +
        select(
          "clean",
          "Lap times",
          ["All timed laps", "Remove pit and flagged laps"],
          p.clean,
        ) +
        select(
          "us",
          "Display units",
          ["Metric · °C, m/s", "US · °F, mph"],
          p.us,
        ),
      (k, v) => {
        stop();
        p[k] = k === "driver" ? v : +v;
        if (k === "event" || k === "driver") redraw(settings);
        else render();
      },
    );
    render();
  }
  function render() {
    const e = archive.events[p.event],
      race = meeting(events, e),
      driver = e.drivers[p.driver];
    const a = weather(driver.samples),
      row = a[p.lap - 1],
      n = a.length;
    const unit =
      p.field === 3
        ? ""
        : p.field === 2
          ? p.us
            ? " mph"
            : " m/s"
          : p.us
            ? " °F"
            : " °C";
    function value(r) {
      const v = r[["track", "air", "wind", "rain"][p.field]];
      if (v === null) return null;
      return p.field === 3
        ? +v
        : !p.us
          ? v
          : p.field === 2
            ? v * 2.236936292
            : v * 1.8 + 32;
    }
    const fmt = (v) =>
      v === null ? "—" : p.field === 3 ? (v ? "Rain" : "Dry") : num(v) + unit;
    const pace = (r) => (p.clean && r.flag ? null : r.seconds);
    const covered = a.filter((r) => value(r) !== null).length;
    stats([
      ["Lap " + row.lap, pace(row) === null ? "—" : num(pace(row), 3) + " s"],
      [channels[p.field], fmt(value(row))],
      ["Tire", String(row.tire || "—").toLowerCase()],
    ]);
    const x = (i) => 64 + (451 * i) / (n - 1);
    let s = "";
    for (let i = 0; i < n; i++) {
      const r = a[i],
        w = 451 / (n - 1);
      if (r.rain) s += rect(x(i) - w / 2, 30, w, 214, "#254869", 0);
      s += rect(
        x(i) - w / 2,
        251,
        w - 0.55,
        12,
        { INTERMEDIATE: "#54db94", HARD: ink, SOFT: red, MEDIUM: gold }[
          r.tire
        ] || grid,
        1,
      );
    }
    function plot(points, y, caption, c, fmt, binary = false) {
      const data = points.filter(Number.isFinite);
      if (!data.length) {
        s += label(64, y + 42, "No valid samples", gold);
        return;
      }
      let lo = Math.min(...data),
        hi = Math.max(...data);
      // A dry session is a constant zero, not the midpoint of an
      // autoscaled numeric axis. Keep the same yes/no scale across events.
      if (binary) {
        lo = 0;
        hi = 1;
      } else if (lo === hi) {
        lo -= 0.5;
        hi += 0.5;
      }
      const Y = (v) => y + (76 * (hi - v)) / (hi - lo);
      s +=
        label(63, y - 10, caption, c, 16) +
        label(51, y + 6, fmt(hi), ink, 14, "end") +
        label(51, y + 80, fmt(lo), ink, 14, "end") +
        line(60, y, 519, y) +
        line(60, y + 76, 519, y + 76);
      s += trace(
        points.map((v, i) => (v === null ? null : [x(i), Y(v)])),
        c,
        2,
      );
      points.forEach((v, i) => {
        if (v !== null) s += dot(x(i), Y(v), c, i === p.lap - 1 ? 5 : 1.6);
      });
    }
    plot(
      a.map(value),
      36,
      channels[p.field] + unit,
      aqua,
      (v) => (p.field === 3 ? (v > 0.5 ? "Yes" : "No") : num(v)),
      p.field === 3,
    );
    plot(a.map(pace), 153, "Lap time · seconds", gold, (v) => num(v, 0));
    s +=
      line(x(p.lap - 1), 28, x(p.lap - 1), 270, "#ffffff", 1.8) +
      label(6, 263, "Tires", ink, 14);
    for (let j = 1; j <= n; j += 9) s += axis(x(j - 1), 289, "L" + j, ink, 14);
    draw(
      "Weather and lap times by lap number. Blue shading marks reported rain. Bottom stripe shows compound.",
      svg(s, 303, 540),
    );
    const move = (i, playing = false) => {
      if (!playing) stop();
      p.lap = i + 1;
      $("lap").value = p.lap;
      $("lap").parentElement.querySelector("output").textContent = p.lap;
      render();
    };
    clickTime(
      $("diagramX"),
      a.map((r) => r.lap),
      move,
      64 / 540,
      515 / 540,
    );
    if (!$("lapPlayX"))
      $("directX").innerHTML =
        action("lapPlayX", "Play laps") +
        action("tireX", "Next tire change") +
        action("rainX", "Next rain report");
    $("lapPlayX").onclick = () => {
      if (interval !== null) return stop();
      if (p.lap === n) move(0);
      sub("lapPlayX", "Pause");
      interval = setInterval(() => {
        move(p.lap, true);
        if (p.lap >= n) stop();
      }, 1000);
    };
    const changes = new Map([
      ["tireX", a.filter((r, i) => i && r.tire !== a[i - 1].tire)],
      ["rainX", a.filter((r) => r.rain)],
    ]);
    for (const [id, items] of changes) {
      $(id).disabled = !items.length;
      $(id).onclick = () => {
        move((items.find((r) => r.lap > p.lap) || items[0]).lap - 1);
        $(id).focus({ preventScroll: true });
      };
    }
    const rain =
      row.rain === null
        ? "No valid report"
        : row.rain
          ? "Rain reported"
          : "Dry at station";
    sub(
      "readX",
      rain +
        " · " +
        (row.valid ? time(row.at) + " UTC" : "Weather unavailable") +
        " · tire age " +
        (row.age ?? "—") +
        " laps" +
        (row.flag ? " · " + row.flag : ""),
    );
    feedback(
      "Tap a lap or move the slider. Blue shading means rain. Tire stripe colors are green for intermediate, white for hard, yellow for medium and coral for soft.",
      !row.valid
        ? "The archive has no observation inside this timed lap. We leave a gap instead of copying the previous report."
        : row.flag
          ? "This lap includes a pit stop, a track flag or a timing issue. Try removing flagged laps before comparing pace."
          : row.rain
            ? "The station reported rain. Track conditions can differ by corner. Check the tire stripe before explaining a change in pace."
            : "Dry at the sensor does not guarantee a dry circuit. Compare the lap time to the previous lap and look for other changes.",
    );
    cards(
      [
        covered + " of " + n + " laps with this channel",
        "Trackside session readings only. Times below are UTC, reconstructed using the session clock. A single station cannot describe every corner. Exports stay in °C and m/s.",
        dataTable(
          ["Lap " + p.lap, "UTC"],
          [
            ["Started", time(row.start)],
            ["Weather", row.valid ? time(row.at) : "—"],
            ["Finished", row.seconds ? time(row.start + row.ms) : "—"],
          ],
        ) +
          "<p>" +
          raceLab(race, "heat", "Open the lap heatmap") +
          "</p>",
      ],
      [
        "Follow the changes",
        "The table lists first use and compound changes. Rain, traffic, pit stops and neutralized laps can move together. The chart cannot isolate their effects.",
        dataTable(
          ["Lap", "New compound", "Rain"],
          [a[0], ...changes.get("tireX")].map((r) => [
            r.lap,
            r.tire,
            r.rain === null ? "—" : r.rain ? "Yes" : "No",
          ]),
        ),
      ],
    );
    publish({
      id: "DS-04",
      kind: "Recorded trackside observations and reconstructed UTC",
      source: archive.credit,
      revision: archive.revision,
      digest: driver.digest,
      inputs: { ...p },
      session: race.session,
      columns: [
        "Lap",
        "Start UTC",
        "Station UTC",
        "Time s",
        "Compound",
        "Age",
        "Track °C",
        "Air °C",
        "Wind m/s",
        "Direction °",
        "Rain",
        "Exclusion",
      ],
      rows: a.map((r) => [
        r.lap,
        stamp(r.start),
        r.valid ? stamp(r.at) : null,
        pace(r),
        r.tire,
        r.age,
        r.track,
        r.air,
        r.wind,
        r.direction,
        r.rain,
        r.flag,
      ]),
    });
  }
  guide({
    ...prefix,
    trial:
      "Did the team change tires as soon as rain arrived? Jump to the next compound change. Then see which laps included a pit stop.",
    button: "Inspect the Melbourne shower",
    action: () => {
      p = { ...initial(), field: 3, lap: 47 };
      settings();
    },
    reset: () => {
      p = initial();
      settings();
    },
    method:
      "Time of station sample = UTC lap start + (session weather time − session lap start). We require a timed lap with start ≤ sample < end. Earlier readings, even if repeated in the source, leave a blank. The timing precision of the reconstructed clock does not imply station readings every millisecond. Rain is a yes or no report. These are archived trackside records, with no regional interpolation. Wind direction in the table is in degrees.",
    refs:
      tiRefs(archive) +
      " · " +
      link("./conditions.json", "Selected samples and source digests"),
    next: link(slug("DS-03"), "Try the teammate comparison"),
  });
  settings();
}
