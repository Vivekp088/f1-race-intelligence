// The offline build verifies the join by session, car, lap, compound and age.
(() => {
  const board = document.querySelector(".stint-board");
  if (!board) return;
  const data = JSON.parse(board.dataset.runs);
  const [a, b] = board.querySelectorAll("select");
  const dial = board.querySelector("input");
  const cards = document.getElementById("lap-cards");
  const text = document.getElementById("lap-text");
  const replay = document.getElementById("run-replay");
  const target = new URL(replay.href);
  const node = (tag, value) => {
    const el = document.createElement(tag);
    el.textContent = value;
    return el;
  };
  function time(ms) {
    return (
      Math.floor(ms / 60000) +
      ":" +
      ((ms % 60000) / 1000).toFixed(3).padStart(6, "0")
    );
  }
  function card(driver, lap) {
    const car = data[driver],
      row = car.laps[lap - 1];
    const el = node("div", "");
    el.className = "run-card";
    el.append(node("h3", driver));
    const strip = node("div", "");
    strip.className = "run-strip";
    strip.style.setProperty("--cursor", ((lap - 0.5) / 57) * 100 + "%");
    let set, from;
    for (const [i, [compound, age]] of car.laps.entries()) {
      if (
        i === 0 ||
        car.laps[i - 1][0] !== compound ||
        car.laps[i - 1][1] + 1 !== age
      ) {
        from = i;
        set = node("span", "");
        set.className = "rubber-" + compound.toUpperCase();
        strip.append(set);
      }
      set.style.flexGrow = i - from + 1;
      set.replaceChildren(
        node("i", compound[0]),
        node("b", " " + (i - from + 1)),
      );
      set.title = compound + " · laps " + (from + 1) + "–" + (i + 1);
    }
    if (car.laps.length < 57) {
      const absent = node("span", "—");
      absent.style.flexGrow = 57 - car.laps.length;
      strip.append(absent);
    }
    strip.setAttribute("role", "img");
    strip.setAttribute(
      "aria-label",
      Array.from(
        strip.children,
        (bar) => bar.title || "No further complete laps",
      ).join(". "),
    );
    el.append(strip);
    if (!row) {
      el.append(node("p", "No complete lap for this driver."));
      return el;
    }
    const [tire, age, ms, position, temp, fresh, flag] = row;
    const tags = [
      ["I", "Pit in"],
      ["O", "Pit out"],
      ["S", "Safety Car"],
      ["X", "Timing excluded"],
    ]
      .filter(([k]) => flag.includes(k))
      .map(([, label]) => label);
    const stats = node("dl", "");
    const values = [
      ["Tire", tire],
      ["Age", age + (age === 1 ? " lap" : " laps")],
      ["Set at fitting", fresh ? "New" : "Used"],
      ["OpenF1", time(ms)],
      ["Position", "P" + position],
      ["Track", temp.toFixed(1) + " °C"],
    ];
    for (const [k, v] of values) {
      const pair = node("div", "");
      pair.append(node("dt", k), node("dd", v));
      stats.append(pair);
    }
    el.append(stats);
    if (lap === 1)
      el.append(node("p", "TracingInsights start lap · " + time(car.first)));
    if (tags.length) el.append(node("small", tags.join(" · ")));
    return el;
  }
  function render(e) {
    if (a.value === b.value) {
      const change = e?.target === a ? b : a;
      change.value = Object.keys(data).find((key) => key !== a.value);
    }
    for (const select of [a, b])
      for (const option of select.options)
        option.disabled = option.value === (select === a ? b : a).value;
    const lap = dial.valueAsNumber;
    document.getElementById("lap-label").textContent = lap;
    cards.replaceChildren(card(a.value, lap), card(b.value, lap));
    const [x, y] = [a, b].map((s) => data[s.value].laps[lap - 1]);
    if (!x || !y)
      text.textContent =
        x || y
          ? "Only one driver completed this lap. Choose an earlier lap."
          : "Neither driver completed this lap. Choose an earlier lap.";
    else if (lap === 1)
      text.textContent =
        "The two timing sources differ on lap one. Compare from lap two.";
    else if (x[6] || y[6])
      text.textContent =
        "Lap " +
        lap +
        " is excluded from the pace comparison. Check the flags above.";
    else {
      const diff = x[2] - y[2];
      text.textContent =
        diff === 0
          ? "Equal lap times to the millisecond."
          : (diff < 0 ? a : b).value +
            " was " +
            (Math.abs(diff) / 1000).toFixed(3) +
            " s quicker on lap " +
            lap +
            ". Traffic and fuel load can also affect pace.";
    }
    target.searchParams.set("drivers", a.value + "," + b.value);
    target.searchParams.set("lap", String(lap));
    replay.href = target.href;
    replay.hidden = !x || !y;
    replay.textContent =
      "Replay lap " + lap + " · " + a.value + " / " + b.value;
  }
  board.querySelector(".scrub").hidden = false;
  board.addEventListener("input", render);
  render();
})();
