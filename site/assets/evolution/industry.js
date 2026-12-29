/* Use text nodes for dataset values. A supplier filter selects whole constructor seasons. */
(function () {
  "use strict";
  const select = (s, el = document) => el.querySelector(s),
    all = (s, el = document) => Array.from(el.querySelectorAll(s));
  const node = (tag, text) => {
    const el = document.createElement(tag);
    if (text !== undefined) el.textContent = text;
    return el;
  };
  // Group by constructor, or by year when a single constructor is selected.
  // Supplier filters select complete season rows, exactly as the table does.
  function historyPlot(rows, team, view) {
    const chart = node("section");
    chart.className = "k-history-plot";
    chart.dataset.historyPlot = "";
    const head = node("div"),
      title = node("b"),
      picker = node("select"),
      graphic = node("div");
    picker.setAttribute("aria-label", "Statistic to compare");
    head.className = "k-chart-head";
    for (const [name, key] of [
      ["Wins", 4],
      ["Podiums", 5],
      ["Poles", 6],
      ["Starts", 3],
    ]) {
      const opt = node("option", name);
      opt.value = key;
      picker.append(opt);
    }
    if (view.dataset.metric) picker.value = view.dataset.metric;
    head.append(title, picker);
    chart.append(head, graphic);
    const draw = () => {
      const field = Number(picker.value);
      view.dataset.metric = picker.value;
      graphic.replaceChildren();
      const groups = new Map();
      for (const r of rows) {
        const key = r[team ? 0 : 1];
        groups.set(key, (groups.get(key) || 0) + r[field]);
      }
      const values = [...groups].sort((a, b) =>
        team ? a[0] - b[0] : b[1] - a[1] || a[0].localeCompare(b[0]),
      );
      const metric = picker.selectedOptions[0].textContent;
      const peak = Math.max(...groups.values());
      title.textContent = team
        ? team + " by season"
        : groups.size > 6
          ? "Top six constructors"
          : "Constructor comparison";
      if (peak === 0) {
        graphic.append(
          node(
            "p",
            "No " + metric.toLowerCase() + " recorded for this selection.",
          ),
        );
        return;
      }
      if (team && values.length > 6) {
        const bars = node("div");
        bars.className = "k-years";
        const [from, to] = [values[0][0], values.at(-1)[0]];
        const label = node("div");
        label.className = "k-chart-value";
        label.setAttribute("role", "status");
        const seasonChoice = node("select");
        seasonChoice.setAttribute("aria-label", "Inspect chart season");
        const inset = node("div");
        inset.className = "k-chart-head k-inspect";
        inset.append(label, seasonChoice);
        for (const [year] of values) {
          const opt = node("option", year);
          opt.value = year;
          seasonChoice.append(opt);
        }
        const mark = (year, focus = false) => {
          seasonChoice.value = year;

          label.textContent =
            year +
            " · " +
            groups.get(year) +
            " " +
            (groups.get(year) === 1
              ? metric.slice(0, -1)
              : metric
            ).toLowerCase();
          for (const b of all("button", bars)) {
            const current = b.dataset.year === String(year);
            b.tabIndex = current ? 0 : -1;
            b.setAttribute("aria-pressed", String(current));
            if (current && focus) b.focus({ preventScroll: true });
          }
        };
        seasonChoice.onchange = () => mark(Number(seasonChoice.value));
        for (let year = from; year <= to; year++) {
          if (!groups.has(year)) {
            bars.append(node("span"));
            continue;
          }
          const n = groups.get(year);
          const b = node("button");
          b.type = "button";
          b.setAttribute(
            "aria-label",
            year + " · " + n + " " + metric.toLowerCase(),
          );
          b.dataset.year = year;
          b.style.setProperty("--val", (100 * n) / peak + "%");
          b.addEventListener("click", () => mark(year));
          b.addEventListener("pointerenter", (e) => {
            if (
              e.pointerType === "mouse" &&
              !chart.contains(document.activeElement)
            )
              mark(year);
          });
          b.addEventListener("keydown", (e) => {
            const years = values.map((x) => x[0]),
              index = years.indexOf(year);
            const slot = {
              ArrowLeft: index - 1,
              ArrowRight: index + 1,
              Home: 0,
              End: years.length - 1,
            }[e.key];
            if (slot != null) {
              e.preventDefault();
              mark(years[Math.max(0, Math.min(slot, years.length - 1))], true);
            }
          });
          bars.append(b);
        }
        const axis = node("div");
        axis.className = "k-chart-head";
        axis.append(
          node("span", from),
          node("span", "Peak · " + peak),
          node("span", to),
        );
        const note = node(
          "small",
          "Choose a season or use the arrow keys on the chart. Gaps mark missing or filtered seasons.",
        );
        graphic.append(inset, bars, axis, note);
        mark(values.find((x) => x[1] === peak)[0]);
      } else {
        for (const [name, n] of values.slice(0, 6)) {
          const row = node("div"),
            rail = node("div"),
            bar = node("i");
          row.className = "k-meter-row";
          rail.className = "k-meter";
          bar.style.width = (n / peak) * 100 + "%";
          rail.append(bar);
          row.append(node("span", name), rail, node("b", n));
          graphic.append(row);
        }
      }
    };
    picker.onchange = draw;
    draw();
    view.append(chart);
  }
  function setupHistory(root) {
    const data = JSON.parse(select("#entry-rows").textContent),
      form = select(".k-tools", root);
    const controls = Object.fromEntries(
      all("select", form).map((el) => [el.dataset.key, el]),
    );
    const view = select("[data-records]", root),
      summary = select("[data-summary]", root);
    function update() {
      const season = Number(controls.season.value),
        team = controls.team?.value,
        decade = Number(controls.decade?.value),
        maker = controls.engine.value;
      const rows = data.filter(
        (r) =>
          (!season || r[0] === season) &&
          (!team || r[1] === team) &&
          (!decade || Math.floor(r[0] / 10) * 10 === decade) &&
          (!maker || r[8].includes(maker)),
      );
      view.replaceChildren();
      if (!rows.length) {
        summary.textContent =
          "No matching starts or entries. Clear a filter or reset.";
        return;
      }
      if (root.dataset.history === "suppliers") {
        const groups = new Map();
        for (const r of rows)
          for (const name of r[8]) {
            if (maker && name !== maker) continue;
            if (!groups.has(name)) groups.set(name, []);
            groups.get(name).push(r[1]);
          }
        summary.textContent =
          groups.size +
          " suppliers · " +
          rows.filter((r) => r[8].length).length +
          " constructors with engine records";
        for (const [engine, names] of [...groups].sort(
          (a, b) => b[1].length - a[1].length,
        )) {
          const line = node("section");
          line.className = "k-map";
          line.append(node("h3", engine));
          const group = node("ul");
          for (const name of names) {
            const a = node("a", name),
              li = node("li");
            a.href =
              "../constructors/?" +
              new URLSearchParams({ team: name, year: String(season) });
            li.append(a);
            group.append(li);
          }
          line.append(group);
          view.append(line);
        }
        return;
      }
      const total = (i) => rows.reduce((a, r) => a + r[i], 0),
        rate = (w, n) => (n ? ((w / n) * 100).toFixed(1) + "%" : "—");
      summary.textContent =
        rows.length +
        " constructor-seasons · " +
        rows[0][0] +
        (rows.at(-1)[0] === rows[0][0] ? "" : "–" + rows.at(-1)[0]) +
        (team
          ? " · " +
            total(4) +
            " wins / " +
            total(3) +
            " starts · " +
            rate(total(4), total(3)) +
            " · " +
            total(7) +
            " titles"
          : "");
      historyPlot(rows, team, view);
      const wrap = node("div");
      wrap.className = "k-over";
      wrap.tabIndex = 0;
      wrap.setAttribute("role", "region");
      wrap.setAttribute("aria-label", "Season results, scroll for statistics");
      const table = node("table"),
        tr = table.createTHead().insertRow();
      for (const name of [
        "Season",
        "Constructor",
        "Win rate",
        "Wins",
        "Starts",
        "Entries",
        "Podiums",
        "Poles",
        "Titles",
        "Engines",
        "Points by engine",
      ]) {
        const th = node("th", name);
        th.scope = "col";
        tr.append(th);
      }
      const body = table.createTBody();
      for (const [
        year,
        name,
        entries,
        starts,
        wins,
        podiums,
        poles,
        title,
        engines,
        points,
      ] of rows.sort((a, b) => b[0] - a[0] || b[4] - a[4] || b[5] - a[5])) {
        const row = body.insertRow();
        row.insertCell().textContent = year;
        const jump = node("button", name);
        jump.className = "k-team";
        jump.onclick = () => {
          controls.team.value = name;
          controls.season.value = "";
          controls.decade.value = "";
          controls.engine.value = "";
          update();
          controls.team.focus();
        };
        row.insertCell().append(jump);
        for (const v of [
          rate(wins, starts),
          wins,
          starts,
          entries,
          podiums,
          poles,
          title,
          engines.join(", ") || "—",
          points.map((p) => p[0] + " " + (p[1] || "—")).join(", ") || "—",
        ])
          row.insertCell().textContent = v;
      }
      wrap.append(table);
      view.append(wrap);
    }
    const params = new URLSearchParams(location.search);
    for (const [param, key] of [
      ["team", "team"],
      ["year", "season"],
    ]) {
      if (
        controls[key] &&
        Array.from(controls[key].options).some(
          (opt) => opt.value === params.get(param),
        )
      )
        controls[key].value = params.get(param);
    }
    form.hidden = false;
    form.onchange = (e) => {
      if (e.target === controls.decade && e.target.value)
        controls.season.value = "";
      if (e.target === controls.season && e.target.value && controls.decade)
        controls.decade.value = "";
      update();
    };
    select("[data-history-reset]", form).onclick = () => {
      for (const el of Object.values(controls))
        el.value = el === controls.season ? "2026" : "";
      update();
    };
    update();
  }
  function setupCost(panel) {
    const output = select("[role=status]", panel);
    const money = (v) => "$" + (v / 10).toFixed(1) + "m";
    function show() {
      for (const input of all("input", panel))
        input.previousElementSibling.textContent = money(input.valueAsNumber);
      const bill = all("[data-part]").reduce(
        (acc, el) => acc + el.valueAsNumber,
        0,
      );
      select("[data-total]").textContent =
        "Illustrative bill for one car · " + money(bill);
      const get = (attr) => select("[data-" + attr + "]").valueAsNumber;
      const { total, cap, gap } = window.teamBudget(
        get("base"),
        get("development") + get("damage"),
        23,
      );
      output.textContent =
        money(total) +
        " against " +
        money(cap) +
        " · " +
        (gap === 0
          ? "At the limit"
          : money(Math.abs(gap)) + (gap > 0 ? " over" : " left"));
    }
    panel.oninput = show;
    select("[data-cost-reset]").onclick = () => {
      for (const el of all("input", panel)) el.value = el.defaultValue;
      show();
    };
    show();
  }
  if (select("[data-history]")) setupHistory(select("[data-history]"));
  if (select("[data-cost]")) setupCost(select("[data-cost]"));
  if (select("[data-lineage]")) {
    const chooser = select("[data-lineage] select");
    chooser.onchange = () =>
      all("[data-family]").forEach(
        (section, i) => (section.hidden = chooser.selectedIndex !== i),
      );
    chooser.onchange();
  }
})();
