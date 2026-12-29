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
        (rows.at(-1)[0]===rows[0][0]?"":"–"+rows.at(-1)[0]) +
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
