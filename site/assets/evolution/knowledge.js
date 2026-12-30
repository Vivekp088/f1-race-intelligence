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
  // Keep both drawings in the document for print and script-free reading.
  // Switch in place so a reader's simulation state survives either view.
  const views = one(".tf-views");
  if (views) {
    const buttons = all("button", views);
    const show = (active) => {
      for (const button of buttons) {
        const panel = document.getElementById(
          button.getAttribute("aria-controls"),
        );
        panel.hidden = active !== button;
        button.setAttribute("aria-pressed", String(active === button));
        if (panel.hidden) {
          const running = one("[data-play]", panel);
          if (running?.textContent === "Pause") running.click();
        }
      }
    };
    const restoreView = () =>
      show(buttons[location.hash === "#blueprint" ? 1 : 0]);
    for (const button of buttons)
      button.addEventListener("click", () => {
        show(button);
        const fragment = button === buttons[1] ? "#blueprint" : "#example";
        if (location.hash !== fragment) {
          try {
            history.replaceState(history.state, "", fragment);
          } catch (error) {
            // An embedded preview can forbid history writes. Keep switching locally.
            if (error.name !== "SecurityError") throw error;
          }
        }
      });
    restoreView();
    window.addEventListener("hashchange", restoreView);
    views.hidden = false;
  }
  const search = one("#k-search");
  if (search) {
    const catalogue = one(".k-modules"),
      results = one(".k-index"),
      title = one("#k-title"),
      back = one(".k-back"),
      count = one("#k-count");
    const sections = all("[data-family-key]");
    const field = one("[data-search-field]");
    field.hidden = false;
    function browse(go = false) {
      const query = search.value.trim().toLowerCase().replace(/tyre/g, "tire");
      const terms = query.split(/\s+/);
      const selected =
        !query && sections.find((s) => "#" + s.id === location.hash);
      let n = 0;
      for (const section of sections) {
        const omit = selected && section !== selected;
        for (const link of all("a[data-find]", section)) {
          link.hidden =
            !!omit || !terms.every((t) => link.dataset.find.includes(t));
          if (!link.hidden) n++;
        }
        section.hidden = !one("a:not([hidden])", section);
        one("h2", section).hidden = !!selected;
      }
      one(".k-home").classList.toggle("k-browsing", !!selected);
      catalogue.hidden = !!(query || selected);
      results.hidden = !catalogue.hidden;
      back.hidden = results.hidden;
      title.textContent = selected
        ? one("h2", selected).textContent
        : query
          ? "Search results"
          : "Browse modules";
      count.textContent = !catalogue.hidden
        ? ""
        : n
          ? n + (n === 1 ? " lesson" : " lessons")
          : "No match. Try “tire” or “pit stop”.";
      results.classList.toggle("k-single", !!selected);
      if (go) {
        title.focus({ preventScroll: true });
        one("#browse").scrollIntoView({ block: "start" });
      }
    }
    function follow() {
      search.value = "";
      const compare=location.hash==="#season-rules" && one("#season-rules");
      browse(!compare);
      if(compare) {
        compare.focus({preventScroll:true});
        compare.scrollIntoView({block:"start"});
      }
    }
    search.addEventListener("input", () => browse());
    one("[data-back]").addEventListener("click", (e) => {
      if (location.hash === "#browse") {
        e.preventDefault();
        follow();
      }
    });
    const view = new URLSearchParams(location.search).get("diagram");
    if (view === "airflow" || view === "dimensions") {
      const input = one(view === "airflow" ? "#se-1" : "#se-2");
      if (input) input.checked = true;
    }
    const wipe = one("#se-wipe");
    if (wipe && CSS.supports("clip-path", "inset(0 50% 0 0)")) {
      const plate = one(".se-plate");
      wipe.hidden = false;
      for (const range of all(".se-swipe input", plate)) {
        const reveal = () => {
          const percent = range.valueAsNumber;
          range.closest(".se-pair").style.setProperty("--split", percent + "%");
          range.setAttribute("aria-valuetext", percent + "% of 2025, " + (100 - percent) + "% of 2026");
        };
        range.addEventListener("input", reveal);
        reveal();
      }
      wipe.addEventListener("click", () => {
        const on = plate.classList.toggle("se-stack");
        wipe.setAttribute("aria-pressed", String(on));
        for (const el of all(".se-swipe,.se-hint", plate)) el.hidden = !on;
      });
    }
    window.addEventListener("hashchange", follow);
    window.addEventListener("pageshow", () => browse());
    browse(sections.some((s) => "#" + s.id === location.hash));
  }
  const compare = one("[data-compare]");
  function aim(v) {
    const angle = 10 * (1 - v / 100),
      t = (angle * Math.PI) / 180;
    one("[data-column]").setAttribute(
      "transform",
      "translate(" + -0.46 * v + " 0)",
    );
    for (const el of all("[data-toe]")) {
      const sign = Number(el.dataset.toe),
        cy = 175 + sign * 106;
      el.setAttribute(
        "transform",
        "rotate(" + sign * angle + " 414 " + cy + ")",
      );
      const x = 414 - 58 * Math.cos(t) + 34 * Math.sin(t);
      const y = cy - sign * (58 * Math.sin(t) + 34 * Math.cos(t));
      one('[data-link="' + sign + '"]').setAttribute(
        "d",
        "M322 " + (175 + sign * 34) + "L" + x + " " + y,
      );
    }
    for (const btn of all("[data-set]", compare))
      btn.setAttribute("aria-pressed", String(Number(btn.dataset.set) === v));
    return v === 100
      ? "Pulled · front tires parallel in this example"
      : v === 0
        ? "Normal · front tires point outward in this example"
        : "Pulling the column reduces toe-out";
  }
  if (compare) {
    compare.hidden = false;
    const input = one("[data-sim=primary]");
    for (const btn of all("[data-set]", compare))
      btn.addEventListener("click", () => {
        if (input) {
          input.value = btn.dataset.set;
          input.dispatchEvent(new Event("input", { bubbles: true }));
        } else {
          one("[data-result]").textContent = aim(Number(btn.dataset.set));
        }
      });
  }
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
  const vent = one(".k-vent");
  if (vent) {
    const diagram = vent.closest("figure");
    const buttons = all("[data-vent-set]", vent);
    const setVent = (covered) => {
      for (const button of buttons)
        button.setAttribute(
          "aria-pressed",
          String((button.dataset.ventSet === "1") === covered),
        );
      one("[data-bypass]", diagram).setAttribute(
        "opacity",
        covered ? "0" : "1",
      );
      one("[data-jet]", diagram).setAttribute("opacity", covered ? "1" : "0");
      one("[data-result]", vent).textContent = covered
        ? "Straight · The jet separates flow at the flap. Drag and rear downforce fall."
        : "Corner · Air exits the bypass. Flow stays attached to the flap.";
    };
    for (const button of buttons)
      button.addEventListener("click", () =>
        setVent(button.dataset.ventSet === "1"),
      );
    setVent(false);
    vent.hidden = false;
  }
  const controls = one(".k-controls");
  if (!controls) return;
  controls.hidden = false;
  const plate = one("[data-plate]").dataset.plate;
  const slider = one("[data-sim=primary]"),
    choice = one("select", controls),
    play = one("[data-play]");
  const transform = (el, value) => el.setAttribute("transform", value);
  // These charts use the same arithmetic as the controls and text readout.
  function mountChart() {
    const node = one("[data-plot]");
    if (!node) return () => {};
    node.hidden = false;
    if (plate === "pit") {
      const steps = [
        ["Settle", 0, 0.25],
        ["Loosen", 0.25, 0.55],
        ["Remove", 0.55, 0.95],
        ["Fit", 0.95, 1.4],
        ["Confirm", 1.4, 1.75],
        ["Release", 1.75, 2],
      ];
      node.innerHTML =
        '<div class="k-chart-head"><b>Four corners in parallel</b><span>Example · 2.00 s</span></div><div class="k-timing"></div><div class="k-phases"></div>';
      const timeline = one(".k-timing", node),
        phases = one(".k-phases", node);
      for (const [i, [name, begin, end]] of steps.entries()) {
        const marker = document.createElement("span");
        marker.textContent = name;
        const span = document.createElement("span");
        span.className = "k-sr";
        span.textContent = " " + begin + " to " + end + " s";
        marker.append(span);
        marker.style.setProperty("--phase", "var(--p" + i + ")");
        phases.append(marker);
      }
      for (const label of [
        "Front left",
        "Front right",
        "Rear left",
        "Rear right",
      ]) {
        const text = document.createElement("span"),
          lane = document.createElement("div");
        text.textContent = label;
        lane.className = "k-lane";
        for (const [i, [, begin, end]] of steps.entries()) {
          const bar = document.createElement("i");
          bar.style.width = (end - begin) * 50 + "%";
          bar.style.background = "var(--p" + i + ")";
          lane.append(bar);
        }
        timeline.append(text, lane);
      }
      const ticks = document.createElement("div");
      ticks.className = "k-ticks";
      for (const text of ["0", "0.5", "1.0", "1.5", "2 s"]) {
        const el = document.createElement("span");
        el.textContent = text;
        ticks.append(el);
      }
      timeline.append(ticks);
      const labels = all(":scope > span", phases);
      return (t) => {
        timeline.style.setProperty("--cursor", t * 50 + "%");
        for (const [i, [, begin, end]] of steps.entries())
          labels[i].classList.toggle(
            "is-now",
            t >= begin && (t < end || end === 2),
          );
      };
    }
    if (plate === "diff") {
      node.innerHTML =
        '<div class="k-chart-head"><b>Wheel speeds</b><span>rpm</span></div>';
      const bars = ["Inner", "Outer"].map((name, i) => {
        const row = document.createElement("div");
        row.className = "k-meter-row";
        row.innerHTML =
          '<span></span><div class="k-meter"><i></i></div><b></b>';
        one("span", row).textContent = name;
        node.append(row);
        return row;
      });
      return (lock) => {
        const rpm = Number(choice.value);
        models.diff(rpm, lock).forEach((n, i) => {
          one("i", bars[i]).style.width = (n / 1200) * 100 + "%";
          one("b", bars[i]).textContent = n.toFixed(1);
        });
      };
    }
    const wake = plate === "wake";
    const start = Number(slider.min),
      end = Number(slider.max);
    const ticks = wake ? [1, 2, 4, 6, 8] : [0, 1000, 2000, 3000];
    const values = wake ? models.wake : (v) => [100 * models.density(v)];
    const names = wake ? ["Drag", "Downforce"] : ["Air density"];
    const x = (v) => 42 + (330 * (v - start)) / (end - start),
      y = (n) => 16 + (100 - n) * 2.65;
    const make = (tag, attrs, txt) => {
      const e = document.createElementNS("http://www.w3.org/2000/svg", tag);
      for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
      if (txt != null) e.textContent = String(txt);
      return e;
    };
    const head = document.createElement("div");
    head.className = "k-chart-head";
    const heading = document.createElement("b");
    heading.textContent = wake
      ? "Recovery behind the lead car"
      : "Air density with altitude";
    const unit = document.createElement("span");
    unit.textContent = wake ? "Clean air = 100" : "Sea level = 100%";
    head.append(heading, unit);
    const svg = make("svg", {
      viewBox: "0 0 396 156",
      "aria-hidden": "true",
      class: "k-trend",
    });
    for (const n of [60, 80, 100]) {
      svg.append(
        make("path", { d: "M42 " + y(n) + "H372", class: "grid-line" }),
        make("text", { x: 33, y: y(n) + 4, "text-anchor": "end" }, n),
      );
    }
    for (const t of ticks)
      svg.append(make("text", { x: x(t), y: 144, "text-anchor": "middle" }, t));
    const cursor = make("line", { y1: 9, y2: 124, class: "chart-cursor" });
    svg.append(cursor);
    const legend = document.createElement("div");
    legend.className = "k-legend";
    const series = names.map((label, i) => {
      const points = [];
      for (let j = 0; j <= 72; j++) {
        const v = start + ((end - start) * j) / 72;
        points.push(x(v).toFixed(2) + "," + y(values(v)[i]).toFixed(2));
      }
      const dot = make("circle", { r: i ? 4.5 : 5, class: "series-" + i });
      svg.append(
        make("polyline", { points: points.join(" "), class: "series-" + i }),
        dot,
      );
      const item = document.createElement("span");
      legend.append(item);
      return { dot, item, label };
    });
    const axis = document.createElement("div");
    axis.className = "k-axis";
    axis.textContent = wake ? "Separation (car lengths)" : "Altitude (m)";
    node.append(head, svg, axis, legend);
    return (v) => {
      cursor.setAttribute("x1", x(v));
      cursor.setAttribute("x2", x(v));
      const nums = values(v);
      series.forEach(({ dot, item, label }, i) => {
        dot.setAttribute("cx", x(v));
        dot.setAttribute("cy", y(nums[i]));
        item.textContent = label + " " + nums[i].toFixed(1) + (wake ? "" : "%");
      });
    };
  }
  const syncPlot = mountChart();
  let frame = 0;
  function update() {
    const v = slider.valueAsNumber;
    let info = "";
    for (const el of all("[data-sim]"))
      one(".k-value", el.parentNode).textContent =
        plate === "pit" ? el.valueAsNumber.toFixed(2) + " s" : el.value;
    switch (plate) {
      case "toe":
        info = aim(v);
        break;
      case "flex": {
        const rear = one("[data-topic]").dataset.topic === "mini-drs";
        const tip = 150 + v * (rear ? -0.55 : 0.65);
        one("[data-bend]").setAttribute(
          "d",
          "M62 " + tip + "Q204 150 340 150Q476 150 618 " + tip,
        );
        info =
          v === 0
            ? "Reference shape · no applied load"
            : (rear
                ? "The gap opens at the outer ends · "
                : "Both tips move down · ") +
              v +
              "% relative load";
        break;
      }
      case "wing": {
        const direction = one("[data-topic]").dataset.topic === "rb22" ? -1 : 1;
        transform(
          one("[data-flap]"),
          "rotate(" + v * direction * 1.48 + " 592 67)",
        );
        info =
          v === 100
            ? "Straight configuration"
            : v === 0
              ? "Corner configuration"
              : "Moving between positions";
        break;
      }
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
          " · Downforce " +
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
              sign * 28 * Math.max(0, 1 - Math.abs(v - 0.95) / 0.4) +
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
    syncPlot(v);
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
