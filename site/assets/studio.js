(() => {
  "use strict";
  const $ = (id) => document.getElementById(id),
    out = $("out"),
    query = new URLSearchParams(location.search);
  const views = {
    director: "Race director",
    map: "Circuit 3D",
    heat: "Lap heatmap",
    strategy: "Strategy",
    dna: "Driver DNA",
    title: "Championship",
    globe: "World tour",
    detective: "Race detective",
    passport: "My passport",
  };
  let view = Object.hasOwn(views, query.get("view"))
      ? query.get("view")
      : "director",
    race =
      Archive.races.find((r) => r.id === +query.get("session")) ||
      Archive.races.at(-1);
  let store = {},
    sessionOnly = false;
  try {
    store = JSON.parse(localStorage.getItem("ri-book")) || {};
  } catch {
    sessionOnly = true;
  }
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const esc = (s) =>
    String(s ?? "").replace(/[&<>"']/g, (x) => "&#" + x.charCodeAt(0) + ";");
  const button = (id, text) => '<button id="' + id + '">' + text + "</button>";
  const action = (id, fn) => ($(id).onclick = fn);
  const options = (items, v) =>
    items
      .map(
        ([k, label]) =>
          '<option value="' +
          esc(k) +
          '" ' +
          (String(v) === String(k) ? "selected" : "") +
          ">" +
          esc(label) +
          "</option>",
      )
      .join("");
  const select = (id, label, items, v) =>
    "<label>" +
    label +
    '<select id="' +
    id +
    '">' +
    options(items, v) +
    "</select></label>";
  const stats = (items) =>
    "<div class=stats>" +
    items
      .map(
        ([label, v]) =>
          "<div><small>" + esc(label) + "</small><b>" + esc(v) + "</b></div>",
      )
      .join("") +
    "</div>";
  const link = (v, label) =>
    '<a href="studio.html?session=' +
    race.id +
    "&view=" +
    v +
    '">' +
    label +
    " ↗</a>";
  const fmt = (s) =>
    s > 0
      ? Math.floor(s / 60) + ":" + (s % 60).toFixed(3).padStart(6, "0")
      : "—";
  const clock = (s) => new Date(s * 1000).toISOString().slice(11, 19);
  const driver = (d) => driverNames[d] || d;
  const choices = () =>
    race.drivers.map((d) => [d[0], d[0] + " · " + driver(d[0])]);
  const med = (a) => {
    if (!a.length) return null;
    const b = [...a].sort((a, b) => a - b);
    return (
      (b[Math.floor((b.length - 1) / 2)] + b[Math.floor(b.length / 2)]) / 2
    );
  };
  const color = {
    SOFT: "#ff5047",
    MEDIUM: "#ffcc42",
    HARD: "#eee",
    INTERMEDIATE: "#43d091",
    WET: "#579bff",
  };
  const pos = (r) => Ghost.keys.indexOf(r.key),
    layouts = lapLayouts.concat(archiveLayouts);
  const shown = (r) => r.year + " · " + r.city + (r.sprint ? " · Sprint" : "");
  const tyre = (num, n) =>
    pack.stints.find(
      (s) => s.driver_number === num && s.lap_start <= n && s.lap_end >= n,
    )?.compound || "—";
  const stop = () => {
    dispose();
    dispose = () => {};
    keys = () => {};
  };
  let generation = 0,
    pack,
    model,
    layout,
    events,
    weather,
    dispose = () => {},
    keys = () => {},
    cursor = Math.max(0, +query.get("t") || 0),
    focus = query.get("driver"),
    passport,
    ci;
  const cache = new Map();
  function read(url) {
    if (!cache.has(url))
      cache.set(
        url,
        fetch(url)
          .then((r) => {
            if (!r.ok) throw Error("Data unavailable");
            return r.json();
          })
          .catch((e) => {
            cache.delete(url);
            throw e;
          }),
      );
    return cache.get(url);
  }
  function save() {
    try {
      localStorage.setItem("ri-book", JSON.stringify(store));
    } catch {
      sessionOnly = true;
    }
    if (sessionOnly)
      $("status").textContent =
        "Storage unavailable. Changes last for this tab.";
  }
  const filters = {
    director: ["cam", "speed", "labels", "tail"],
    map: ["venue", "camera", "layer", "travel"],
    heat: ["metric"],
    title: ["year", "slide", "kind", "sprint", "swap"],
    strategy: ["car", "rival", "compound", "pit", "other", "loss", "sc"],
    dna: ["pilot", "compare"],
  };
  let initial = true;
  function url() {
    const q = new URLSearchParams({ session: race.id, view });
    if (view === "director") {
      q.set("t", cursor.toFixed(1));
      if (focus) q.set("driver", focus);
    }
    for (const id of filters[view] || []) {
      const el = $(id);
      if (el) q.set(id, el.type === "checkbox" ? Number(el.checked) : el.value);
    }
    return location.pathname + "?" + q;
  }
  function go(
    v,
    r = race,
    t = r === race ? cursor : 0,
    d = r === race ? focus : null,
  ) {
    view = v;
    race = r;
    cursor = t;
    focus = d;
    render();
  }
  function mark() {
    passport = store[race.id] ??= {};
    $("bookmark").textContent = passport.saved ? "★ Saved" : "☆ Save";
  }
  action("bookmark", () => {
    passport.saved = !passport.saved;
    save();
    mark();
    if (view === "passport") render();
  });
  action("pdf", () => print());
  action("share", async () => {
    history.replaceState(null, "", url());
    try {
      await navigator.clipboard.writeText(location.href);
      $("status").textContent = "Studio link copied.";
    } catch {
      $("status").textContent = location.href;
    }
  });
  $("race").innerHTML = options(
    [...Archive.races].reverse().map((r) => [r.id, shown(r)]),
    race.id,
  );
  $("race").onchange = (e) =>
    go(
      view,
      Archive.races.find((r) => r.id === +e.target.value),
    );
  $("tabs").innerHTML = Object.entries(views)
    .map(([id, label]) => button("tab-" + id, label))
    .join("");
  for (const id in views) action("tab-" + id, () => go(id));
  function palette() {
    const q = $("search").value.toLowerCase();
    $("results").replaceChildren();
    for (const [name, fn] of [
      ...Object.entries(views).map(([v, n]) => [n, () => go(v)]),
      ...[...Archive.races].reverse().map((r) => [shown(r), () => go(view, r)]),
    ]
      .filter((x) => x[0].toLowerCase().includes(q))
      .slice(0, 14)) {
      const b = document.createElement("button");
      b.textContent = name;
      b.onclick = () => {
        $("jump").close();
        fn();
      };
      $("results").append(b);
    }
  }
  action("command", () => {
    $("jump").showModal();
    $("search").value = "";
    palette();
    $("search").focus();
  });
  $("search").oninput = palette;
  document.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      $("command").click();
    } else if (
      !$("jump").open &&
      !e.target.closest("button,select,textarea,input,a")
    )
      keys(e);
  });
  function download(name, s, type = "text/plain") {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([s], { type }));
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  async function render() {
    const gen = ++generation;
    stop();
    out.innerHTML = "";
    mark();
    $("race").value = race.id;
    $("ghost").href = "replay.html?session=" + race.id + "&mode=ghost";
    for (const id in views)
      $("tab-" + id).setAttribute("aria-pressed", view === id);
    const tab = $("tab-" + view);
    $("tabs").scrollLeft = tab.offsetLeft - $("tabs").clientWidth / 2;
    history.replaceState(null, "", url());
    $("status").textContent = "Opening " + shown(race) + "…";
    try {
      ci = pos(race);
      layout = layouts[ci];
      const [records, timing] = await Promise.all([
        read("assets/notices.json"),
        ["director", "heat", "strategy", "dna", "detective"].includes(view)
          ? Archive.snapshot(race)
          : null,
      ]);
      if (gen !== generation) return;
      [events, weather] = records[race.id];
      pack = timing;
      if (pack)
        model = Ghost.build(
          race,
          pack,
          race.drivers.map((d) => d[0]),
          1,
          race.laps,
          layout,
          openingLaps,
          true,
        );
      else if (
        ["director", "heat", "strategy", "dna", "detective"].includes(view)
      )
        throw Error("Timing could not be loaded.");
      passport.seen = Date.now();
      save();
      $("status").textContent =
        shown(race) +
        "  /  " +
        race.laps +
        " laps  ·  " +
        race.date +
        (weather
          ? "  ·  " +
            weather[0] +
            "°C air  /  " +
            weather[1] +
            "°C track near the start"
          : "") +
        (sessionOnly ? " · Temporary session" : "");
      await {
        director,
        map,
        heat,
        strategy,
        dna,
        title,
        globe,
        detective,
        passport: book,
      }[view](gen);
      if (gen !== generation) return;
      if (initial) {
        initial = false;
        for (const id of filters[view] || []) {
          const el = $(id),
            value = query.get(id);
          if (!el || value === null || view === "map") continue;
          if (el.type === "checkbox") el.checked = value === "1";
          else if (el.tagName === "SELECT") {
            if (!Array.from(el.options).some((o) => o.value === value))
              continue;
            el.value = value;
          } else if (
            Number.isFinite(+value) &&
            +value >= +el.min &&
            +value <= +el.max
          )
            el.value = value;
          else continue;
          el.dispatchEvent(new Event("input", { bubbles: true }));
          el.dispatchEvent(new Event("change", { bubbles: true }));
        }
      }
      history.replaceState(null, "", url());
    } catch (e) {
      if (gen === generation) {
        stop();
        out.innerHTML =
          "<div class=box>This view needs saved race data. Check your connection. " +
          button("retry", "Try again") +
          "</div>";
        action("retry", render);
        console.warn(e);
      }
    }
  }
  function points(s) {
    const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
    p.setAttribute("d", s);
    const length = p.getTotalLength();
    return Array.from({ length: 401 }, (_, i) =>
      p.getPointAtLength((length * i) / 400),
    );
  }
  function at(samples, f) {
    const n = Math.min(399, Math.floor(400 * f)),
      t = 400 * f - n,
      a = samples[n],
      b = samples[n + 1];
    return [a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t];
  }
  function director() {
    const m = model,
      paths = layout.s.map(points),
      curves = sectorCurves[ci + 1];
    if (initial && !query.has("t"))
      cursor = m.marks.find((x) => x.n === 3)?.t || 0;
    cursor = Math.min(cursor, m.span);
    if (!m.cars.some((c) => c.code === focus)) focus = m.cars[0].code;
    const flags = events
      .filter((e) => e[0] >= m.start - 1 && e[0] <= m.start + m.span)
      .sort((a, b) => a[0] - b[0]);
    const jumps = [
      ...m.battles
        .slice(0, 6)
        .map((b) => [
          b.t,
          "L" + b.n + " · " + b.pair + " · " + b.gap.toFixed(3) + "s",
        ]),
      ...m.stops.map((s) => [s.t, "L" + s.n + " · " + s.code + " pit lap"]),
    ];
    out.innerHTML =
      '<div class=split><div style="min-width:0"><div class="controls">' +
      button("play", "▶ Play") +
      button("startClock", "↺ Start") +
      "<b id=timer></b>" +
      select(
        "speed",
        "Clock",
        [1, 5, 15, 30, 60, 120].map((n) => [n, n + "×"]),
        30,
      ) +
      select("cam", "Camera", [
        ["all", "Field"],
        ["follow", "Follow"],
        ["auto", "Auto battle"],
        ["inset", "Split view"],
      ]) +
      button("full", "⛶ Fullscreen") +
      button("frame", "PNG") +
      "</div><div class=screen id=circuit></div><div class=controls>" +
      button("prev", "−10s") +
      '<input type=range id=seek min=0 max="' +
      m.span +
      '" step=.01 aria-label="Race time">' +
      button("next", "+10s") +
      "</div><div class=ticker id=ticker></div><div class=controls>" +
      select("notices", "Race control", [
        ["", "Jump to a message"],
        ...flags.map((e, i) => [i, "L" + (e[1] || "–") + " · " + e[3]]),
      ]) +
      select("labels", "Labels", [
        ["focus", "Selected"],
        ["all", "All"],
        ["none", "None"],
      ]) +
      select("tail", "Trails", [
        [1, "Short"],
        [3, "Long"],
        [0, "Off"],
      ]) +
      button("corners", "Turns") +
      "</div><div class=rail id=highlights></div></div><div class=box><div class=call>Timing tower · select a driver</div><h2 id=leader>Starting grid</h2><small>Interval at last common line · Grid Δ · Tyre · Stops</small><div class=tower id=tower></div><p id=readout></p></div></div><p class=muted>" +
      m.cars.length +
      " timed cars · Positions modeled between recorded crossings on a " +
      layout.year +
      " reference lap. Pit laps follow the main line. Gaps in coverage stay blank. Δ uses grid position. Race control shows the latest recorded message." +
      (m.missing.length
        ? " Missing timing for " + m.missing.join(", ") + "."
        : "") +
      " Space plays, arrows seek, 1–4 change cameras.</p>";
    drawRacingLine($("circuit"), layout);
    const svg = $("circuit").firstChild,
      ns = svg.namespaceURI;
    const mini = document.createElement("div");
    mini.className = "inset";
    $("circuit").append(mini);
    const node = (name, attrs) => {
      const n = document.createElementNS(ns, name);
      for (const k in attrs) n.setAttribute(k, attrs[k]);
      svg.append(n);
      return n;
    };
    const glyphs = m.cars.map((car, i) => {
      const hue =
        ["#ff4841", "#fafafa", "#ffb82a", "#4ae4ff", "#72ff99"][i] ||
        "hsl(" + Math.round((i * 137.51) % 360) + " 88% 70%)";
      const trail = node("polyline", {
          fill: "none",
          stroke: hue,
          "stroke-width": 6,
          opacity: 0.8,
        }),
        dot = node("circle", {
          r: 6,
          fill: hue,
          stroke: "#000",
          "stroke-width": 2,
        }),
        tag = node("text", {
          "font-size": 18,
          "font-weight": 800,
          fill: hue,
          stroke: "#101014",
          "stroke-width": 5,
          "paint-order": "stroke",
        });
      tag.textContent = car.code;
      const b = document.createElement("button");
      b.style.setProperty("--c", hue);
      b.onclick = () => {
        focus = car.code;
        if ($("cam").value === "auto") $("cam").value = "follow";
        draw();
      };
      $("tower").append(b);
      return {
        car,
        trail,
        dot,
        tag,
        b,
        grid: race.drivers.find((d) => d[0] === car.code)[7],
      };
    });
    function xy({ sector: k, f }) {
      const n = f * 40,
        i = Math.min(39, Math.floor(n)),
        c = curves[k];
      return at(paths[k], (c[i] + (c[i + 1] - c[i]) * (n - i)) / 10000);
    }
    let running = false,
      raf,
      last = 0,
      auto = -1,
      updated = -1;
    function draw() {
      const now = m.start + cursor,
        cam = $("cam").value;
      const field = glyphs
        .map((g) => {
          const car = g.car,
            s = Ghost.state(car, now),
            l = s.lap,
            done = car.laps.filter((a) => a.end <= now);
          return {
            ...g,
            s,
            l,
            last: done.at(-1),
            stops: done.filter((a) => a.into).length,
            progress: l ? l.n - 1 + (s.sector + s.f) / 3 : done.at(-1)?.n || 0,
            point: l ? xy(s) : null,
          };
        })
        .sort(
          (a, b) =>
            b.progress - a.progress ||
            (a.last?.end || Infinity) - (b.last?.end || Infinity),
        );
      if (cam === "auto" && Math.abs(cursor - auto) > 18) {
        const pair = field
          .filter((a) => a.point)
          .map((a, i, all) => [
            a,
            i ? all[i - 1].progress - a.progress : Infinity,
          ])
          .sort((a, b) => a[1] - b[1]);
        if (pair.length) focus = pair[0][0].car.code;
        auto = cursor;
      }
      const selected = field.find((a) => a.car.code === focus);
      const boxes = [];
      field.forEach((g, i) => {
        const { car: c, point: p, dot, trail, tag, l, b, s } = g,
          active = c.code === focus;
        for (const n of [dot, trail, tag])
          n.setAttribute("visibility", p ? "visible" : "hidden");
        if (p) {
          dot.setAttribute("cx", p[0]);
          dot.setAttribute("cy", p[1]);
          dot.setAttribute("r", active ? 8 : 5);
          const trace = [];
          if (+$("tail").value)
            for (let j = 8; j >= 0; j--) {
              const q = Ghost.state(c, now - (j * +$("tail").value) / 8);
              if (q.lap) trace.push(xy(q).join(","));
            }
          trail.setAttribute("points", trace.join(" "));
          const label = $("labels").value;
          if (label === "all" || (label === "focus" && active)) {
            let y = p[1] - 11;
            while (
              boxes.some(
                (a) => Math.abs(a[0] - p[0]) < 48 && Math.abs(a[1] - y) < 19,
              )
            )
              y -= 20;
            boxes.push([p[0], y]);
            tag.setAttribute("x", p[0] + 8);
            tag.setAttribute("y", y);
          } else tag.setAttribute("visibility", "hidden");
        }
        let gap = i ? "—" : "LEAD";
        if (i) {
          const prev = field[i - 1].car;
          for (let j = g.last?.n || 0; j > 0; j--) {
            const a = c.byLap.get(j),
              z = prev.byLap.get(j);
            if (a && z && z.end <= now) {
              gap =
                (a.end - z.end >= 0 ? "+" : "") + (a.end - z.end).toFixed(2);
              break;
            }
          }
        }
        const compound = tyre(c.num, l?.n || g.last?.n),
          delta = g.grid ? g.grid - i - 1 : null;
        b.style.order = i;
        b.setAttribute("aria-pressed", active);
        const line =
          "<span>" +
          (i + 1) +
          "</span><strong>" +
          c.code +
          "</strong><span>" +
          (s.label ? esc(s.label) : gap) +
          "</span><span>" +
          (delta === null ? "–" : (delta > 0 ? "+" : "") + delta) +
          '</span><span style="color:' +
          (color[compound] || "#aaa") +
          '">' +
          esc(compound[0]) +
          "</span><span>" +
          g.stops +
          "</span>";
        if (b.innerHTML !== line) b.innerHTML = line;
      });
      if (selected.point) {
        svg.append(selected.dot, selected.tag);
      }
      const box = (p, w) =>
        [p[0] - w / 2, p[1] - w * 0.31, w, w * 0.62].join(" ");
      svg.setAttribute(
        "viewBox",
        selected.point && ["follow", "auto"].includes(cam)
          ? box(selected.point, 380)
          : "0 0 1000 620",
      );
      mini.hidden = cam !== "inset" || !selected.point;
      if (!mini.hidden && (Math.abs(cursor - updated) > 0.16 || !running)) {
        const copy = svg.cloneNode(true);
        copy.setAttribute("viewBox", box(selected.point, 260));
        mini.replaceChildren(copy);
        updated = cursor;
      }
      $("leader").textContent =
        "Lap " +
        Math.min(race.laps, Math.floor(field[0].progress) + 1) +
        " / " +
        race.laps;
      $("readout").textContent =
        driver(focus) +
        " · " +
        (selected.l
          ? "Lap " +
            selected.l.n +
            " / S" +
            (selected.s.sector + 1) +
            " · " +
            tyre(selected.car.num, selected.l.n) +
            (selected.l.into ? " · Pit lap" : "")
          : selected.s.label);
      $("seek").value = cursor;
      $("timer").textContent = clock(cursor);
      const message = flags.findLast((e) => e[0] <= now);
      $("ticker").textContent = message
        ? clock(message[0]) + " UTC  ·  " + message[3]
        : "Race control · Waiting for first message";
    }
    $("tower").style.cssText = "display:flex;flex-direction:column";
    function seek(t) {
      cursor = Math.max(0, Math.min(m.span, t));
      draw();
    }
    function tick(ts) {
      if (ts - last >= 40) {
        seek(cursor + Math.min(0.2, (ts - last) / 1000) * +$("speed").value);
        last = ts;
      }
      if (cursor >= m.span) toggle(false);
      else raf = requestAnimationFrame(tick);
    }
    function toggle(on) {
      running = on;
      cancelAnimationFrame(raf);
      $("play").textContent = on ? "Ⅱ Pause" : "▶ Play";
      if (on) {
        if (cursor >= m.span) cursor = 0;
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }
    }
    action("startClock", () => seek(0));
    action("play", () => toggle(!running));
    action("prev", () => seek(cursor - 10));
    action("next", () => seek(cursor + 10));
    action("corners", () => {
      $("circuit").classList.toggle("hide");
      draw();
    });
    action("full", async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await out.requestFullscreen();
      } catch {
        $("status").textContent = "Fullscreen is unavailable in this browser.";
      }
    });
    action("frame", () => {
      const snap = svg.cloneNode(true);
      snap.setAttribute("width", "1600");
      snap.setAttribute("height", "992");
      const image = new Image();
      image.onload = () => {
        const c = document.createElement("canvas");
        c.width = 1600;
        c.height = 1060;
        const ctx = c.getContext("2d");
        ctx.fillStyle = "#16161a";
        ctx.fillRect(0, 0, 1600, 1060);
        ctx.drawImage(image, 0, 0);
        ctx.font = "bold 28px sans-serif";
        ctx.fillStyle = "white";
        ctx.fillText(
          shown(race) +
            "   /   " +
            $("leader").textContent +
            "   /   " +
            focus +
            "   /   Modeled replay · OpenF1",
          40,
          1030,
        );
        c.toBlob((blob) => download("race.png", blob, "image/png"));
      };
      image.src =
        "data:image/svg+xml;charset=utf-8," +
        encodeURIComponent(new XMLSerializer().serializeToString(snap));
    });
    $("seek").oninput = (e) => seek(+e.target.value);
    $("notices").onchange = (e) => {
      if (e.target.value !== "") seek(flags[e.target.value][0] - m.start);
    };
    for (const id of ["labels", "cam", "tail"])
      $(id).onchange = () => {
        auto = -100;
        draw();
      };
    for (const [t, name] of jumps) {
      const b = document.createElement("button");
      b.textContent = name;
      b.onclick = () => seek(t);
      $("highlights").append(b);
    }
    keys = (e) => {
      if (e.key === " ") {
        e.preventDefault();
        toggle(!running);
      } else if (["ArrowLeft", "ArrowRight"].includes(e.key))
        seek(cursor + (e.key === "ArrowRight" ? 10 : -10));
      else if (/^[1-4]$/.test(e.key)) {
        $("cam").selectedIndex = +e.key - 1;
        $("cam").onchange();
      }
    };
    dispose = () => cancelAnimationFrame(raf);
    draw();
  }

  function heat() {
    out.innerHTML =
      "<div class=box><div class=call>Strategy wall</div><h2>Every lap, side by side</h2><div class=controls>" +
      select("metric", "Shade by", [
        ["time", "Lap pace"],
        ["1", "Sector 1"],
        ["2", "Sector 2"],
        ["3", "Sector 3"],
        ["position", "Crossing order"],
        ["tyre", "Compound"],
      ]) +
      button("csv", "CSV ↓") +
      "</div><p class=muted>Green is fastest, red is slowest within the same lap. Bottom lines show tyres. P marks a pit lap, ⚑ a recorded flag. Pick a cell to join the race.</p><div id=grid class=scroll></div></div>";
    const cols = Array.from({ length: race.laps }, (_, i) => i + 1);
    const all = model.cars.map((c) =>
      cols.map((n) => {
        const lap = c.byLap.get(n),
          row = pack.laps.find(
            (l) => l.driver_number === c.num && l.lap_number === n,
          );
        if (!lap) return null;
        const order =
          model.cars.filter((o) => o.byLap.get(n)?.end < lap.end).length + 1;
        return {
          lap,
          order,
          time: row?.lap_duration,
          tyre: tyre(c.num, n),
          row,
          flags: events
            .filter((e) => e[2] && e[1] === n)
            .map((e) => e[2])
            .filter((x, i, a) => a.indexOf(x) === i)
            .join(" "),
        };
      }),
    );
    function refresh() {
      const k = $("metric").value;
      const vals = all.map((row) =>
        row.map((x) =>
          !x
            ? null
            : k === "position"
              ? x.order
              : k === "time"
                ? x.time
                : x.row?.["duration_sector_" + k],
        ),
      );
      const limits = cols.map((n, j) => {
        const a = vals.map((v) => v[j]).filter((v) => v > 0);
        return [Math.min(...a), Math.max(...a)];
      });
      $("grid").innerHTML =
        "<table class=matrix><thead><tr><th>Car</th>" +
        cols.map((n) => "<th>L" + n + "</th>").join("") +
        "</tr></thead><tbody>" +
        all
          .map(
            (row, i) =>
              "<tr><td>" +
              model.cars[i].code +
              "</td>" +
              row
                .map((x, j) => {
                  if (!x) return "<td>—</td>";
                  const v = vals[i][j],
                    [lo, hi] = limits[j],
                    rubber = color[x.tyre] || "#777";
                  const label =
                    k === "tyre"
                      ? x.tyre
                      : v
                        ? k === "position"
                          ? "P" + v
                          : v.toFixed(2)
                        : "—";
                  return (
                    '<td><button data-j="' +
                    j +
                    '" data-i="' +
                    i +
                    '" title="' +
                    esc(
                      model.cars[i].code +
                        " · L" +
                        (j + 1) +
                        " · " +
                        x.tyre +
                        " " +
                        x.flags,
                    ) +
                    '" style="--rubber:' +
                    rubber +
                    ";background:" +
                    (v
                      ? "hsl(" +
                        135 * (1 - (v - lo) / (hi - lo || 1)) +
                        " 50% 22%)"
                      : "#29292c") +
                    '">' +
                    label +
                    (x.lap.into ? " P" : "") +
                    (x.flags ? " ⚑" : "") +
                    "</button></td>"
                  );
                })
                .join("") +
              "</tr>",
          )
          .join("") +
        "</tbody></table>";
    }
    $("grid").onclick = (e) => {
      const d = e.target.closest("button")?.dataset;
      if (d)
        go(
          "director",
          race,
          all[d.i][d.j].lap.start - model.start,
          model.cars[d.i].code,
        );
    };
    action("csv", () =>
      download(
        "laps-" + race.id + ".csv",
        [
          "Driver,Lap,Time,S1,S2,S3,Crossing order,Tyre,Pit lap,Flags",
          ...all.flatMap((row, i) =>
            row.flatMap((x) =>
              x
                ? [
                    [
                      model.cars[i].code,
                      x.lap.n,
                      x.time,
                      ...[1, 2, 3].map((k) => x.row?.["duration_sector_" + k]),
                      x.order,
                      x.tyre,
                      x.lap.into,
                      x.flags,
                    ].join(","),
                  ]
                : [],
            ),
          ),
        ].join("\r\n"),
        "text/csv",
      ),
    );
    $("metric").onchange = refresh;
    refresh();
  }
  function strategy() {
    const cars = model.cars.filter((c) => c.laps.length >= 5),
      list = cars.map((c) => [c.code, driver(c.code)]);
    out.innerHTML =
      "<div class=box><div class=call>What if · one-stop simulation</div><h2>Box now or go long?</h2><div class=controls>" +
      select("car", "Your driver", list) +
      select("rival", "Rival", list, list[1][0]) +
      select(
        "compound",
        "New set",
        Object.keys(color)
          .slice(0, 3)
          .map((x) => [x, x]),
        "HARD",
      ) +
      '<label>Pit lap<input type=number id=pit min=1 max="' +
      (race.laps - 1) +
      '" value="' +
      Math.round(0.42 * race.laps) +
      '"></label><label>Rival pits<input id=other type=number min=1 max="' +
      (race.laps - 1) +
      '" value="' +
      Math.round(0.49 * race.laps) +
      '"></label><label>Green pit loss (s)<input type=number id=loss value=22 min=5 max=60></label><label>Safety car lap (0 off)<input type=number id=sc min=0 max="' +
      race.laps +
      '" value=0></label></div><div id=answer></div><details><summary>Model assumptions</summary><p>500 seeded trials over the scheduled distance. Baseline pace uses each driver’s median timed lap without pit entry or exit. Both start on mediums. The rival switches to hard. Soft, medium and hard add −0.6, 0 and 0.35 seconds with 0.10, 0.055 and 0.035 seconds of wear per lap of age. Each stint varies wear by ±25%. Each lap adds independent ±0.6 s noise. A stop on the selected safety car lap costs 55% of green loss. Traffic, field compression and retirements are excluded. This is a teaching model.</p></details></div>';
    function run() {
      const a = $("car").value,
        b = $("rival").value,
        p = +$("pit").value,
        q = +$("other").value,
        s = +$("sc").value;
      if (
        a === b ||
        [...out.querySelectorAll("input")].some(
          (i) => !i.value || !i.validity.valid,
        )
      ) {
        $("answer").textContent =
          "Pick two different drivers and valid whole numbers.";
        return;
      }
      const base = (k) =>
        med(
          cars
            .find((c) => c.code === k)
            .laps.filter((l) => !l.into && !l.out && l.end - l.start < 300)
            .map((l) => l.end - l.start),
        );
      if (!base(a) || !base(b)) {
        $("answer").textContent = "Too few timed laps.";
        return;
      }
      let seed = 42;
      const rnd = () =>
        (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296;
      const wear = {
          SOFT: [-0.6, 0.1],
          MEDIUM: [0, 0.055],
          HARD: [0.35, 0.035],
        },
        loss = +$("loss").value;
      function stint(n, k) {
        const [off, deg] = wear[k];
        let sum = n * off + ((n * (n - 1)) / 2) * deg * (0.75 + 0.5 * rnd());
        for (let i = 0; i < n; i++) sum += (rnd() - 0.5) * 1.2;
        return sum;
      }
      const cost = (n, k) =>
        stint(n, "MEDIUM") +
        stint(race.laps - n, k) +
        loss * (n === s ? 0.55 : 1);
      const diff = (base(a) - base(b)) * race.laps;
      const sims = Array.from(
        { length: 500 },
        () => diff + cost(p, $("compound").value) - cost(q, "HARD"),
      ).sort((a, b) => a - b);
      const win = sims.filter((x) => x < 0).length / 5;
      $("answer").innerHTML =
        stats([
          [a + " ahead", win.toFixed(1) + "%"],
          ["Median " + a + " − " + b, med(sims).toFixed(1) + " s"],
          [
            "10–90% of trials",
            sims[50].toFixed(1) + " to " + sims[449].toFixed(1) + " s",
          ],
        ]) +
        '<div style="background:#555;height:16px"><div style="background:#ff4138;height:100%;width:' +
        win +
        '%"></div></div><p>' +
        a +
        " " +
        (p < q
          ? "tries the undercut"
          : p === q
            ? "covers the rival"
            : "stays out longer") +
        ". " +
        a +
        " starts from " +
        fmt(base(a)) +
        " pace, " +
        b +
        " from " +
        fmt(base(b)) +
        ". Negative gaps favor " +
        a +
        ".</p>" +
        link("heat", "See the recorded stints");
    }
    out.oninput = run;
    dispose = () => (out.oninput = null);
    run();
  }
  function ranks(rows) {
    const max = Math.max(...rows.map((d) => d[1]), 1);
    return rows
      .map(
        ([n, v], i) =>
          "<div class=rank><span>" +
          (i + 1) +
          " · " +
          esc(n) +
          '</span><b style="width:' +
          Math.max(0, (100 * v) / max) +
          '%"></b><span>' +
          v +
          "</span></div>",
      )
      .join("");
  }
  async function title(gen) {
    const data = await read("assets/table.json");
    if (gen !== generation) return;
    out.innerHTML =
      "<div class=box><div class=call>Time machine · 2016–2026</div><h2 id=round></h2><div class=controls>" +
      select(
        "year",
        "Season",
        Object.keys(data)
          .reverse()
          .map((x) => [x, x]),
        race.year,
      ) +
      select("kind", "Championship", [
        [1, "Drivers"],
        [2, "Constructors"],
      ]) +
      button("animate", "▶ Season") +
      "<input class=wide id=slide type=range min=1 aria-label=Round><label><span><input id=sprint type=checkbox> Remove Sprint points</span></label></div><div class=controls>" +
      select("swap", "Scenario for this round", []) +
      "</div><p id=verdict></p><div id=bars></div><p class=muted>Winner swaps exchange awarded Grand Prix points with the selected finisher at this round. Ties keep the published order. This scenario leaves all other results unchanged.</p></div>";
    let timer;
    function score() {
      const n = +$("slide").value,
        rounds = data[$("year").value],
        r = rounds[n - 1],
        k = +$("kind").value,
        original = r[k],
        map = new Map(original);
      const add = (d, pts) => {
        if (d && map.has(d[k - 1])) map.set(d[k - 1], map.get(d[k - 1]) + pts);
      };
      if ($("sprint").checked)
        for (const ev of rounds.slice(0, n))
          for (const d of ev[4]) add(d, -d[2]);
      const win = r[3][0],
        other = r[3][+$("swap").value];
      if (other) {
        const diff = win[2] - other[2];
        add(win, -diff);
        add(other, diff);
      }
      const result = [...map].sort((a, b) => b[1] - a[1]);
      $("bars").innerHTML = ranks(result);
      $("verdict").textContent =
        "Published leader · " +
        original[0][0] +
        "   /   " +
        (n === rounds.length ? "Final leader" : "After round " + n) +
        " · " +
        result[0][0] +
        " by " +
        (result[0][1] - result[1][1]).toFixed(1) +
        " pts";
    }
    function step() {
      const n = +$("slide").value,
        r = data[$("year").value][n - 1];
      $("round").textContent =
        "R" +
        n +
        " · " +
        (r[0] === "united-states"
          ? "Austin, Texas"
          : r[0].replaceAll("-", " ").toUpperCase());
      $("swap").innerHTML = options(
        r[3]
          .map((d, i) => [
            i,
            i ? "Give " + d[0] + " the win" : "Recorded winner · " + d[0],
          ])
          .filter(([i]) => /^\d+$/.test(r[3][i][3])),
      );
      score();
    }
    function init() {
      const y = +$("year").value;
      $("slide").max = data[y].length;
      $("slide").value = y === race.year ? race.round : data[y].length;
      step();
    }
    function pause() {
      clearInterval(timer);
      timer = null;
      $("animate").textContent = "▶ Season";
    }
    action("animate", () => {
      if (timer) return pause();
      $("slide").value = 1;
      step();
      $("animate").textContent = "Pause";
      timer = setInterval(() => {
        if ($("slide").value === $("slide").max) return pause();
        $("slide").stepUp();
        step();
      }, 1200);
    });
    $("slide").oninput = step;
    $("year").onchange = init;
    for (const id of ["swap", "kind", "sprint"]) $(id).onchange = score;
    dispose = pause;
    init();
  }
  async function dna(gen) {
    const table = (await read("assets/table.json"))[race.year];
    if (gen !== generation) return;
    out.innerHTML =
      "<div class=box><div class=call>Driver DNA · pace and consistency</div><div class=controls>" +
      select("pilot", "Driver", choices(), focus || race.drivers[0][0]) +
      select("compare", "Compare", choices()) +
      "</div><div class=split id=profiles></div><p class=muted>Race pace uses timed laps excluding pit entry and exit. Spread is median absolute deviation. Smaller values indicate steadier laps. Season form follows classified Grand Prix finishes through this round. Brake data are only shown for saved Yas Marina 2026 lap 24 samples.</p></div>";
    const traces =
      race.id === 11436 ? await read("assets/yas-11436-24.json") : {};
    if (gen !== generation) return;
    const teams = new Map(table[race.round - 1][3].map((d) => [d[0], d[1]]));
    const team = (code) => teams.get(driver(code));
    function statsFor(code) {
      const c = model.cars.find((c) => c.code === code),
        times = (c?.laps || [])
          .filter((l) => !l.into && !l.out && l.end - l.start < 300)
          .map((l) => l.end - l.start),
        pace = med(times);
      const form = table
        .slice(0, race.round)
        .map((r) => r[3].find((d) => d[0] === driver(code))?.[3]);
      const rec = traces[c?.num]?.car_data;
      return (
        "<div class=box><small>" +
        esc(team(code)) +
        "</small><h2>" +
        esc(driver(code)) +
        "</h2>" +
        stats([
          ["Median · " + times.length + " laps", fmt(pace)],
          [
            "Spread",
            pace
              ? med(times.map((t) => Math.abs(t - pace))).toFixed(3) + "s"
              : "—",
          ],
          ["Best included", times.length ? fmt(Math.min(...times)) : "—"],
          [
            "Brake-on samples",
            rec
              ? ((100 * rec.filter((x) => x[3]).length) / rec.length).toFixed(
                  1,
                ) + "%"
              : "—",
          ],
        ]) +
        "<div class=call>Finishes · " +
        race.year +
        '</div><div style="display:flex;height:115px;gap:3px;align-items:end">' +
        form
          .map(
            (x, i) =>
              '<div title="Round ' +
              (i + 1) +
              " · " +
              esc(x || "No start") +
              '" style="flex:1;background:' +
              (+x ? "#ff4c43" : "#555") +
              ";height:" +
              Math.max(3, 105 - 4.5 * (+x || 24)) +
              '%"></div>',
          )
          .join("") +
        "</div><p>" +
        form.map((x) => esc(x || "–")).join(" · ") +
        "</p></div>"
      );
    }
    function show() {
      const a = $("pilot").value,
        b = $("compare").value;
      $("profiles").innerHTML =
        a === b ? "Select another driver." : statsFor(a) + statsFor(b);
    }
    $("compare").onchange = show;
    $("pilot").onchange = () => {
      const a = $("pilot").value;
      $("compare").value =
        race.drivers.find((d) => d[0] !== a && team(d[0]) === team(a))?.[0] ||
        race.drivers.find((d) => d[0] !== a)[0];
      show();
    };
    $("pilot").onchange();
  }
  function detective() {
    const close = model.battles.filter(
      (b) => b.n > 1 && b.gap > 0 && b.gap < 2,
    );
    const b = close[0] || model.battles[0],
      pair = b.pair.split(" / "),
      n = b.n;
    const rows = pair.map((code) => {
      const l = model.cars.find((c) => c.code === code).byLap.get(n);
      return [code, l.end, l.start];
    });
    out.innerHTML =
      "<div class=box><div class=call>Race detective · " +
      race.city +
      " / L" +
      n +
      "</div><h2>Who crossed first?</h2><p class=summary>The clock starts when the first of these two begins lap " +
      n +
      ". Add each start offset to the lap time.</p>" +
      rows
        .slice()
        .sort()
        .map(
          ([c, end, start]) =>
            "<p><b>" +
            driver(c) +
            "</b> · starts +" +
            (start - Math.min(...rows.map((x) => x[2]))).toFixed(3) +
            " s · lap " +
            (end - start).toFixed(3) +
            " s</p>",
        )
        .join("") +
      "<div class=controls>" +
      pair
        .slice()
        .sort()
        .map((c) => button("guess" + c, c))
        .join("") +
      "</div><div id=proof></div></div>";
    for (const c of pair)
      action("guess" + c, () => {
        if (!passport.guess) {
          passport.guess = c;
          save();
        }
        $("proof").innerHTML =
          "<h2>" +
          (c === pair[0] ? "You got it." : "So close.") +
          "</h2><p>" +
          driver(pair[0]) +
          " crossed " +
          b.gap.toFixed(3) +
          " seconds ahead. These are timing-line crossings, even when cars finish the race in another order.</p>" +
          button("moment", "Replay the crossing →") +
          " " +
          button("more", "Another race");
        action("moment", () => go("director", race, b.t, pair[0]));
        action("more", () =>
          go(
            "detective",
            Archive.races[
              (Archive.races.indexOf(race) + 1) % Archive.races.length
            ],
          ),
        );
      });
  }
  function book() {
    const known = Archive.races
      .filter((r) => store[r.id]?.seen)
      .sort((a, b) => store[b.id].seen - store[a.id].seen);
    out.innerHTML =
      "<div class=box><div class=call>My passport · stored on this device</div><h2>" +
      esc(shown(race)) +
      "</h2>" +
      stats([
        ["Explored", known.length],
        ["Saved", known.filter((r) => store[r.id].saved).length],
        ["Cases tried", known.filter((r) => store[r.id].guess).length],
      ]) +
      "<div class=controls>" +
      select(
        "visit",
        "Trip",
        [
          [0, "No plans"],
          [1, "Wishlist"],
          [2, "Attended"],
        ],
        passport.visit || 0,
      ) +
      select(
        "pick",
        "My winner pick",
        [["", "Select a driver"], ...choices()],
        passport.pick,
      ) +
      "</div><label>Track notes<textarea maxlength=900 id=memo></textarea></label><div class=controls>" +
      button("download", "Export passport") +
      '<label>Import and merge<input type=file accept=".json" id=upload></label></div><h2>Recent visits</h2><div id=recent class=controls></div></div>';
    $("memo").value = passport.note || "";
    for (const id of ["visit", "pick", "memo"])
      $(id).oninput = (e) => {
        passport[id === "memo" ? "note" : id] = e.target.value;
        save();
      };
    for (const r of known) {
      const item = store[r.id],
        b = document.createElement("button");
      b.textContent =
        (item.saved ? "★ " : "") +
        shown(r) +
        (["", " · Wishlist", " · Attended"][item.visit] || "");
      b.onclick = () => go("passport", r);
      $("recent").append(b);
    }
    action("download", () =>
      download("race-passport.json", JSON.stringify(store), "application/json"),
    );
    $("upload").onchange = async (e) => {
      try {
        const file = e.target.files[0];
        if (file.size > 300000) throw Error();
        const json = JSON.parse(await file.text());
        const incoming = {};
        for (const r of Archive.races) {
          const v = json[r.id];
          if (!v || !Number.isFinite(v.seen)) continue;
          const safe = (x) => (r.drivers.some((d) => d[0] === x) ? x : "");
          incoming[r.id] = {
            seen: v.seen,
            visit: ["0", "1", "2"].includes(v.visit) ? v.visit : "0",
            pick: safe(v.pick),
            guess: safe(v.guess),
            note: String(v.note || "").slice(0, 900),
            saved: v.saved === true,
          };
        }
        if (!Object.keys(incoming).length) throw Error();
        if (confirm("Replace matching visits and keep the rest?")) {
          Object.assign(store, incoming);
          save();
          render();
        }
      } catch {
        $("status").textContent = "Choose a Race Studio passport JSON file.";
      }
    };
  }

  async function globe(gen) {
    const cal = (await read("data/calendar_2027.json")).races;
    if (gen !== generation) return;
    const extra = [
      [11.717, 44.343, "Europe/Rome"],
      [2.261, 41.57, "Europe/Madrid"],
      [4.541, 52.389, "Europe/Amsterdam"],
      [101.738, 2.76, "Asia/Kuala_Lumpur"],
    ];
    const where = (r) =>
      pos(r) < 24 ? venues[pos(r)].slice(0, 2) : extra[pos(r) - 24].slice(0, 2);
    const tz = cal[ci]?.venue_timezone || extra[ci - 24][2],
      local = new Intl.DateTimeFormat("en", {
        timeZone: tz,
        timeStyle: "short",
        dateStyle: "medium",
      }).format(new Date(race.start));
    const season = Archive.races.filter((r) => r.year === race.year),
      places = season.map(where),
      n = season.indexOf(race),
      {
        geoOrthographic,
        geoPath,
        geoGraticule10,
        geoDistance,
        land,
        geoInterpolate,
      } = RaceGeo,
      route = { type: "LineString", coordinates: places };
    const km = places.slice(1).map((p, i) => geoDistance(places[i], p) * 6371),
      winner = race.drivers.find((d) => d[2] === "1");
    out.innerHTML =
      '<div class=split><div class=screen><canvas id=globe width=850 height=850 aria-label="Historical calendar globe"></canvas></div><div class=box><div class=call>Round ' +
      race.round +
      " / " +
      season.length +
      "</div><h2>" +
      esc(race.city) +
      "</h2><p>" +
      esc(local) +
      " local start</p><p>Winner · " +
      esc(driver(winner?.[0])) +
      "</p><div id=preview></div>" +
      stats([
        [
          "From last race",
          n ? Math.round(km[n - 1]).toLocaleString() + " km" : "Opener",
        ],
        [
          "Season route",
          Math.round(km.reduce((a, b) => a + b, 0)).toLocaleString() + " km",
        ],
      ]) +
      "<div class=controls>" +
      button("back", "← Previous") +
      button("forth", "Next →") +
      link("map", "Fly to the circuit") +
      "</div></div></div><p class=muted>Pick a pin or a race below. The route follows great-circle distances between venues. Day and night shading uses the scheduled start.</p><div id=airports class=controls></div>";
    drawRacingLine($("preview"), layout);
    $("preview").firstChild.style.cssText = "width:100%;max-height:210px";
    action("back", () =>
      go("globe", season[(n + season.length - 1) % season.length]),
    );
    action("forth", () => go("globe", season[(n + 1) % season.length]));
    season.forEach((r, i) => {
      const b = document.createElement("button");
      b.textContent = r.round + " · " + r.city + (r.sprint ? " · Sprint" : "");
      b.setAttribute("aria-pressed", n === i);
      b.onclick = () => go("globe", r);
      $("airports").append(b);
    });
    const canvas = $("globe"),
      ctx = canvas.getContext("2d"),
      proj = geoOrthographic().translate([425, 425]).scale(392),
      path = geoPath(proj, ctx),
      grid = geoGraticule10();
    const date = new Date(race.start),
      sun = [
        180 - 15 * (date.getUTCHours() + date.getUTCMinutes() / 60),
        -23.44 *
          Math.cos(
            (2 *
              Math.PI *
              ((date - Date.UTC(race.year, 0, 1)) / 86400000 + 10)) /
              365.25,
          ),
      ];
    const mid = geoInterpolate(
      places[(n + season.length - 1) % season.length],
      places[n],
    );
    let pins = [],
      raf;
    function paint(u) {
      const center = mid(u);
      proj.rotate([-center[0], -center[1]]);
      ctx.clearRect(0, 0, 850, 850);
      function layer(shape, fill, line, width) {
        ctx.beginPath();
        path(shape);
        if (fill) {
          ctx.fillStyle = fill;
          ctx.fill();
        }
        ctx.strokeStyle = line;
        ctx.lineWidth = width;
        ctx.stroke();
      }
      layer({ type: "Sphere" }, "#090b11", "#66555e", 2);
      layer(grid, null, "#272932", 1);
      layer(land, "#46444c", "#626069", 1);
      ctx.save();
      ctx.beginPath();
      ctx.arc(425, 425, 391, 0, 7);
      ctx.clip();
      const [x, y] = proj(sun),
        g = ctx.createRadialGradient(x, y, 0, x, y, 680);
      g.addColorStop(0, "#ffce8e30");
      g.addColorStop(1, "#050612be");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 850, 850);
      ctx.restore();
      layer(route, null, "#ff5047", 2.5);
      pins = [];
      places.forEach((p, i) => {
        if (geoDistance(p, center) > Math.PI / 2) return;
        const [x, y] = proj(p);
        pins.push([x, y, i]);
        ctx.beginPath();
        ctx.arc(x, y, i === n ? 12 : 6, 0, 7);
        ctx.fillStyle = i === n ? "#ff382a" : "white";
        ctx.fill();
        ctx.strokeStyle = "#100d12";
        ctx.lineWidth = 2;
        ctx.stroke();
      });
    }
    const start = performance.now();
    function fly(now) {
      const u = reduced ? 1 : Math.min(1, (now - start) / 950);
      paint(u * u * (3 - 2 * u));
      if (u < 1) raf = requestAnimationFrame(fly);
    }
    fly(start);
    dispose = () => cancelAnimationFrame(raf);
    canvas.onclick = (e) => {
      const b = canvas.getBoundingClientRect(),
        s = 850 / Math.min(b.width, b.height),
        x = (e.clientX - b.x - b.width / 2) * s + 425,
        y = (e.clientY - b.y - b.height / 2) * s + 425;
      const p = pins
        .map(([a, b, i]) => [Math.hypot(x - a, y - b), i])
        .sort((a, b) => a[0] - b[0])[0];
      if (p?.[0] < 30) go("globe", season[p[1]]);
    };
  }
  async function map(gen) {
    const cal = (await read("data/calendar_2027.json")).races;
    if (gen !== generation) return;
    out.innerHTML =
      "<div class=box><div class=controls>" +
      select(
        "venue",
        "Circuit reference",
        layouts.map((l, i) => [
          i,
          (i === 18
            ? "Austin, Texas"
            : cal[i]?.venue ||
              ["Imola", "Barcelona", "Zandvoort", "Sepang"][i - 24]) +
            " · " +
            l.year,
        ]),
        ci,
      ) +
      select("camera", "Camera", [
        ["orbit", "Orbit"],
        ["fly", "Flyover"],
        ["on", "Onboard"],
        ["2d", "2D guide"],
      ]) +
      select("layer", "Surface", [
        ["sector", "Sectors"],
        ["speed", "Speed"],
        ["brake", "Braking"],
      ]) +
      button("rotate", reduced ? "Play" : "Pause") +
      button("light", "Night") +
      '<input aria-label="Lap position" type=range id=travel min=0 max=1000 value=0 class=wide></div><div id=stage class=screen></div><div id=caption></div></div>';
    if (initial)
      for (const id of filters.map) {
        const el = $(id),
          v = query.get(id);
        if (
          v !== null &&
          (id === "travel"
            ? Number.isFinite(+v)
            : Array.from(el.options).some((o) => o.value === v))
        )
          el.value = v;
      }
    let cleanup = () => {},
      serial = 0;
    async function build() {
      const token = ++serial;
      cleanup();
      const i = +$("venue").value,
        l = layouts[i],
        stage = $("stage"),
        caption = $("caption");
      stage.replaceChildren();
      drawRacingLine(stage, l);
      caption.textContent =
        "Numbered guide · " +
        l.year +
        " · " +
        l.driver +
        " · lap " +
        l.lap +
        " · Red, white and gold sectors · Dashed pit trace.";
      $("status").textContent =
        "Circuit reference · " +
        $("venue").selectedOptions[0].text +
        " · Independent of the archive race";
      for (const id of ["layer", "light", "rotate", "travel"])
        $(id).disabled = $("camera").value === "2d" || i >= 24;
      if ($("camera").value === "2d") return;
      if (i >= 24) {
        caption.textContent += " This historic layout has a 2D guide only.";
        return;
      }
      try {
        const [T, profiles] = await Promise.all([
          import("./three.module.min.js"),
          read("assets/profiles.json"),
        ]);
        if (gen !== generation || token !== serial) return;
        const renderer = new T.WebGLRenderer({ antialias: true }),
          scene = new T.Scene(),
          camera = new T.PerspectiveCamera(48, 1, 0.15, 4500),
          canvas = renderer.domElement;
        canvas.id = "three";
        renderer.setPixelRatio(Math.min(2, devicePixelRatio));
        stage.replaceChildren(canvas);
        const data = profiles[i],
          z = data.flatMap((d) => d[0]),
          low = Math.min(...z),
          high = Math.max(...z),
          distance = venues[i][2] * 1000;
        const pts = l.s.map(points),
          scale =
            pts.reduce(
              (s, p) =>
                s +
                p
                  .slice(1)
                  .reduce(
                    (q, a, j) => q + Math.hypot(a.x - p[j].x, a.y - p[j].y),
                    0,
                  ),
              0,
            ) / distance;
        const height = (v) =>
          ((v - low) / Math.max(1, high - low)) * venues[i][4] * scale * 2.6;
        const line = [],
          speeds = [],
          brakes = [],
          sec = [];
        data.forEach(([alt, sp, br], j) =>
          alt.slice(0, -1).forEach((v, k) => {
            let [x, y] = at(pts[j], k / 80);
            line.push(new T.Vector3(x - 500, height(v), y - 310));
            speeds.push(sp[k]);
            brakes.push(br[k]);
            sec.push(j);
          }),
        );
        const curve = new T.CatmullRomCurve3(line, true);
        function add(obj) {
          scene.add(obj);
          return obj;
        }
        const mat = (c) => new T.MeshBasicMaterial({ color: c });
        const tube = (path, w, c) =>
          add(
            new T.Mesh(
              new T.TubeGeometry(path, 960, w, 6, path.closed),
              mat(c),
            ),
          );
        tube(curve, 6.3, 0x41414c);
        const colors = ["#ff3e32", "#fff", "#ffc043"],
          mode = $("layer").value;
        for (let j = 0; j < 240; j++) {
          const ink =
            mode === "sector"
              ? colors[sec[j]]
              : mode === "brake"
                ? brakes[j]
                  ? "#ff3020"
                  : "#dadadb"
                : new T.Color().setHSL(
                    Math.min(1, speeds[j] / 340) * 0.44,
                    0.94,
                    0.54,
                  );
          const a = curve.getPoint(j / 240),
            b = curve.getPoint((j + 1) / 240);
          a.y += 5.9;
          b.y += 5.9;
          const ribbon = add(
            new T.Mesh(
              new T.BoxGeometry(5, 0.8, a.distanceTo(b) + 0.6),
              mat(ink),
            ),
          );
          ribbon.position.lerpVectors(a, b, 0.5);
          ribbon.lookAt(b);
        }
        function nearest(x, y) {
          return line.reduce((a, v) =>
            Math.hypot(v.x - x + 500, v.z - y + 310) <
            Math.hypot(a.x - x + 500, a.z - y + 310)
              ? v
              : a,
          );
        }
        const pit = points(l.pit)
          .filter((_, j) => j % 10 === 0)
          .map(
            (p) => new T.Vector3(p.x - 500, nearest(p.x, p.y).y + 5, p.y - 310),
          );
        tube(new T.CatmullRomCurve3(pit), 1.8, 0x4be7de);
        function badge(text, v, c) {
          const img = document.createElement("canvas");
          img.width = 192;
          img.height = 96;
          const ctx = img.getContext("2d");
          ctx.fillStyle = "#101015";
          ctx.fillRect(0, 0, 192, 96);
          ctx.fillStyle = c;
          ctx.font = "bold 62px sans-serif";
          ctx.textAlign = "center";
          ctx.fillText(text, 96, 71, 180);
          const s = add(
            new T.Sprite(
              new T.SpriteMaterial({ map: new T.CanvasTexture(img) }),
            ),
          );
          s.scale.set(text.length > 2 ? 63 : 39, 21, 1);
          s.position.copy(v);
          s.position.y += 26;
        }
        l.turns.forEach(([n, x, y]) => badge(String(n), nearest(x, y), "#fff"));
        badge("IN", pit[0], "#64ffef");
        badge("OUT", pit.at(-1), "#64ffef");
        badge("S / F", line[0], "#ff655a");
        const start = line[0],
          tan = curve.getTangent(0),
          side = new T.Vector3(-tan.z, 0, tan.x).normalize();
        for (let a = -3; a <= 3; a++)
          for (let b = 0; b < 2; b++) {
            const square = add(
              new T.Mesh(
                new T.BoxGeometry(2, 1, 2),
                mat((a + b) % 2 ? 0xffffff : 0x080808),
              ),
            );
            square.position
              .copy(start)
              .addScaledVector(side, a * 2)
              .addScaledVector(tan, b * 2);
            square.position.y += 6.6;
            square.rotation.y = Math.atan2(tan.x, tan.z);
          }
        for (let j = 0; j < 4; j++) {
          const stand = add(
            new T.Mesh(new T.BoxGeometry(80, 5, 5), mat(0x686975)),
          );
          stand.position.copy(start).addScaledVector(side, 24 + j * 5);
          stand.position.y += j * 4;
          stand.rotation.y = Math.atan2(-tan.z, tan.x);
        }
        const marker = add(
          new T.Mesh(new T.SphereGeometry(4, 16, 8), mat(0xff4940)),
        );
        const grid = add(new T.GridHelper(1800, 45, 0x383840, 0x25252c));
        grid.position.y = -12;
        const lamps = [];
        for (let j = 0; j < 240; j += 6) {
          const lamp = add(
            new T.Mesh(new T.SphereGeometry(1.4), mat(0xffdf94)),
          );
          lamp.position.copy(line[j]);
          lamp.position.y += 14;
          lamps.push(lamp);
        }
        let raf,
          angle = 0.6,
          tilt = 0.87,
          radius = 920,
          drag,
          prev = performance.now(),
          p = +$("travel").value / 1000,
          night = $("light").textContent === "Day",
          playing = $("rotate").textContent === "Pause";
        const controls = () => {
          scene.background = new T.Color(night ? 0x03040a : 0x20232c);
          lamps.forEach((x) => (x.visible = night));
          grid.visible = !night;
        };
        controls();
        const resize = new ResizeObserver(() => {
          const width = canvas.clientWidth,
            h = canvas.clientHeight;
          if (!h) return;
          camera.aspect = width / h;
          camera.updateProjectionMatrix();
          renderer.setSize(width, h, false);
        });
        resize.observe(canvas);
        const pause = () => {
          playing = false;
          $("rotate").textContent = "Play";
        };
        canvas.onpointerdown = (e) => {
          drag = [e.clientX, e.clientY];
          canvas.setPointerCapture(e.pointerId);
          pause();
        };
        canvas.onpointermove = (e) => {
          if (drag) {
            angle += (e.clientX - drag[0]) * 0.008;
            tilt = Math.max(
              0.1,
              Math.min(1.56, tilt + (e.clientY - drag[1]) * 0.005),
            );
            drag = [e.clientX, e.clientY];
          }
        };
        canvas.onlostpointercapture = () => (drag = null);
        canvas.onwheel = (e) => {
          e.preventDefault();
          radius = Math.max(200, Math.min(1800, radius + e.deltaY));
        };
        $("travel").oninput = (e) => {
          pause();
          p = +e.target.value / 1000;
        };
        action("rotate", () => {
          playing = !playing;
          $("rotate").textContent = playing ? "Pause" : "Play";
        });
        action("light", () => {
          night = !night;
          $("light").textContent = night ? "Day" : "Night";
          controls();
        });
        caption.innerHTML =
          "<p id=sample></p><small>Drag to orbit. Scroll to zoom. " +
          l.year +
          " · " +
          l.driver +
          " L" +
          l.lap +
          " · Recorded speed and brake samples. Height follows telemetry scaled to " +
          venues[i][4] +
          " m of relief and exaggerated 2.6×. Camera pace, pit height and stands are illustrative.</small>";
        function animate(now) {
          const dt = Math.min(0.08, (now - prev) / 1000);
          prev = now;
          if (playing && !document.hidden) {
            p = (p + dt / 44) % 1;
            angle += dt * 0.11;
            $("travel").value = Math.round(p * 1000);
          }
          const v = curve.getPoint(p),
            ahead = curve.getPoint((p + 0.016) % 1),
            cam = $("camera").value;
          marker.position.copy(v);
          marker.position.y += 10;
          marker.visible = cam !== "on";
          if (cam === "orbit") {
            const r = radius / Math.min(1, camera.aspect / 1.38);
            camera.position.set(
              r * Math.cos(tilt) * Math.sin(angle),
              r * Math.sin(tilt),
              r * Math.cos(tilt) * Math.cos(angle),
            );
            camera.lookAt(0, 12, 0);
          } else {
            camera.position.copy(
              cam === "fly" ? curve.getPoint((p + 0.974) % 1) : v,
            );
            camera.position.y += cam === "fly" ? 85 : 11;
            ahead.y += 8;
            camera.lookAt(ahead);
          }
          const j = Math.floor(p * 240) % 240;
          $("sample").textContent =
            "S" +
            (sec[j] + 1) +
            "   /   " +
            speeds[j] +
            " km/h   /   " +
            (brakes[j] ? "Brake on" : "Brake off") +
            "   ·   " +
            (mode === "sector"
              ? "Sector colors"
              : mode === "brake"
                ? "Red marks braking"
                : "Red to green · slow to fast");
          renderer.render(scene, camera);
          raf = requestAnimationFrame(animate);
        }
        cleanup = () => {
          cancelAnimationFrame(raf);
          resize.disconnect();
          scene.traverse((o) => {
            o.geometry?.dispose();
            o.material?.map?.dispose();
            o.material?.dispose();
          });
          renderer.dispose();
          renderer.forceContextLoss?.();
          $("travel") && ($("travel").oninput = null);
        };
        animate(prev);
      } catch (e) {
        if (gen !== generation || token !== serial) return;
        stage.replaceChildren();
        for (const id of ["layer", "light", "rotate", "travel"])
          $(id).disabled = true;
        drawRacingLine(stage, l);
        caption.textContent =
          "WebGL unavailable. Use the numbered 2D guide, including pit entry and exit.";
        console.warn(e);
      }
    }
    for (const id of ["venue", "camera", "layer"]) $(id).onchange = build;
    dispose = () => {
      serial++;
      cleanup();
    };
    await build();
  }
  if ("serviceWorker" in navigator)
    navigator.serviceWorker.register("studio-worker.js").catch(() => {});
  render();
})();
