/* The arithmetic is shared with Node validation. All examples are illustrative. */
(function () {
  "use strict";
  const models = {
    density: (h) => Math.exp(-h / 8400),
    diff: (rpm, lock) =>
      [-1, 1].map((s) => rpm * (1 + s * 0.04 * (1 - lock / 100))),
    wake: (d) => [100 - 33 * Math.exp(-d / 2.5), 100 - 48 * Math.exp(-d / 2.5)],
    pit: (t) =>
      t < 0.25
        ? "Stop on the marks · stabilize"
        : t < 0.55
          ? "Jacks up · guns loosen"
          : t < 0.95
            ? "Old wheels off"
            : t < 1.4
              ? "Fresh wheels on"
              : t < 1.75
                ? "Tighten · confirm all four"
                : t < 2
                  ? "Lower car · check traffic"
                  : "Lane clear · release",
  };
  if (typeof module === "object") module.exports = models;
  if (typeof document === "undefined") return;
  const one = (sel, el = document) => el.querySelector(sel),
    all = (sel, el = document) => Array.from(el.querySelectorAll(sel));
  const search = one("#k-search");
  if (search)
    search.oninput = () => {
      const terms = search.value
        .trim()
        .toLowerCase()
        .replace(/tyre/g, "tire")
        .split(/\s+/);
      let n = 0;
      for (const link of all(".k-index [data-find]")) {
        link.hidden = !terms.every((t) => link.dataset.find.includes(t));
        if (!link.hidden) n++;
      }
      for (const section of all(".k-index section"))
        section.hidden = !one("a:not([hidden])", section);
      one("#k-count").textContent = !search.value.trim()
        ? ""
        : n
          ? n + " topics"
          : "No matches. Try tire or wing.";
    };
  const panel = one("[data-decisions]");
  if (panel) {
    const filter = () => {
      const terms = one("input", panel).value.toLowerCase().trim().split(/\s+/);
      const year = one("select", panel).value;
      let n = 0;
      for (const card of all("[data-case]")) {
        card.hidden =
          !terms.every((w) => card.textContent.toLowerCase().includes(w)) ||
          !one("small", card).textContent.startsWith(year);
        if (!card.hidden) n++;
      }
      one("[role=status]", panel).textContent =
        n + " of " + all("[data-case]").length + " records";
    };
    panel.oninput = filter;
    panel.onchange = filter;
    filter();
  }
  const legs = one("[data-legs] select");
  if (legs) {
    legs.onchange = () =>
      all("[data-leg]").forEach(
        (p, i) => (p.hidden = i !== legs.selectedIndex),
      );
    legs.onchange();
  }
  const controls = one(".k-controls");
  if (!controls) return;
  controls.hidden = false;
  const plate = one("[data-plate]").dataset.plate;
  const slider = one("[data-sim=primary]"),
    choice = one("select", controls),
    play = one("[data-play]");
  const transform = (el, value) => el.setAttribute("transform", value);
  let frame = 0;
  function update() {
    const v = slider.valueAsNumber;
    let info = "";
    for (const el of all("[data-sim]"))
      one(".k-value", el.parentNode).textContent = el.value;
    switch (plate) {
      case "toe":
        transform(one("[data-column]"), "translate(" + -0.47 * v + " 0)");
        all("[data-toe]").forEach((el) => {
          const s = Number(el.dataset.toe);
          transform(
            el,
            "rotate(" +
              s * 10 * (1 - v / 100) +
              " 373 " +
              (155 + s * 100) +
              ")",
          );
        });
        all("[data-link]").forEach((el) =>
          el.setAttribute(
            "d",
            "M325 " +
              (155 + Number(el.dataset.link) * 28) +
              "L330 " +
              (155 + Number(el.dataset.link) * (71 + 0.07 * v)),
          ),
        );
        info =
          v === 100
            ? "Pulled · fronts parallel in this example"
            : v === 0
              ? "Normal · toe-out exaggerated"
              : "Toe-out decreases as the driver pulls";
        break;
      case "duct":
        one("[data-vent]").setAttribute("fill", v ? "#ff9156" : "#0c1824");
        one("[data-jet]").setAttribute("opacity", v ? 1 : 0.1);
        info = v
          ? "Vent covered · jet disrupts wing flow"
          : "Vent open · normal wing load";
        break;
      case "wing":
      case "flex":
        transform(
          one("[data-flap]"),
          "rotate(" +
            v *
              (plate === "flex"
                ? 0.09
                : one("[data-topic]").dataset.topic === "rb22"
                  ? -1.48
                  : 1.48) +
            " 592 67)",
        );
        info =
          plate === "flex"
            ? "Relative test load · " + v + "%"
            : v === 100
              ? "Straight configuration"
              : v === 0
                ? "Corner configuration"
                : "Moving between positions";
        break;
      case "alignment": {
        const toe = one("[data-sim=toe]").valueAsNumber;
        all("[data-angle]").forEach((el, i) => {
          const x = [103, 241, 435, 573][i];
          transform(
            el,
            "rotate(" +
              (90 + (i % 2 ? 1 : -1) * (i < 2 ? v : -toe) * 5) +
              " " +
              x +
              " 145)",
          );
        });
        all("[data-patch]").forEach((el, i) => {
          const width = 60 - 8 * Math.abs(v);
          el.setAttribute("width", width);
          el.setAttribute(
            "x",
            [103, 241][i] - width / 2 + (i ? 1 : -1) * v * 4,
          );
        });
        info =
          (v < 0
            ? "Tops lean inward"
            : v > 0
              ? "Tops lean outward"
              : "Upright") +
          " · " +
          (toe > 0 ? "Toe-in" : toe < 0 ? "Toe-out" : "Parallel from above");
        break;
      }
      case "diff": {
        const rpm = Number(choice.value),
          speeds = [...models.diff(rpm, 0), ...models.diff(rpm, v)];
        all("[data-speed]").forEach((el, i) =>
          transform(el, "translate(0 " + ((rpm - speeds[i]) / rpm) * 950 + ")"),
        );
        info =
          "Inner / outer rpm · Open " +
          speeds.slice(0, 2).join(" / ") +
          " · Selected " +
          speeds
            .slice(2)
            .map((n) => n.toFixed(1))
            .join(" / ");
        break;
      }
      case "density": {
        const ratio = models.density(v);
        one(".k-draft").style.setProperty("--flow", ratio);
        info =
          "Relative air density · " +
          (100 * ratio).toFixed(1) +
          "% of sea level. Same ratio for idealized air mass flow and wing load.";
        break;
      }
      case "wake": {
        transform(one("[data-follow]"), "translate(" + (418 - v * 39) + " 0)");
        const [drag, load] = models.wake(v);
        info =
          "Drag " +
          drag.toFixed(1) +
          " · Corner load " +
          load.toFixed(1) +
          " · Clean air 100";
        break;
      }
      case "balance": {
        const lines = all("[data-line]"),
          active = lines[choice.selectedIndex];
        lines.forEach((line) =>
          line.setAttribute("opacity", line === active ? 1 : 0.38),
        );
        const len = (active.getTotalLength() * v) / 100,
          p = active.getPointAtLength(len),
          a = active.getPointAtLength(Math.max(len - 1, 0)),
          b = active.getPointAtLength(len + 1);
        const yaw =
          (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI -
          (choice.selectedIndex === 2 ? 33 : 0) * Math.sin((v * Math.PI) / 100);
        transform(
          one("[data-corner]"),
          "translate(" +
            (43 + 0.88 * p.x) +
            " " +
            p.y +
            ") rotate(" +
            yaw +
            ") scale(.67)",
        );
        info =
          choice.selectedOptions[0].textContent +
          " · " +
          (v < 37 ? "Entry" : v < 69 ? "Apex" : "Exit");
        break;
      }
      case "pit":
        for (const el of all("[data-wheel]")) {
          const sign = Number(el.getAttribute("y")) < 145 ? -1 : 1;
          transform(
            el,
            "translate(0 " +
              sign * 44 * Math.max(0, 1 - Math.abs(v - 0.95) / 0.42) +
              ")",
          );
          el.setAttribute("fill", v < 0.95 ? "#101824" : "#138078");
        }
        for (const el of all("[data-jack]"))
          el.setAttribute(
            "fill",
            v >= 0.25 && v < 1.75 ? "#ffce58" : "#5e7584",
          );
        one("[data-go]").setAttribute("fill", v >= 2 ? "#42d88b" : "#e44e42");
        info = models.pit(v);
        break;
      case "signals":
        for (const el of all("[data-pulse]"))
          transform(
            el,
            "translate(" +
              (v > 50 ? 230 : 0) +
              (") translate(" + (v % 50) * 0.6 + " 0)"),
          );
        info =
          v < 50
            ? "Car and circuit → receiving systems"
            : "Receiving systems → engineering and broadcast";
        break;
    }
    const out = one("[data-result]");
    if (out.textContent !== info) out.textContent = info;
  }
  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    if (play) play.textContent = "Play";
  }
  if (play)
    play.onclick = () => {
      if (frame) {
        stop();
        return;
      }
      const max = Number(slider.max);
      if (slider.valueAsNumber >= max) slider.value = 0;
      const duration = plate === "pit" ? 8000 : 6000;
      const start = performance.now() - (slider.valueAsNumber / max) * duration;
      play.textContent = "Pause";
      function tick(now) {
        const ratio = Math.min(1, (now - start) / duration);
        slider.valueAsNumber = Math.max(0, ratio * max);
        update();
        if (ratio >= 1) stop();
        else frame = requestAnimationFrame(tick);
      }
      frame = requestAnimationFrame(tick);
    };
  controls.oninput = () => {
    stop();
    update();
  };
  controls.onchange = controls.oninput;
  one("[data-reset]").onclick = () => {
    stop();
    for (const el of all("[data-sim]")) el.value = el.defaultValue;
    if (choice) choice.selectedIndex = 0;
    update();
  };
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop();
  });
  update();
})();
