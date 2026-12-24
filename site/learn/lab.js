"use strict";
const rules = {
  2025: [
    20,
    15,
    "DRS opened the rear flap in designated zones under eligibility rules.",
  ],
  2026: [
    22,
    16,
    "Active Aero changes wing settings between Corner and Straight modes. Overtake Mode gives eligible following cars extra electrical deployment. Boost uses available energy. Recharge replenishes it.",
  ],
};
function score(year, type, p) {
  if (
    !Object.hasOwn(rules, year) ||
    !["race", "sprint"].includes(type) ||
    !Number.isInteger(p) ||
    p < 1 ||
    p > rules[year][0]
  )
    return null;
  return (
    (type === "race"
      ? [25, 18, 15, 12, 10, 8, 6, 4, 2, 1]
      : [8, 7, 6, 5, 4, 3, 2, 1])[p - 1] || 0
  );
}
function pace(age, soft) {
  return soft ? 90 + 0.12 * age : 91 + 0.04 * age;
}
function swing(turns, gain, traffic) {
  return turns * gain - traffic - 1.5;
}
function restore(input, ids) {
  const v = Array.isArray(input) ? { v: 1, done: input } : input;
  return {
    v: 1,
    done:
      v?.v === 1 && Array.isArray(v.done)
        ? [...new Set(v.done.filter((id) => ids.includes(id)))]
        : [],
    last: v?.v === 1 && ids.includes(v.last) ? v.last : null,
  };
}
const terms = {
  Lap: ["One trip around the circuit.", "first-race"],
  Grid: ["Starting order after penalties.", "weekend"],
  Stint: ["Consecutive laps on the same set of tyres.", "tyres"],
  Gap: ["Time behind the leader at a timing point.", "timing"],
  Interval: ["Time to the car immediately ahead.", "timing"],
  Sector: ["One of three timed sections of a lap.", "track"],
  Apex: ["Inside point targeted through a corner.", "track"],
  DRS: [
    "Drag Reduction System. Movable rear flap used in the 2011–2025 era.",
    "car",
  ],
  Recharge: ["Recovery of electrical energy for later use.", "car"],
  RPM: ["Engine revolutions per minute.", "telemetry"],
  "Pit lane": ["Separate route for service at a controlled speed.", "strategy"],
  VSC: [
    "Virtual safety car. Drivers slow to prescribed times without grouping behind a car.",
    "flags",
  ],
  Degradation: ["Loss of tyre performance over a run.", "tyres"],
  Undercut: ["Pit before a rival to gain time on fresher rubber.", "strategy"],
  Overcut: ["Stay out longer to gain time before stopping.", "strategy"],
};
const matches = (query, text) =>
  text.toLowerCase().includes(query.trim().toLowerCase());
if (typeof module !== "undefined")
  module.exports = { score, restore, pace, swing, matches, rules, terms };
else
  start().catch(() => {
    document.querySelector("main").textContent =
      "This chapter could not load. Check your connection and reload.";
  });
async function start() {
  const $ = (id) => document.getElementById(id);
  const el = (tag, ...kids) => {
    const x = document.createElement(tag);
    x.append(...kids);
    return x;
  };
  const div = (cls, ...kids) =>
    Object.assign(el("div", ...kids), { className: cls });
  const link = (url, ...kids) => Object.assign(el("a", ...kids), { href: url });
  const btn = (name, fn) => Object.assign(el("button", name), { onclick: fn });
  const p = (...s) => el("p", ...s),
    b = (s) => el("strong", s);
  function icon(name) {
    const i = el("i");
    i.setAttribute("aria-hidden", "true");
    i.style.maskImage =
      "url(" +
      new URL("../assets/evolution/icons/" + name + ".svg", document.baseURI) +
      ")";
    return i;
  }
  const fold = (name, ...kids) => el("details", el("summary", name), ...kids);
  const field = (name, x) => el("label", name, x);
  function select(values) {
    const x = el("select");
    for (const [k, v] of Object.entries(values)) x.add(new Option(v, k));
    return x;
  }
  const choose = (arr) => select(Object.fromEntries(arr.map((x) => [x, x])));
  const range = (min, max, value, step = 1) =>
    Object.assign(el("input"), { type: "range", min, max, step, value });
  const status = () => {
    const x = div("read");
    x.setAttribute("role", "status");
    return x;
  };
  function svg(tag, attrs) {
    const x = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [k, v] of Object.entries(attrs)) x.setAttribute(k, v);
    return x;
  }
  function lcd(n) {
    const v = String(n),
      display = svg("svg", {
        viewBox: "0 0 " + v.length * 22 + " 35",
        "aria-hidden": "true",
        class: "digits",
        width: v.length * 26,
      });
    [...v].forEach((c, i) =>
      [
        "M4 2H16",
        "M18 4V15",
        "M18 19V30",
        "M4 32H16",
        "M2 19V30",
        "M2 4V15",
        "M4 17H16",
      ].forEach((d, j) =>
        display.append(
          svg("path", {
            transform: "translate(" + 22 * i + " 0)",
            d,
            opacity: [
              "012356789",
              "01234789",
              "013456789",
              "0235689",
              "0268",
              "045689",
              "2345689",
            ][j].includes(c)
              ? 1
              : 0.09,
          }),
        ),
      ),
    );
    return div("lcd", display, div("sr", v));
  }
  const get = async (url) => {
    const r = await fetch(url);
    if (!r.ok) throw Error();
    return r.json();
  };
  const chapter = document.documentElement.dataset.chapter,
    main = $("content"),
    course = await get("course.json"),
    ids = course.map((x) => x.slug);
  document.querySelector(".skip").href =
    location.href.split("#")[0] + "#content";
  const key = "ri-course",
    report = $("status");
  let data = null,
    simple = RaceGuide.beginner();
  try {
    data = JSON.parse(localStorage.getItem(key));
  } catch {}
  const progress = restore(data, ids);
  function save() {
    try {
      localStorage.setItem(key, JSON.stringify(progress));
    } catch {
      report.textContent =
        "Storage unavailable. Progress lasts for this page only.";
    }
  }
  function toggle() {
    document.documentElement.classList.toggle("simple", simple);
    $("mode").setAttribute("aria-pressed", String(simple));
  }
  toggle();
  $("mode").onclick = () => {
    simple = !simple;
    toggle();
    try {
      localStorage.setItem("ri-reading-v1", simple ? "simple" : "expert");
    } catch {
      report.textContent = "Preference applies to this page only.";
    }
  };
  $("reset").onclick = () => {
    if (
      confirm("Clear lesson progress and reading preference on this device?")
    ) {
      try {
        localStorage.removeItem(key);
        localStorage.removeItem("ri-reading-v1");
      } catch {}
      location.reload();
    }
  };
  $("print").onclick = () => window.print();
  const lesson = course.find((x) => x.slug === chapter),
    index = ids.indexOf(chapter);
  const box = div("bench"),
    out = status();
  main.replaceChildren();
  if (!chapter || chapter === "glossary") {
    const hero = div(
      "intro",
      div(
        "",
        div("eyebrow", "THE RACE, DECODED."),
        el("h1", chapter ? "Race glossary" : "F1 Explained"),
        p(
          chapter
            ? "Print this guide or choose a term to try it."
            : "Read the gap. Call a stop. See how the race played out.",
        ),
      ),
    );
    if (!chapter) {
      const next =
        course.find(
          (x) => x.slug === progress.last && !progress.done.includes(x.slug),
        ) || course.find((x) => !progress.done.includes(x.slug));
      hero.append(
        div(
          "start",
          div("eyebrow", progress.done.length + " / 11 REVIEWED"),
          link(
            (next?.slug || "first-race") + "/",
            next?.title || "Revisit the start",
            " →",
          ),
          link("watch-along/", icon("replay"), "Watch along"),
        ),
      );
    }
    main.append(hero);
    const list = div("list"),
      rows = [];
    if (chapter) {
      for (const [name, [description, slug]] of Object.entries(terms).sort()) {
        const item = link(slug + "/", b(name), el("span", description));
        list.append(item);
        rows.push([item, name + " " + description]);
      }
    } else
      course.forEach((l, i) => {
        const item = link(
          l.slug + "/",
          div("num", String(i + 1).padStart(2, "0"), icon(l.icon)),
          div("", b(l.title), div("sub", l.hook)),
          div(
            "eta",
            progress.done.includes(l.slug)
              ? "Reviewed"
              : l.level + " · " + l.estimatedMinutes + " min",
          ),
        );
        list.append(item);
        rows.push([
          item,
          [l.title, l.hook, l.summary, ...l.relatedTerms].join(" "),
        ]);
      });
    const input = Object.assign(el("input"), {
        type: "search",
        placeholder: "Search by topic or term",
      }),
      empty = p("No matches. Try “gap” or “tyres”.");
    empty.hidden = true;
    input.oninput = () => {
      let n = 0;
      for (const [item, text] of rows) {
        item.hidden = !matches(input.value, text);
        if (!item.hidden) n++;
      }
      empty.hidden = n !== 0;
    };
    main.append(field("Search", input), empty, list);
    return;
  }
  const sources = {
    sport: [
      "Championship scoring",
      "https://www.formula1.com/en/latest/article/the-beginners-guide-to-the-f1-drivers-championship.53MjXJzTDxQnfxfoCLnxNZ",
    ],
    weekend: [
      "Weekend formats",
      "https://www.formula1.com/en/latest/article/the-beginners-guide-to-the-formula-1-weekend.5RFZzGXNhEi9AEuMXwo987",
    ],
    tech: [
      "2026 terminology",
      "https://corp.formula1.com/f1-2026-regulations-terminology-update/",
    ],
    fia: [
      "FIA regulations by season",
      "https://www.fia.com/regulation/category/110",
    ],
    data: ["OpenF1", "https://openf1.org/docs/"],
  };
  if (lesson) {
    progress.last = chapter;
    save();
    const help = div(
      "terms",
      ...lesson.relatedTerms.map((t) => fold(t, p(terms[t][0]))),
    );
    const quiz = status();
    const check = el(
      "section",
      div("eyebrow", "QUICK CHECK"),
      el("h2", lesson.objectives[0]),
      div(
        "controls",
        ...["Yes", "No"].map((opt) =>
          btn(opt, () => {
            quiz.textContent =
              (opt === lesson.check[0] ? "Exactly. " : "Think again. ") +
              lesson.check[1];
          }),
        ),
      ),
      quiz,
    );
    const done = btn(
      progress.done.includes(chapter) ? "Reviewed" : "Mark reviewed",
      () => {
        if (!progress.done.includes(chapter)) progress.done.push(chapter);
        done.textContent = "Reviewed";
        report.textContent = "Try recalling this without notes tomorrow.";
        save();
      },
    );
    const [path, label] = lesson.relatedTools[0];
    main.append(
      div(
        "eyebrow",
        icon(lesson.icon),
        lesson.title + " / " + lesson.estimatedMinutes + " MIN",
      ),
      el("h1", lesson.hook),
      p(lesson.summary),
      help,
      box,
      fold("Engineering notes", p(lesson.blocks[0])),
      check,
      div(
        "controls",
        done,
        link(path, label + " ↗"),
        link(
          index === 10 ? "./" : ids[index + 1] + "/",
          course[index + 1]?.title || "All chapters",
          " →",
        ),
      ),
      div(
        "sources",
        "Reviewed " + lesson.reviewedAt + " · ",
        ...lesson.sources.map((k) => link(sources[k][1], sources[k][0])),
      ),
    );
  } else
    main.append(
      div("eyebrow", icon("replay"), "2025 / GUIDED REPLAY"),
      el("h1", "Watch along"),
      p(
        "Pick a pair. Pause at the first tyre change and predict who will gain time. Change speed or jump a lap to check your call.",
      ),
      box,
    );
  function controls(fn, ...inputs) {
    for (const x of inputs) x.oninput = fn;
    fn();
  }
  const year = choose([2025, 2026]);

  if (["first-race", "weekend"].includes(chapter)) {
    const race = chapter === "first-race",
      type = select({
        race: race ? "Grand Prix" : "Standard",
        sprint: "Sprint",
      }),
      pos = range(1, 20, race ? 4 : 15),
      steps = div("steps");
    box.append(
      div(
        "controls",
        field("Season", year),
        field(race ? "Full points" : "Weekend", type),
      ),
      steps,
      field(
        race
          ? "Finish position"
          : "Your rank in each qualifying session reached",
        pos,
      ),
    );
    if (race)
      box.append(
        div(
          "controls",
          btn("Pass a car", () => {
            pos.stepDown();
            pos.dispatchEvent(new Event("input"));
          }),
          btn("Lose a place", () => {
            pos.stepUp();
            pos.dispatchEvent(new Event("input"));
          }),
        ),
      );
    box.append(out);
    controls(
      () => {
        const [max, cut] = rules[year.value];
        pos.max = max;
        const rank = +pos.value;
        if (race)
          out.replaceChildren(
            lcd(score(year.value, type.value, rank)),
            b("points · P" + rank),
            p(
              rank === 1
                ? "You lead the field."
                : "P" +
                    (rank - 1) +
                    " earns " +
                    score(year.value, type.value, rank - 1) +
                    " points.",
            ),
          );
        else {
          steps.replaceChildren(
            ...(type.value === "sprint"
              ? [
                  "Practice",
                  "Sprint qualifying",
                  "Sprint",
                  "Qualifying",
                  "Grand Prix",
                ]
              : [
                  "Practice 1",
                  "Practice 2",
                  "Practice 3",
                  "Qualifying",
                  "Grand Prix",
                ]
            ).map((s) => el("span", s)),
          );
          out.textContent =
            "P" +
            rank +
            " · " +
            (rank > cut
              ? "Out in Q1"
              : rank > 10
                ? "Out in Q2"
                : "Through to Q3") +
            ". Normal full field. Top " +
            cut +
            " reach Q2, then 10 reach Q3.";
        }
      },
      year,
      pos,
      type,
    );
  }
  if (chapter === "car") {
    const parts = {
      "Front wing": [38, 127, "Directs air and loads the front tyres."],
      "Rear wing": [372, 49, "Adds rear grip but can increase drag."],
      Floor: [210, 137, "Accelerates air under the car."],
      Diffuser: [370, 125, "Expands the flow at the rear of the floor."],
      Suspension: [115, 108, "Controls wheel motion and ride height."],
      Brakes: [
        86,
        112,
        "Convert motion into heat and work alongside energy recovery.",
      ],
      Tyres: [320, 93, "Transmit braking, cornering and driving forces."],
      Halo: [170, 59, "Protects the driver from large objects."],
      Cockpit: [198, 85, "Protective space inside the survival cell."],
      "Steering wheel": [159, 83, "Steers and selects car settings."],
      "Power unit": [268, 87, "Combines combustion and electric drive."],
      Battery: [237, 118, "Stores electrical energy."],
      Cooling: [212, 103, "Carries heat away through radiators."],
    };
    const pick = choose(Object.keys(parts)),
      car = svg("svg", { viewBox: "0 0 410 165", "aria-hidden": true });
    car.append(
      svg("path", {
        d: "M10 138L14 122L112 96L157 80L210 80L233 39L306 82L358 94V60H344V35H394V67L379 136H100Z",
        fill: "#c00000",
        stroke: "white",
        "stroke-width": 2,
      }),
      svg("path", {
        d: "M156 84Q166 39 216 72L229 82M112 137H367",
        fill: "none",
        stroke: "white",
        "stroke-width": 5,
      }),
    );
    for (const cx of [86, 320])
      car.append(
        svg("circle", {
          cx,
          cy: 112,
          r: 37,
          fill: "#15151e",
          stroke: "#9da6ad",
          "stroke-width": 4,
        }),
        svg("circle", { cx, cy: 112, r: 18, fill: "#61646e" }),
      );
    const dot = svg("circle", {
      r: 9,
      fill: "white",
      stroke: "#15151e",
      "stroke-width": 3,
    });
    car.append(dot);
    for (const [name, [cx, cy]] of Object.entries(parts)) {
      const spot = svg("circle", {
        cx,
        cy,
        r: 7,
        fill: "white",
        opacity: 0.65,
        stroke: "black",
      });
      spot.style.cursor = "pointer";
      spot.onclick = () => {
        pick.value = name;
        pick.dispatchEvent(new Event("input"));
      };
      car.append(spot);
    }
    box.append(
      div("controls", field("Component", pick), field("Era", year)),
      car,
      out,
    );
    controls(
      () => {
        const [x, y, text] = parts[pick.value];
        dot.setAttribute("cx", x);
        dot.setAttribute("cy", y);
        out.replaceChildren(b(pick.value), p(text), p(rules[year.value][2]));
      },
      pick,
      year,
    );
  }
  if (chapter === "track") {
    const map = Object.assign(el("img"), {
      src: "../assets/tracks/bahrain-1.svg",
      alt: "Bahrain layout with the long main straight across the bottom",
    });
    map.onerror = () => map.replaceWith(p(map.alt));
    const view = select({
      straight: "Main straight",
      infield: "Infield",
      lane: "Pit lane",
    });
    box.append(
      field("Bahrain · focus", view),
      div("map", map),
      out,
      link("../circuits/?round=1", "Open detailed layout"),
      " · ",
      link("../studio.html?view=globe", "World Tour"),
    );
    controls(() => {
      map.className = view.value;
      out.textContent =
        {
          straight:
            "Look along the lower edge. A long acceleration zone ends in heavy braking.",
          infield:
            "Trace the sequence in the middle. Prioritise the exit before the next straight.",
          lane: "The pit lane bypasses the main straight. Use the detailed guide for lane markers where available.",
        }[view.value] + " Layout adapted from F1DB, Roy Jules · CC BY 4.0.";
    }, view);
  }
  if (chapter === "flags") {
    const signals = {
      Green: "Clear beyond the signal.",
      Yellow: "Slow down. No passing. Be ready to change direction.",
      "Double yellow":
        "Reduce speed significantly. Be prepared to change direction or stop.",
      Red: "Session suspended. Slow down and follow instructions.",
      Blue: "In a race, allow a car lapping you through at the first opportunity.",
      Black: "The identified driver must stop at the pits as instructed.",
      "Black with orange disc": "Mechanical problem. Pit for attention.",
      "Black and white": "Warning for unsporting behaviour.",
      Chequered: "End of session.",
    };
    const pick = choose(Object.keys(signals)),
      flag = div("flag");
    box.append(field("Marshal signal", pick), flag, out);
    controls(() => {
      flag.dataset.signal = pick.selectedIndex;
      out.textContent = signals[pick.value];
    }, pick);
  }
  if (chapter === "tyres") {
    const age = range(0, 30, 8),
      compound = choose(["Soft", "Hard"]);
    box.append(
      b("Illustration · equal fuel and traffic"),
      field("Choose a set", compound),
      field("Completed laps on this set", age),
      out,
    );
    controls(
      () => {
        out.replaceChildren(
          b(
            "Age " +
              age.value +
              " laps · " +
              compound.value +
              " " +
              pace(+age.value, compound.value === "Soft").toFixed(2) +
              " s",
          ),
          ...["Soft", "Hard"].map((name) => {
            const t = pace(+age.value, name === "Soft");
            return field(
              name + " " + t.toFixed(2) + " s",
              Object.assign(el("meter"), { min: 89, max: 94, value: t }),
            );
          }),
          p(
            "Soft starts at 90 s and adds 0.12 s per lap. Hard starts at 91 s and adds 0.04 s. After 12 laps the advantage is nearly gone.",
          ),
        );
      },
      age,
      compound,
    );
  }
  if (chapter === "strategy") {
    const wait = range(1, 6, 3),
      gain = range(0, 2, 0.8, 0.1),
      traffic = range(0, 5, 1, 0.5);
    box.append(
      b("Model · you trail by 1.5 s. Both stops cost the same."),
      field("Laps before your rival pits", wait),
      field("Fresh tyre gain per lap (s)", gain),
      field("Traffic loss (s)", traffic),
      out,
    );
    controls(
      () => {
        const lead = swing(+wait.value, +gain.value, +traffic.value);
        out.textContent =
          wait.value +
          " × " +
          gain.value +
          " s − " +
          traffic.value +
          " s − 1.5 s = " +
          lead.toFixed(2) +
          " s. " +
          (lead > 0.001
            ? "The undercut puts you ahead if the pace holds."
            : lead < -0.001
              ? "You rejoin behind. Consider waiting for clear air."
              : "Level on time. Track position is uncertain.");
      },
      wait,
      gain,
      traffic,
    );
  }
  if (chapter === "timing") {
    const interval = range(0.1, 6, 1, 0.1);
    box.append(
      b("Practice tower · lap 12 · green flag · illustrative"),
      field("P3 interval in seconds", interval),
      out,
    );
    controls(() => {
      out.replaceChildren(
        ...["Oscar Piastri", "George Russell", "Lando Norris"].map((name, i) =>
          div(
            "row",
            b("P" + (i + 1) + " " + name),
            el(
              "span",
              i
                ? "Gap +" +
                    (i === 1 ? 3 : 3 + Number(interval.value)).toFixed(1) +
                    " s · Interval +" +
                    (i === 1 ? "3.0" : interval.value) +
                    " s"
                : "Leader",
            ),
            el("span", "Medium · " + (12 - i) + " laps"),
            div(
              "splits",
              ...["S1", "S2", "S3"].map((s, j) =>
                div(
                  i === j ? "best" : i === (j + 1) % 3 ? "pb" : "",
                  s +
                    (i === j
                      ? " · Best"
                      : i === (j + 1) % 3
                        ? " · Personal best"
                        : " · Slower"),
                ),
              ),
            ),
          ),
        ),
        fold("Gap or interval?", terms.Interval[0] + " " + terms.Gap[0]),
      );
    }, interval);
  }
  if (chapter === "telemetry") {
    try {
      const feed = await get("../assets/yas-11436-24.json"),
        pick = select({ 3: "Max Verstappen", 81: "Oscar Piastri" }),
        seek = range(0, 1, 0);
      const chart = svg("svg", { viewBox: "0 0 600 126", "aria-hidden": true });
      box.append(
        b("Yas Marina · 2026 · lap 24 · OpenF1"),
        field("Driver", pick),
        chart,
        field("Elapsed time · move by one sample", seek),
        out,
      );
      controls(
        () => {
          const rows = feed[pick.value]?.car_data;
          if (!rows?.length) {
            chart.replaceChildren();
            out.textContent = "No samples.";
            return;
          }
          seek.max = rows.length - 1;
          const time = (i) =>
              (Date.parse(rows[i][0]) - Date.parse(rows[0][0])) / 1000,
            x = (i) => (600 * time(i)) / time(rows.length - 1);
          const i = +seek.value,
            [, speed, rpm, brake, gear, throttle] = rows[i];
          chart.replaceChildren(
            svg("path", {
              stroke: "currentColor",
              fill: "none",
              "stroke-width": 2,
              d: rows
                .map((r, j) =>
                  r[1] == null
                    ? ""
                    : (!j || time(j) - time(j - 1) > 1 || rows[j - 1][1] == null
                        ? "M"
                        : "L") +
                      x(j) +
                      " " +
                      (120 - r[1] / 3),
                )
                .join(" "),
            }),
            svg("path", {
              stroke: "#ff625d",
              "stroke-width": 4,
              d: "M" + x(i) + " 0v126",
            }),
          );
          out.replaceChildren(
            speed == null ? "Unavailable " : lcd(speed),
            b("km/h · " + time(i).toFixed(2) + " s from first sample"),
            p(
              "Throttle " +
                (throttle ?? "—") +
                "% · Brake " +
                (brake == null ? "—" : brake ? "on" : "off") +
                " · Gear " +
                (gear ?? "—") +
                " · " +
                (rpm ?? "—") +
                " RPM",
            ),
            p(
              "Speed against time. Breaks over one second stay blank. Energy unavailable.",
            ),
          );
        },
        pick,
        seek,
      );
    } catch {
      box.textContent =
        "Car samples unavailable. Use the replay link to check coverage.";
    }
  }
  if (["history", "engineer", "watch-along"].includes(chapter)) {
    try {
      for (const file of ["catalogue", "archive", "snapshots"])
        await new Promise((resolve, reject) => {
          const s = el("script");
          s.src = "../assets/" + file + ".js";
          s.onload = resolve;
          s.onerror = reject;
          document.head.append(s);
        });
      const { races } = Archive;
      box.append(
        div(
          "sources",
          link(
            "https://github.com/f1db/f1db",
            "Results adapted from F1DB v2026.23.0 · CC BY 4.0",
          ),
          link("https://openf1.org/docs/", "OpenF1 timing"),
        ),
      );
      if (chapter === "history") {
        const pick = choose([...new Set(races.map((r) => r.year))]);
        pick.selectedIndex = pick.options.length - 1;
        box.append(field("Archive season", pick), out);
        controls(
          () =>
            out.replaceChildren(
              ...races
                .filter((r) => r.year === +pick.value)
                .map((r) =>
                  link(
                    Archive.link(
                      r,
                      r.drivers.slice(0, 2).map((d) => d[0]),
                    ),
                    div(
                      "row",
                      b(r.city),
                      r.drivers.find((d) => d[2] === "1")?.[0] ||
                        "No winner recorded",
                      "Compare ↗",
                    ),
                  ),
                ),
            ),
          pick,
        );
      } else {
        const choices = races.filter((r) =>
          Object.hasOwn(RaceGuide.windows, r.id),
        );
        const pick = select(
          Object.fromEntries(choices.map((r) => [r.id, Archive.label(r)])),
        );
        const params = new URLSearchParams(location.search);
        pick.value =
          choices.find((r) => String(r.id) === params.get("session"))?.id ||
          10014;
        box.append(field("Race", pick), out);
        let version = 0;
        async function show() {
          const token = ++version,
            r = choices.find((x) => x.id === +pick.value),
            pair = r.drivers.slice(0, 2).sort((a, b) => a[7] - b[7]),
            codes = pair.map((d) => d[0]);
          history.replaceState(
            null,
            "",
            location.pathname + "?session=" + r.id,
          );
          const lap = RaceGuide.windows[r.id][0];
          out.textContent = "Loading recorded laps…";
          const snap = await Archive.snapshot(r);
          if (version !== token) return;
          const url = new URL("../replay.html", document.baseURI);
          url.search = new URLSearchParams({
            guide: 1,
            session: r.id,
            drivers: codes.join(","),
            mode: "ghost",
            lap: 1,
            to: r.laps,
          });
          const evidence = pair.map((d) => {
            const laps =
              snap?.laps.filter(
                (l) =>
                  l.driver_number === d[1] &&
                  l.lap_number >= lap - 3 &&
                  l.lap_number < lap,
              ) || [];
            const stint = snap?.stints.find(
              (s) =>
                s.driver_number === d[1] &&
                s.lap_start <= lap - 1 &&
                s.lap_end >= lap - 1,
            );
            return (
              (window.driverNames[d[0]] || d[0]) +
              " · grid " +
              d[7] +
              " · " +
              (stint?.compound || "Tyre unavailable") +
              " · " +
              (laps.length
                ? laps
                    .map(
                      (l) =>
                        "L" +
                        l.lap_number +
                        " " +
                        (l.lap_duration
                          ? l.lap_duration.toFixed(3) + " s"
                          : "—"),
                    )
                    .join(" / ")
                : "Laps unavailable")
            );
          });
          const limits =
            "Weather and race-control messages are not in this snapshot. Times can include pit entry.";
          const finish = r.drivers
            .slice(0, 2)
            .map(
              (d) =>
                "P" +
                d[2] +
                " " +
                d[0] +
                (d[4] ? " +" + (d[4] / 1000).toFixed(3) + " s" : ""),
            )
            .join(" · ");
          out.replaceChildren(
            b("Opening laps → lap " + lap + " → finish on lap " + r.laps),
            ...evidence.map((text) => p(text)),
            p(limits),
          );
          if (chapter === "watch-along") {
            const jump = div("controls");
            for (const mark of [lap, r.laps]) {
              const jumpUrl = new URL(url);
              jumpUrl.searchParams.set("lap", mark);
              jump.append(link(jumpUrl.href, "Start on lap " + mark + " →"));
            }
            out.append(jump);
          }
          if (chapter === "engineer") {
            const call = choose(["Box now", "Stay out"]),
              why = el("textarea");
            why.maxLength = 600;
            const saveCall = btn("Download call", () => {
              if (!why.value.trim()) {
                why.value = "";
                why.focus();
                why.reportValidity();
                return;
              }
              const body = [
                Archive.label(r) + " · before lap " + lap,
                ...evidence,
                limits,
                call.value,
                why.value.trim(),
                "Recorded result · " + finish,
                "F1DB v2026.23.0 (CC BY 4.0) / OpenF1 session " + r.id,
              ].join("\n");
              const blob = URL.createObjectURL(
                new Blob([body], { type: "text/plain;charset=utf-8" }),
              );
              const file = link(blob, "Report");
              file.download = "pit-call-" + r.id + ".txt";
              file.click();
              setTimeout(() => URL.revokeObjectURL(blob), 30000);
            });
            why.required = true;
            out.append(
              field("Your call", call),
              field("Evidence and what would change your call", why),
              saveCall,
            );
          }
          out.append(
            fold(
              "Reveal the stop and finish",
              p(RaceGuide.windows[r.id][1]),
              p(finish),
            ),
            div(
              "controls",
              link(url.href, icon("replay"), "Guided replay"),
              link(
                Archive.link(r, codes, "compare-heading", lap),
                "Compare lap " + lap,
              ),
              link(
                (chapter === "engineer" ? "watch-along" : "engineer") +
                  "/?session=" +
                  r.id,
                chapter === "engineer" ? "Watch along" : "Make a pit call",
              ),
            ),
          );
        }
        pick.onchange = () =>
          show().catch(() => {
            out.textContent = "Timing unavailable. Try another race.";
          });
        await show();
      }
    } catch {
      box.textContent = "Archive unavailable. Reload to try again.";
    }
  }
}
