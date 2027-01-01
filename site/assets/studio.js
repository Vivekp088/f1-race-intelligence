(() => {
  "use strict";
  const $ = (id) => document.getElementById(id),
    out = $("out");
  let query = new URLSearchParams(location.search);
  const views = window.StudioViews;
  let changeLapUnits;
  window.addEventListener("unitschange", () => {
    if(view==="map" && changeLapUnits) {
      changeLapUnits();
      return;
    }
    if ((view === "map" && $("venue")) || (view === "globe" && $("stopTour"))) {
      // Preserve the active venue when changing display units.
      query.delete("sector");
      for (const id of filters[view]) query.set(id, $(id).value);
      initial = true;
    }
    go(view);
  });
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
    SOFT: "#ff7772",
    MEDIUM: "#ffcc42",
    HARD: "#eee",
    INTERMEDIATE: "#43d091",
    WET: "#579bff",
  };
  const pos = (r) => Ghost.keys.indexOf(r.key);
  let layouts;
  const shown = (r) => r.year + " · " + r.city + (r.sprint ? " · Sprint" : "");
  const tyre = (num, n) =>
    pack.stints.find(
      (s) => s.driver_number === num && s.lap_start <= n && s.lap_end >= n,
    )?.compound || "—";

  function circuitGeography(node, point) {
    const [lon, lat] = point;
    const format = (v, positive, negative) => Math.abs(v).toFixed(4) + "° " + (v < 0 ? negative : positive);
    node.style.cssText = "display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px 16px;margin:12px 0;font-size:.85rem;line-height:1.5";
    node.replaceChildren();
    function field(label, value) {
      const box = document.createElement("div"), caption = document.createElement("small"), data = document.createElement("strong");
      caption.textContent = label; caption.style.display = "block"; data.textContent = value; box.append(caption,data); node.append(box); return data;
    }
    field("Latitude", format(lat,"N","S")); field("Longitude",format(lon,"E","W"));

  }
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
  const startupRequests = window.circuitEntry?.requests;
  function fetchOnce(url) {
    const pending = startupRequests?.get(url);
    if (!pending) return fetch(url);
    startupRequests.delete(url);
    // A speculative request can fail before Studio takes over. Give the
    // normal load one try and leave further recovery to the 2D fallback.
    return pending.then(response => response.ok ? response : fetch(url), () => fetch(url));
  }
  function read(url) {
    if (!cache.has(url))
      cache.set(
        url,
        fetchOnce(url)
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
    globe: ["seasonTour", "stopTour"],
    map: ["venue", "camera", "layer", "travel"],
    heat: ["metric"],
    title: ["year", "slide", "kind", "sprint", "swap"],
    strategy: ["car", "rival", "compound", "pit", "other", "loss", "sc"],
    dna: ["pilot", "compare", "scope"],
  };
  // Session IDs are unique across seasons. Share only choices valid for this race.
  let chosenLap = 1;
  let lineup = (query.get("drivers") || "").split(",");
  const context = document.createElement("div");
  context.className = "controls race-context";
  $("tabs").after(context);
  const contextLabel=document.createElement("small");
  const toLap=document.createElement("a"), toRace=document.createElement("a");
  toLap.textContent="Telemetry";toRace.textContent="Replay";
  const workspace=document.createElement("a");
  workspace.textContent="Workspace";
  workspace.id="tab-workspace";
  toLap.id="tab-telemetry";
  toRace.id="tab-replay";
  context.append(contextLabel);
  function setReplayTargets(params) {
    toLap.href="replay.html?"+params;
    toRace.href=toLap.href+"&mode=ghost";
    workspace.href="app/?"+new URLSearchParams({race:Archive.id(race),open:1});
  }
  function syncContext(codes,lap){
    if (codes) lineup=[...new Set(codes.filter(k=>race.drivers.some(([c])=>k===c)))].slice(0,5);
    for(const [key] of race.drivers)if(lineup.length<2&&!lineup.includes(key))lineup.push(key);
    if(Number.isInteger(lap)&&lap>0&&lap<=race.laps)chosenLap=lap;
    const params=new URLSearchParams({session:race.id,drivers:lineup.join(","),lap:chosenLap});
    setReplayTargets(params);
    contextLabel.textContent=shown(race)+" · Race · "+lineup.join(" / ")+" · Lap "+chosenLap+" · "+(pack?"Saved timing":"Results");
  }
  syncContext(lineup, Number(query.get("lap")));
  let initial = true;
  function url() {
    const q = new URLSearchParams({ session: race.id, view, drivers: lineup.join(","), lap: chosenLap });
    if (view === "director") {
      q.set("t", String(cursor));
      if (focus) q.set("driver", focus);
    }
    for (const id of filters[view] || []) {
      const el = $(id);
      if (el) q.set(id, el.type === "checkbox" ? Number(el.checked) : el.value);
    }
    if(view==="map" && $("tour")){
      if($("tour").classList.contains("is-watch"))q.set("watch","1");
      if($("circuitSeason")?.value)q.set("season",$("circuitSeason").value);
      const mode=$("lapRoom")?.dataset.mode;
      if(mode && !$("tour").classList.contains("in-pits")){
        q.set("tool",mode);
        if(mode==="ghost" && $("lrRival")?.value)q.set("rival",$("lrRival").value);
      }
      if($("tour").classList.contains("in-pits")){
        q.set("pit","1");
        if($("tour").dataset.pitLap)q.set("pitLap",$("tour").dataset.pitLap);
        q.set("travel",$("tour").dataset.lapOrigin || "0");
      }
      if($("tour").dataset.night==="true")q.set("night","1");
    }
    return location.pathname + "?" + q;
  }
  function go(
    v,
    r = race,
    t = r === race ? cursor : 0,
    d = r === race ? focus : null,
  ) {
    if(r.id!==race.id){chosenLap=1;lineup=r.drivers.slice(0,2).map(d=>d[0]);}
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
  $("tab-director").after(workspace,toLap,toRace);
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
      if (document.documentElement.classList.contains("watching-lap") || document.querySelector("dialog[open]")) return;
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
  let flight, landingTime = 0;
  function restoreView(fromGlobe = false) {
    query = new URLSearchParams(location.search);
    initial = true;
    view = Object.hasOwn(views, query.get("view")) ? query.get("view") : "director";
    race = Archive.races.find(r => r.id === +query.get("session")) || race;
    render(fromGlobe);
  }
  window.addEventListener("popstate", () => restoreView());

  async function render(fromGlobe = false) {
    // The sector card is created asynchronously, after the browser tries
    // to follow the fragment and the replay writes its camera settings.
    const showSplits=initial && view==="map" && location.hash==="#mapBests";
    flight?.skip();
    flight = null;
    landingTime = 0;
    // Only the Map menu requests an aerial intro. Globe links go directly to the player.
    const direct = fromGlobe || (initial && view === "map" && location.hash === "#tour");
    const approaching = !direct && initial && view === "map" && query.get("camera") === "fly" &&
      query.get("approach") === "1" && /^(?:[0-9]|1[0-9]|2[0-3])$/.test(query.get("venue")) &&
      !reduced && !navigator.connection?.saveData && !/2g/.test(navigator.connection?.effectiveType);
    const gen = ++generation;
    out.inert=false;
    if(!direct)releaseEntry();
    if (!fromGlobe || pendingFlight?.i !== Number(query.get("venue"))) discardFlight();
    if (approaching) {
      try {
        const index = +query.get("venue");
        const [{openApproach}, route, calendar] = await Promise.all([
          import("./approach.js"),
          read("assets/approach-" + index + ".json"),
          read("data/calendar_2027.json"),
        ]);
        if (gen !== generation) return;
        flight = openApproach(index, route, calendar.races[index], query.get("surface")==="satellite");
      } catch { /* The optional transition must never block the circuit. */ }
    }
    if (gen !== generation) return;
    stop();
    const loading = document.createElement("div");
    loading.className = "box ri-loading";
    loading.textContent = "Loading " + views[view] + "…";
    out.setAttribute("aria-busy", "true");
    const departingGlobe=fromGlobe && !reduced ? $("globe") : null;
    // Keep the actual globe in place while the course data arrives. Its controls
    // are retired with the old scene, so a second tap cannot launch it twice.
    if(departingGlobe)out.inert=true;
    else out.replaceChildren(loading);
    mark();
    for (const el of [$("race").parentElement, $("bookmark")])
      el.hidden = ["globe", "map"].includes(view);
    $("race").value = race.id;
    const historyLink = $("race-history");
    if (historyLink) historyLink.href = "history.html?year=" + race.year + "&round=" + race.round + "&type=race";
    syncContext();
    for (const id in views)
      $("tab-" + id).setAttribute("aria-pressed", view === id);
    const tab = $("tab-" + view);
    $("tabs").scrollLeft = tab.offsetLeft - $("tabs").clientWidth / 2;
    history.replaceState(null, "", url());
    $("status").textContent = loading.textContent;
    const venueView = ["globe", "map"].includes(view);
    context.hidden=venueView;
    contextLabel.textContent="Loading race context…";
    try {
      ci = pos(race);
      const timingView = ["director", "heat", "strategy", "dna", "detective"].includes(view);
      // Reuse the cached calendar and lineups in map() while the layout modules load.
      if (direct) {
        read("data/calendar_2027.json").catch(()=>{});
        read("assets/circuit-teams.json").catch(()=>{});
        const index=Number(query.get("venue"));
        if(window.circuitEntry?.i===index){
          read(rideURL(index)).catch(()=>{});
          unpack("scenery-"+Math.floor(index/4)).catch(()=>{});
        }
      }
      const [records, timing] = await Promise.all([
        venueView ? {} : read("assets/notices.json"),
        timingView ? Archive.snapshot(race) : null,
        timingView ? import("./openings.js") : null,
        view !== "globe" && !layouts
          ? Promise.all([import("./layouts.js"), import("./reference.js")])
          : null,
      ]);
      if (gen !== generation) return;
      if (view !== "globe") {
        layouts ??= lapLayouts.concat(archiveLayouts);
        layout = layouts[ci];
      }
      [events, weather] = records[race.id] || [[],null];
      pack = timing;
      syncContext(lineup,chosenLap);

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
      if (initial && query.has("drivers") && !focus) focus=lineup[0];
      if (view === "director" && initial && query.has("t")) {
        cursor = window.restoreReplayClock(model, focus, chosenLap, query.get("t"));
      } else if (view==="director" && !cursor && chosenLap>1){
        const crossing=model.cars.find(c=>c.code===focus)?.byLap.get(chosenLap) ||
          model.cars.find(c=>c.byLap.has(chosenLap))?.byLap.get(chosenLap);
        if(crossing)cursor=Math.max(0,crossing.start-model.start);
      }
      passport.seen = Date.now();
      save();
      if (!venueView) $("status").textContent =
        shown(race) +
        "  /  " +
        race.laps +
        " laps  ·  " +
        race.date +
        (weather
          ? "  ·  " +
            RaceUnits.temperature(weather[0]) + " air  /  " +
            RaceUnits.temperature(weather[1]) + " track near the start"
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
      }[view](gen, direct, departingGlobe);
      if (gen !== generation) return;
      if (approaching || (direct && !$("three"))) {
        const stage = $("stage");
        stage?.scrollIntoView({block:"center",behavior:"instant"});
        if (!$("three")) flight?.skip();
      }
      if (initial) {
        if(showSplits && !$("tour")?.classList.contains("is-watch"))
          $("mapBests")?.scrollIntoView({block:"center",behavior:"instant"});
        initial = false;
        for (const id of filters[view] || []) {
          const el = $(id),
            value = query.get(id);
          if (!el || value === null || view === "map" || view === "globe")
            continue;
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
        flight?.skip();
        releaseEntry();
        discardFlight();
        out.inert=false;
        context.hidden=true;
        stop();
        $("status").textContent = views[view] + " could not load.";
        out.innerHTML =
          "<div class=box>This view needs saved race data. Check your connection. " +
          button("retry", "Try again") +
          "</div>";
        action("retry", render);
        console.warn(e);
      }
    } finally {
      if (gen === generation) out.setAttribute("aria-busy", "false");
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
    if (initial && !query.has("t") && !query.has("lap"))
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
      "</div><div class=rail id=highlights></div></div><div class=box><div class=call>Timing tower · select a driver</div><h2 id=leader>Starting grid</h2><small>Interval at last common line · Grid Δ · Tire · Stops</small><div class=tower id=tower></div><p id=readout></p></div></div><p class=muted>" +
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
      if(focus!==lineup[0] || (selected.l && selected.l.n!==chosenLap))
        syncContext([focus,...lineup],selected.l?.n);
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
      if (!running) history.replaceState(null, "", url());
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
      if (!on) history.replaceState(null, "", url());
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
    const eventSelect=document.createElement("select");
    eventSelect.setAttribute("aria-label","Seek to event");
    eventSelect.add(new Option("Jump to an event",""));
    for(const [title,items] of [
      ["Pit laps",jumps.filter(([,n])=>n.endsWith("pit lap"))],
      ["Battles",jumps.filter(([,n])=>!n.endsWith("pit lap"))],
      ["Incidents",flags.filter(e=>/incident|collision|spun|investigat/i.test(e[3])).map(e=>[e[0]-m.start,e[3]])],
      ["Race control",flags.map(e=>[e[0]-m.start,e[3]])]
    ]){
      if(!items.length)continue;
      const group=document.createElement("optgroup");group.label=title;
      for(const [time,label] of items.sort((a,b)=>a[0]-b[0]))group.append(new Option(clock(time)+" · "+label,time));
      eventSelect.append(group);
    }
    eventSelect.onchange=()=>{if(eventSelect.value!==""){toggle(false);seek(+eventSelect.value)}};
    $("highlights").before(eventSelect);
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
      "</div><p class=muted>Green to red compares faster to slower within each column. With 10 or more observations the extremes share the next shade. A dash means missing timing. Bottom lines show tires. P marks a pit lap, ⚑ a recorded flag. Pick a cell to join the race.</p><div id=grid class=scroll></div></div>";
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
        const a = vals.map((v) => v[j]).filter((v) => v > 0).sort((a,b)=>a-b);
        if(a.length>=10)return [a[1],a.at(-2)];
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
                        135 * (1 - Math.max(0,Math.min(1,(v-lo)/(hi-lo||1)))) +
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
      for(const b of $("grid").querySelectorAll("button[data-i]"))b.setAttribute("aria-label",b.title+" · "+b.textContent);
      const filter=$("rowFilter");
      if(filter)filter.oninput();
    }
    const rowFilter=document.createElement("input");rowFilter.id="rowFilter";
    rowFilter.placeholder="Filter driver code";rowFilter.setAttribute("aria-label","Filter driver code");
    rowFilter.oninput=()=>{for(const row of $("grid").querySelectorAll("tbody tr"))row.hidden=!row.cells[0].textContent.includes(rowFilter.value.trim().toUpperCase())};
    $("metric").parentElement.after(rowFilter);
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
          "Driver,Lap,Time,S1,S2,S3,Crossing order,Tire,Pit lap,Flags",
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
    if(list.length<2){out.textContent="Two drivers with at least five recorded laps are needed.";return}
    out.innerHTML =
      "<div class=box><div class=call>What if · one-stop simulation</div><h2>Box now or go long?</h2><div class=controls>" +
      select("car", "Your driver", list,lineup[0]) +
      select("rival", "Rival", list, lineup[1]) +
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
        !cars.some(c => c.code === a) ||
        !cars.some(c => c.code === b) ||
        !["SOFT", "MEDIUM", "HARD"].includes($("compound").value) ||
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
      syncContext([a,b]);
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
      const answer=$("answer");
      const metrics=document.createElement("div");metrics.className="stats";
      for(const [label,value] of [[a+" ahead",win.toFixed(1)+"%"],["Median "+a+" − "+b,med(sims).toFixed(1)+" s"],["10–90% of trials",sims[50].toFixed(1)+" to "+sims[449].toFixed(1)+" s"]]){
        const item=document.createElement("div"), title=document.createElement("small"), number=document.createElement("strong");
        title.textContent=label;number.textContent=value;item.append(title,number);metrics.append(item);
      }
      const bar=document.createElement("div"), fill=document.createElement("div");
      bar.style.cssText="background:#555;height:16px";fill.style.cssText="background:#ff4138;height:100%";fill.style.width=win+"%";bar.append(fill);
      const explanation=document.createElement("p");
      explanation.textContent=a+" "+(p<q?"tries the undercut":p===q?"covers the rival":"stays out longer")+". "+a+" starts from "+fmt(base(a))+" pace, "+b+" from "+fmt(base(b))+". Negative gaps favor "+a+".";
      const anchor = document.createElement("a");
      const target = new URL("studio.html", location.href);
      target.searchParams.set("view", "heat");
      target.searchParams.set("session", race.id);
      target.searchParams.set("drivers", lineup.join(","));
      target.searchParams.set("lap", p);
      anchor.href = target.href;
      anchor.textContent = "See the recorded stints";
      const chart=document.createElement("div");
      const heading=document.createElement("h3");
      heading.textContent="Pit window · expected gap in seconds";
      const desc=document.createElement("p");
      desc.textContent="Mean wear, zero noise. Both drivers pay pit loss. Compare nearby stop laps. Trial shares describe this model only, not a forecast.";
      const mean=(n,c)=>n*wear[c][0]+n*(n-1)*wear[c][1]/2;
      const expectation=(n,c)=>mean(n,"MEDIUM")+mean(race.laps-n,c)+loss*(s===n?.55:1);
      const values=[];
      for(let n=Math.max(1,p-4);n<=Math.min(race.laps-1,p+4);n++)
        values.push([n,diff+expectation(n,$("compound").value)-expectation(q,"HARD")]);
      const scale=Math.max(.01,...values.map(v=>Math.abs(v[1])));
      for(const [n,value] of values){
        const row=document.createElement("button");row.className="gap-window";row.setAttribute("aria-pressed",n===p);
        const track=document.createElement("span"),mark=document.createElement("i");
        mark.style.left=50+Math.min(0,value/scale*50)+"%";
        mark.style.width=Math.abs(value)/scale*50+"%";
        track.append(mark);row.append("L"+n,track,value.toFixed(2)+" s");
        row.onclick=()=>{$("pit").value=n;run();answer.querySelector('[aria-pressed=true]').focus()};
        chart.append(row)
      }
      const bins=Array(10).fill(0),width=(sims[499]-sims[0])/10||1;
      for(const v of sims)bins[Math.min(9,Math.floor((v-sims[0])/width))]++;
      const distribution=document.createElement("details"),summary=document.createElement("summary");
      summary.textContent="Finish gaps across 500 seeded trials";distribution.append(summary);
      bins.forEach((count,i)=>{
        const row=document.createElement("div"),meter=document.createElement("meter");meter.max=Math.max(...bins);meter.value=count;
        meter.setAttribute("aria-label","Trial count");row.append(meter," "+(sims[0]+i*width).toFixed(1)+" to "+(sims[0]+(i+1)*width).toFixed(1)+" s · "+count);
        distribution.append(row)
      });
      answer.replaceChildren(metrics,bar,explanation,heading,desc,chart,distribution,anchor);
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
      "</div><p id=verdict></p><div id=bars></div><p class=muted>Winner swaps exchange awarded Grand Prix points with the selected finisher at this round. Ties keep the published order. This scenario leaves all other results unchanged.</p><p><a id=labPoints href='labs/?lab=DS-01'>Change the full points system in Labs →</a></p></div>";
    let timer;
    function score() {
      const season = Number($("year").value), n = $("slide").valueAsNumber;
      if (!Object.hasOwn(data, season) || !Number.isInteger(n) || n < 1 || n > data[season].length) return;
      const target = new URLSearchParams({lab:"DS-01", season, round:n});
      $("labPoints").href = "labs/?" + target.toString();
      const rounds = data[season],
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
    const [table, traces] = await Promise.all([
      read("assets/table.json").catch(() => ({})),
      race.id === 11436 ? read("assets/yas-11436-24.json").catch(() => ({})) : {},
    ]);
    if (gen !== generation) return;
    const teams = new Map((table[race.year]?.[race.round - 1]?.[3] || []).map(d => [d[0], d[1]]));
    const rounds = Archive.races.filter(r => r.year === race.year && r.round <= race.round);
    const first = focus || lineup[0];
    out.innerHTML =
      '<section class="duel"><div class="controls">' +
      select("pilot", "Driver", choices(), first) +
      select("compare", "Rival", choices(), lineup.find(v => v !== first)) +
      select("scope", "Period", [["race", "Race · " + race.city], ["season", race.year + " season · through R" + race.round]]) +
      '</div><p><a href="labs/?lab=DS-03&session=' + race.id + '">Compare matched teammate laps in Labs · Melbourne and Sakhir 2025 →</a></p><div id="profiles"></div></section>';
    const profiles = $("profiles");
    function profile(code, season) {
      const car = model.cars.find(c => c.code === code);
      const samples = traces[car?.num]?.car_data;
      const laps = new Map();
      for (const l of car?.laps || []) {
        const dt = l.end - l.start;
        if (!l.into && !l.out && dt > 0 && dt < 300)
          laps.set(l.n, Math.round(dt * 1000) / 1000);
      }
      const results = rounds.map(r => r.drivers.find(d => d[0] === code)?.[2]);
      const values = season ? results.map(v => Number(v) > 0 ? Number(v) : null)
        : Array.from({length:race.laps}, (_, i) => laps.get(i + 1) ?? null);
      const valid = values.filter(Number.isFinite);
      const middle = med(valid);
      const metrics = season ? [
        ["Wins", valid.filter(v => v === 1).length],
        ["Podiums", valid.filter(v => v <= 3).length],
        ["Median finish", middle == null ? "—" : "P" + middle],
        ["DNFs", results.filter(v => v === "DNF").length],
        ["Ranked finishes", valid.length],
      ] : [
        ["Median", fmt(middle)],
        ["Best included", valid.length ? fmt(Math.min(...valid)) : "—"],
        ["Spread", valid.length ? med(valid.map(v => Math.abs(v - middle))).toFixed(3) + " s" : "—"],
        ["Timed laps", valid.length + " / " + race.laps],
      ];
      if (!season && race.id === 11436)
        metrics.push(["Brake on · L24", samples?.length ? (100 * samples.filter(x => x[3]).length / samples.length).toFixed(1) + "%" : "—"]);
      return {code, metrics, values, label:i => season ? (values[i] ? "P" + values[i] : results[i] || "—") : fmt(values[i])};
    }
    function show() {
      const a = $("pilot").value, b = $("compare").value;
      if (a === b) {
        profiles.textContent = "Choose two different drivers.";
        return;
      }
      syncContext([a,b]);
      const season = $("scope").value === "season";
      const pair = [profile(a,season),profile(b,season)];
      const [left,right] = pair;
      const valid = pair.flatMap(p => p.values).filter(Number.isFinite);
      const diffs = left.values.flatMap((v,i) => v && right.values[i] ? [v - right.values[i]] : []);
      for (const [index,p] of pair.entries())
        p.metrics.push([season ? "Ahead in both-ranked GPs" : "Faster on shared laps",
          diffs.length ? diffs.filter(d => index ? d > 0 : d < 0).length + " / " + diffs.length : "—"]);
      const title = season ? race.year + " · Grand Prix finishes through round " + race.round
        : shown(race) + " · Lap times";
      const notes = season
        ? "Each point is a Grand Prix finish. P1 is at the top. Sprints are excluded. The head-to-head and median use numeric finishes only. Retirements and other statuses appear in the table."
        : "Lap times exclude pit entry, pit exit and laps of five minutes or more. Spread is the median absolute deviation from each driver’s median. The head-to-head counts faster laps at matching lap numbers. Tires, traffic, flags and car setup affect the comparison." +
          (race.id === 11436 ? " Brake on is the share of saved lap 24 samples with braking active. A dash means no samples." : "");
      profiles.innerHTML = '<h2>' + esc(title) + '</h2><div class="pair">' +
        pair.map(p => '<section><h3>' + esc(driver(p.code)) + '</h3><small>' +
          esc(p.code + (season ? "" : " · " + (teams.get(driver(p.code)) || "Team unavailable"))) +
          '</small>' + stats(p.metrics) + '</section>').join("") +
        '</div><div class="traceBox"><div class="readout"><b>' + (season ? "Finish position" : "Lap time · seconds") +
        '</b><output id="crossing" for="point"></output></div><canvas id="pairedChart" aria-label="Shared comparison chart. Exact values in the table below." role="img"></canvas>' +
        '<input id="point" type="range" min="1" max="' + left.values.length + '" aria-label="' + (season ? "Round" : "Lap") + '">' +
        '<a id="openPoint"></a></div><details><summary>View all ' + (season ? "rounds" : "laps") + '</summary><table><thead><tr><th>' +
        (season ? "Grand Prix" : "Lap") + '</th><th>' + esc(a) + '</th><th>' + esc(b) + '</th></tr></thead><tbody>' +
        left.values.map((_,i) => '<tr><th scope="row">' + esc(season ? "R" + rounds[i].round + " · " + rounds[i].city : i+1) +
          '</th><td>' + esc(left.label(i)) + '</td><td>' + esc(right.label(i)) + '</td></tr>').join("") +
        '</tbody></table></details><p class="muted">' + esc(notes) + '</p>';
      const canvas = $("pairedChart"), slider = $("point");
      slider.value = season ? rounds.length : chosenLap;
      const count = left.values.length;
      function drawChart() {
        const i = slider.valueAsNumber - 1;
        const event = season ? rounds[i] : race;
        const at = season ? "R" + event.round + " · " + event.city : "Lap " + (i + 1);
        const readout = at + "   ·   " + pair.map(p => p.code + " " + p.label(i)).join("   /   ");
        $("crossing").textContent = readout;
        slider.setAttribute("aria-valuetext", readout);
        const present = pair.every(p => event.drivers.some(d => d[0] === p.code));
        $("openPoint").hidden = !present;
        $("openPoint").textContent = season ? "Compare this race" : "Open lap " + (i + 1) + " in Race Director";
        $("openPoint").href = "studio.html?" + new URLSearchParams({
          session:event.id, view:season ? "dna":"director", drivers:[a,b].join(","), lap:season ? 1:i+1,
        });
        const w = canvas.clientWidth, h = canvas.clientHeight;
        if (!w || !h) return;
        const scale = Math.min(devicePixelRatio,2);
        canvas.width = Math.round(w*scale);
        canvas.height = Math.round(h*scale);
        const ctx = canvas.getContext("2d");
        ctx.scale(scale,scale);
        ctx.font = '12px monospace';
        ctx.fillStyle = "#dbe0eb";
        if (!valid.length) { ctx.fillText("No paired chart data",12,24); return; }
        const lo = season ? 1 : Math.floor(Math.min(...valid));
        const step = Math.max(1, Math.ceil((Math.max(...valid)-lo)/4));
        const x = n => count === 1 ? w/2 : 40+(w-56)*n/(count-1);
        const y = t => 16+(h-44)*(t-lo)/(step*4);
        ctx.textAlign = "right";
        for(let j=0;j<=4;j++){
          const val = lo+j*step;
          ctx.fillText((season ? "P" : "") + val,32,y(val)+4);
          ctx.fillStyle = "#38404c";
          ctx.fillRect(40,y(val),w-56,1);
          ctx.fillStyle = "#dbe0eb";
        }
        ctx.textAlign = "center";
        const stride = Math.max(1,Math.ceil(count*48/(w-56)));
        for(let k=0;k<count;k+=stride)
          ctx.fillText((season?"R":"L")+(season?rounds[k].round:k+1),x(k),h-6);
        ctx.fillRect(x(i),6,1,h-27);
        pair.forEach((p,n) => {
          ctx.strokeStyle = ctx.fillStyle = n ? "#ffb547" : "#48bfe3";
          ctx.lineWidth = 2.5;
          ctx.setLineDash(n ? [6,4] : []);
          ctx.beginPath();
          p.values.forEach((v,k) => {
            if (!v) return;
            if (p.values[k-1]) ctx.lineTo(x(k),y(v));
            else ctx.moveTo(x(k),y(v));
          });
          ctx.stroke();
          p.values.forEach((v,k) => {
            if (!v) return;
            const size = k === i ? 5 : season ? 3 : 2;
            if(n) ctx.fillRect(x(k)-size,y(v)-size,size*2,size*2);
            else {ctx.beginPath();ctx.arc(x(k),y(v),size,0,2*Math.PI);ctx.fill();}
          });
        });
      }
      slider.oninput = () => {
        if(!season) {syncContext([a,b],slider.valueAsNumber);history.replaceState(null,"",url());}
        drawChart();
      };
      canvas.onclick = e => {
        slider.value = 1+Math.round((e.offsetX-40)*(count-1)/(canvas.clientWidth-56));
        slider.oninput();
      };
      observer.disconnect();
      observer.observe(canvas);
      plot = drawChart;
      drawChart();
      history.replaceState(null,"",url());
    }
    let plot;
    const observer = new ResizeObserver(() => plot?.());
    dispose = () => observer.disconnect();
    $("scope").onchange = show;
    for(const id of ["pilot","compare"]) $(id).onchange = () => {
      if ($("pilot").value === $("compare").value)
        $(id === "pilot" ? "compare" : "pilot").value = race.drivers.find(d => d[0] !== $(id).value)[0];
      show();
    };
    show();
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
    const [cal, places] = await Promise.all([
      read("data/calendar_2027.json"), read("assets/places.json"), import("./earth.js"),
    ]);
    if (gen !== generation) return;
    const {
      geoDistance,
      geoOrthographic,
      geoGraticule10,
      geoInterpolate,
      geoPath,
      land,
    } = RaceGeo;
    const years = [
      2027,
      ...new Set(Archive.races.map((r) => r.year).sort((a, b) => b - a)),
    ];
    out.innerHTML =
      '<div class="controls tourbar">' +
      select(
        "seasonTour",
        "Season",
        years.map((y) => [y, y]),
        (initial && query.get("seasonTour")) ||
          (initial && query.has("session") ? race.year : 2027),
      ) +
      select("stopTour", "Grand Prix", []) +
      select("tourSpeed","Camera",[["1250","Normal"],["2250","Gentle"],["650","Fast"]],"1250") +
      button("back", "← Previous") +
      button("forth", "Next →") +
      button("tourPlay", "Play tour") +
      '</div><div class="split tour"><div class=screen><canvas width=850 height=850 id=globe aria-label="Race destinations. Select a race with the Grand Prix menu or click a marker."></canvas><div id=miles></div></div><article id=arrival class=box></article></div>';
    const canvas = $("globe"),
      ctx = canvas.getContext("2d"),
      proj = geoOrthographic().translate([425, 425]).scale(392),
      path = geoPath(proj, ctx),
      grid = geoGraticule10();
    let stops,
      coords,
      n,
      center,
      pins = [],
      raf,
      interval,
      auto,
      abort,
      tick,
      draw;
    const dial=RaceInstrument(canvas,proj);
    const launch=document.createElement("button");
    launch.id="launch-flight";
    launch.type="button";
    launch.hidden=true;
    launch.onclick=()=>$("descend")?.click();
    canvas.after(launch);
    const bar=out.querySelector(".tourbar");
    bar.setAttribute("role","group");
    bar.setAttribute("aria-label","Tour controls");
    dial.controls.append(bar);
    dial.controls.after($("miles"));
    const last=window.LapResume?.read();
    if(last){
      const resume=document.createElement("a");
      resume.href=LapResume.href(last);
      resume.textContent="Resume "+last.name+" · "+last.driver+" · Lap "+last.lap;
      $("miles").after(resume);
    }
    let free=false, progress=0, pointer, dragged=false;
    function orbit(origin,dx,dy){
      pause();follow=false;cancelAnimationFrame(raf);
      free=true;
      center=dial.shift(origin,dx,dy);draw(1)
    }
    function magnify(step){
      proj.scale(Math.max(392,Math.min(980,proj.scale()+step*147)));draw(progress)
    }
    function reset(){pause();proj.scale(392);visit(n)}
    dial.wire((dx,dy)=>orbit(center,dx,dy),magnify,reset,()=>draw(progress));
    for(const [name,handler] of [["Zoom out",()=>magnify(-1)],["Recenter",reset],["Zoom in",()=>magnify(1)]]){
      const b=document.createElement("button");b.type="button";b.textContent=name;b.onclick=handler;b.style.minHeight="44px";dial.controls.insertBefore(b,bar)
    }
    canvas.onpointerdown=e=>{
      if(!e.isPrimary||e.button!==0)return;
      dragged=false;pointer=[e.clientX,e.clientY,center,e.pointerId];canvas.setPointerCapture(e.pointerId)
    };
    canvas.onlostpointercapture=()=>{pointer=null};
    canvas.onpointermove=e=>{
      if(!pointer||pointer[3]!==e.pointerId)return;
      const dx=e.clientX-pointer[0],dy=e.clientY-pointer[1];
      if(Math.hypot(dx,dy)<5&&!dragged)return;
      dragged=true;
      const factor=850/Math.min(canvas.clientWidth,canvas.clientHeight)*180/Math.PI/proj.scale();
      orbit(pointer[2],-dx*factor,dy*factor)
    };
    const km = d => RaceUnits.length(6371*d);
    const name = (i) => (i === 18 ? "Austin, Texas" : places[i][3]);
    let follow = false;
    const ends = new Map();
    function nextRound() {
      return stops.findIndex(
        (r) =>
          Date.now() < (ends.get(r.round) || Date.parse(r.start) + 10800000),
      );
    }
    async function sync() {
      if (!follow || document.hidden) return;
      const recent = stops.find(
        (r) =>
          Date.now() >= Date.parse(r.start) &&
          Date.now() - Date.parse(r.start) < 21600000,
      );
      if (recent && !ends.has(recent.round)) {
        try {
          const response = await fetch(
            "https://api.openf1.org/v1/sessions?year=2027&session_name=Race",
            { signal: AbortSignal.timeout(7000) },
          );
          const session = (await response.json()).find(
            (row) =>
              Math.abs(Date.parse(row.date_start) - Date.parse(recent.start)) <
              21600000,
          );
          if (
            session &&
            Date.parse(session.date_end) > Date.parse(session.date_start)
          )
            ends.set(recent.round, Date.parse(session.date_end));
        } catch {}
      }
      if (follow && gen === generation) {
        const next = nextRound();
        if (next >= 0 && n !== next) visit(next, true);
      }
    }
    function loadSeason(prefer) {
      const y = +$("seasonTour").value;
      stops =
        y === 2027
          ? cal.races.map((r, i) => ({ ...r, i, start: r.race_start_utc }))
          : Archive.races
              .filter((r) => r.year === y)
              .map((r) => ({ ...r, i: pos(r) }));
      coords = stops.map((r) => places[r.i].slice(0, 2));
      $("stopTour").innerHTML = options(
        stops.map((r, j) => [
          j,
          r.round + " · " + name(r.i) + (r.sprint ? " · Sprint" : ""),
        ]),
      );
      const next = nextRound();
      visit(
        prefer >= 0 && prefer < stops.length
          ? prefer
          : next < 0
            ? stops.length - 1
            : next,
        y === 2027 && prefer === undefined,
      );
      sync();
    }
    function visit(index, tracking = false) {
      free=false;pointer=null;follow = tracking;
      cancelAnimationFrame(raf);
      abort?.abort();
      n = index;
      const r = stops[n],
        i = r.i,
        pt = coords[n],
        last = coords[n - 1],
        tz =
          cal.races[i]?.venue_timezone ||
          [
            "Europe/Rome",
            "Europe/Madrid",
            "Europe/Amsterdam",
            "Asia/Kuala_Lumpur",
          ][i - 24],
        winner = r.drivers?.find((d) => String(d[2]) === "1"),
        weatherKey = r.id;
      if (r.id) race = Archive.races.find((a) => a.id === r.id);
      $("stopTour").value = n;
      history.replaceState(null, "", url());
      $("status").textContent =
        "World Tour  /  " +
        stops.length +
        " rounds  ·  " +
        km(
          coords.slice(1).reduce((a, p, j) => a + geoDistance(coords[j], p), 0),
        ) +
        " between circuits";
      $("miles").textContent = last
        ? name(stops[n - 1].i) +
          " → " +
          name(i) +
          "   ·   " +
          km(geoDistance(last, pt))
        : "Season opener";
      $("arrival").innerHTML =
        "<div class=call>Round " +
        r.round +
        (r.sprint ? " · Sprint" : "") +
        '</div><h2><img width=36 height=27 alt="' +
        esc(places[i][2].toUpperCase()) +
        '" src="' +
        "assets/tour-" + places[i][2] + ".svg" +
        '"> ' +
        esc(name(i)) +
        "</h2><p>" +
        new Intl.DateTimeFormat("en", {
          timeZone: tz,
          dateStyle: "medium",
          timeStyle: "short",
        }).format(new Date(r.start)) +
        ' local start</p><a id=descend href="studio.html?view=map&camera=fly&venue=' +
        i +
        (r.id ? "&session=" + r.id : "") +
        '#tour"><svg viewBox="0 0 1000 620" aria-hidden="true">' +
        "</svg>Fly into Circuit 3D ↗</a><div class=call id=when></div><p id=local></p><small id=weather></small>" +
        (r.id
          ? "<p>" + link("director", "Replay the race") + "</p>"
          : '<p><a href="https://open-meteo.com/">Weather by Open-Meteo</a></p>');
      const diagram = $("descend").querySelector("svg");
      Promise.all([import("./layouts.js"),import("./reference.js")]).then(() => {
        const {s}=lapLayouts.concat(archiveLayouts)[i];
        if (!diagram.isConnected) return;
        s.forEach((d, j) => {
          const path = document.createElementNS(diagram.namespaceURI, "path");
          path.setAttribute("d", d);
          path.setAttribute("fill", "none");
          path.setAttribute("stroke", ["#ff4135", "white", "#ffbe46"][j]);
          path.setAttribute("stroke-width", "16");
          path.setAttribute("stroke-linecap", "round");
          diagram.append(path);
        });
      }).catch(() => diagram.remove());
      const geography = document.createElement("div");
      geography.className="venue-pin"; $("descend").before(geography);
      const venue=document.createElement("p");
      const region=new Intl.DisplayNames(["en"],{type:"region"}).of(places[i][2].toUpperCase());
      venue.textContent=region;
      if(i<24 && window.venues[i]){
        const link=document.createElement("a");
        link.href="circuits/?round="+(i+1);
        link.textContent="2027 layout · "+RaceUnits.length(window.venues[i][2],3)+" · "+window.venues[i][3]+" turns";
        venue.append(document.createElement("br"),link)
      }
      geography.before(venue);
      circuitGeography(geography, pt);
      const board = document.createElement("div");
      $("descend").after(board);
      window.raceBoard(board,i,null,true);
      setReplayTargets(r.id ? "session="+r.id : "");
      launch.hidden=!(+$("seasonTour").value === 2027 && i >= 0 && i < 24);
      if(!launch.hidden && !auto)prepareFlight(i,gen);else discardFlight();
      launch.textContent="Fly to "+name(i)+" in 3D";
      $("descend").onclick = (e) => {
        if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        pause();
        if(!pendingFlight && !launch.hidden && $("descend")===e.currentTarget)prepareFlight(i,gen,true);
        if(pendingFlight?.i===i)pendingFlight.requested=true;
        history.pushState(null, "", e.currentTarget.href);
        restoreView(true);
      };
      const clockLocal = new Intl.DateTimeFormat("en", {
        timeZone: tz,
        timeStyle: "medium",
      });
      tick = () => {
        const left = Math.floor((Date.parse(r.start) - Date.now()) / 1000);
        $("when").textContent = winner
          ? "Winner · " + driver(winner[0])
          : left > 0
            ? "Lights out in " + Math.floor(left / 86400) + "d " + clock(left)
            : "Result pending";
        $("local").textContent =
          "Local time · " + clockLocal.format(Date.now());
      };
      tick();
      const label = $("weather");
      if (weatherKey) read("assets/tour-weather.json").then(records => {
        const w = records[weatherKey];
        if (label.isConnected) label.textContent = w
        ? "At the start · " +
          RaceUnits.temperature(w[0]) + " air · " +
          RaceUnits.temperature(w[1]) + " track" +
          (w[2] ? " · Rain" : "")
        : "No archived weather";
      }).catch(() => {});
      label.textContent = weatherKey ? "No archived weather" : "Checking current weather…";
      if (!r.id) {
        const controller = (abort = new AbortController());
        const timeout = setTimeout(() => controller.abort(), 7000);
        fetch(
          "https://api.open-meteo.com/v1/forecast?latitude=" +
            pt[1] +
            "&longitude=" +
            pt[0] +
            "&current=temperature_2m,weather_code",
          { signal: controller.signal },
        )
          .then((a) => a.json())
          .then(({ current: c }) => {
            if (!Number.isFinite(c.temperature_2m)) throw Error();
            const code = c.weather_code;
            label.textContent =
              "Now · " +
              RaceUnits.temperature(c.temperature_2m) + " · " +
              (code === 0
                ? "Clear"
                : code <= 3
                  ? "Clouds"
                  : code < 50
                    ? "Fog"
                    : code >= 95
                      ? "Thunderstorms"
                      : (code >= 71 && code <= 77) || code >= 85
                        ? "Snow"
                        : "Rain");
          })
          .catch(() => (label.textContent = "Current weather unavailable"))
          .finally(() => clearTimeout(timeout));
      }
      const nav = document.createElement("div"); nav.className="call"; nav.style.cssText="font-variant-numeric:tabular-nums;letter-spacing:.08em;line-height:1.8"; geography.before(nav);
      const duration=Number($("tourSpeed").value);
      const from = center || last || pt,
        mid = geoInterpolate(from, pt),
        start = performance.now();
      draw = (u) => {
        progress=u;if(!free)center = u===1?pt:mid(u);
        const d2=Math.PI/180, a=from[1]*d2,b=pt[1]*d2,headingDelta=(pt[0]-from[0])*d2;
        const bearing=(Math.atan2(Math.sin(headingDelta)*Math.cos(b),Math.cos(a)*Math.sin(b)-Math.sin(a)*Math.cos(b)*Math.cos(headingDelta))/d2+360)%360;
        nav.textContent=free?"Free orbit":u<1?km(geoDistance(center,pt))+" remaining · initial bearing "+Math.round(bearing)%360+"°":"Centered on "+name(i);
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
        const sea=ctx.createRadialGradient(282,195,45,425,425,proj.scale());
        sea.addColorStop(0,"#244868");
        sea.addColorStop(1,"#060f20");
        layer({ type: "Sphere" }, sea, "#92b8cb", 2);
        layer(land, "#62798b", "#a3bacc", 1);
        dial.rim();
        layer(grid, null, "#ffffff24", 1);
        dial.shade(center);
        if(dial.routes.checked)layer(
          { type: "LineString", coordinates: coords },
          null,
          "#ff8376af",
          2.2,
        );
        if (dial.routes.checked && (u < 1 || last)) {
          const fly = u < 1 ? mid : geoInterpolate(last, pt);
          layer(
            {
              type: "LineString",
              coordinates: Array.from({ length: 31 }, (_, j) =>
                fly((j * u) / 30),
              ),
            },
            null,
            "#fff",
            4,
          );
        }
        pins = [];
        coords.forEach((p, j) => {
          if (geoDistance(p, center) > Math.PI / 2) return;
          const [x, y] = proj(p);
          pins.push([x, y, j]);
          ctx.beginPath();
          ctx.arc(x, y, 6, 0, 7);
          ctx.fillStyle = j < n ? "#fe4d40" : "#fff";
          ctx.fill();
        });
        dial.render(center);
        dial.journey(center,pt,name(i),mid,u);
        if(geoDistance(center,pt)>Math.PI/2)return;
        ctx.beginPath();
        ctx.arc(...proj(pt), 13, 0, 7);
        ctx.fillStyle = "#e2261b";
        ctx.fill();
        ctx.strokeStyle = "#fff";
        ctx.lineWidth = 4;
        ctx.stroke();
      };
      function animate(now) {
        const u = reduced ? 1 : Math.min(1, Math.max(0, (now - start) / duration));
        draw(u * u * (3 - 2 * u));
        if (u < 1) raf = requestAnimationFrame(animate);
      }
      // Collapse successive selections before rasterizing the coastlines.
      if (reduced || !center) animate(start);
      else raf=requestAnimationFrame(animate);
    }
    function pause() {
      clearInterval(auto);
      auto = null;
      $("tourPlay").textContent = "Play tour";
    }
    $("seasonTour").onchange = () => {pause();loadSeason()};
    $("stopTour").onchange = (e) => {pause();visit(+e.target.value)};
    action("back", () => visit((n + stops.length - 1) % stops.length));
    action("forth", () => visit((n + 1) % stops.length));
    action("tourPlay", () => {
      if (auto) return pause();
      discardFlight();
      $("tourPlay").textContent = "Pause tour";
      auto = setInterval(() => {
        if (!document.hidden) $("forth").click();
      }, 5800);
    });
    canvas.onclick = (e) => {
      if(dragged)return;
      const b = canvas.getBoundingClientRect(),
        s = 850 / Math.min(b.width, b.height),
        x = (e.clientX - b.x - b.width / 2) * s + 425,
        y = (e.clientY - b.y - b.height / 2) * s + 425;
      const p = pins
        .map(([a, b, i]) => [Math.hypot(x - a, y - b), i])
        .sort((a, b) => a[0] - b[0])[0];
      if (p?.[0] < 32) visit(p[1]);
    };
    loadSeason(
      initial &&
        query.has("stopTour") &&
        Number.isInteger(+query.get("stopTour"))
        ? +query.get("stopTour")
        : initial && query.has("session") && !query.has("seasonTour")
          ? Archive.races.filter((r) => r.year === race.year).indexOf(race)
          : undefined,
    );
    let seconds = 0;
    interval = setInterval(() => {
      tick();
      if (++seconds % 60 === 0 && !document.hidden) {
        draw(progress);
        sync();
      }
    }, 1000);
    dispose = () => {
      clearInterval(interval);
      clearInterval(auto);
      cancelAnimationFrame(raf);
      abort?.abort();
    };
  }
  const buffers = new Map();
  function unpack(file) {
    if (!buffers.has(file))
      buffers.set(
        file,
        (async () => {
          const response = await fetchOnce("assets/" + file + ".b64");
          if (!response.ok) throw Error("Missing " + file);
          const bytes = Uint8Array.from(atob(await response.text()), (c) =>
            c.charCodeAt(0),
          );
          return new Response(
            new Blob([bytes])
              .stream()
              .pipeThrough(new DecompressionStream("gzip")),
          ).json();
        })().catch((e) => {
          buffers.delete(file);
          throw e;
        }),
      );
    return buffers.get(file);
  }
  // One batch for terrain and roofs, another for the street network.
// Interpolate a continuous ground surface from the same elevation trace
  // used by the car. Drape all map polygons onto it via a single texture.
  async function landscape(T, add, features, curve, halfWidth, lowQuality, current, road, palette) {
    // The map stays interactive while we triangulate city blocks and sample terrain.
    let deadline = performance.now()+7;
    async function breathe() {
      if (globalThis.scheduler?.yield) await scheduler.yield();
      else await new Promise(resolve=>setTimeout(resolve,0));
      deadline=performance.now()+7;
      return current();
    }
    const width=1500, depth=1000, nx=lowQuality?90:250, nz=lowQuality?60:168;
    const line=curve.getPoints(lowQuality?360:480);
    const ground=new T.PlaneGeometry(width,depth,nx,nz).rotateX(-Math.PI/2);
    const pos=ground.attributes.position, shade=new Float64Array(pos.count*2);
    const edgeRadius=halfWidth*1.22+Math.hypot(width/nx,depth/nz);
    const edgeSquared=edgeRadius*edgeRadius;
    // PlaneGeometry has a fixed X per column and Z per row. Reuse those
    // distances without changing the lap sample order or interpolation precision.
    const samples=line.length;
    const heights=Float64Array.from(line,p=>p.y);
    const dx2=new Float64Array((nx+1)*samples),dz2=new Float64Array(samples);
    for(let col=0;col<=nx;col++){
      const x=pos.getX(col);
      for(let j=0;j<samples;j++)dx2[col*samples+j]=(line[j].x-x)**2;
    }
    for(let k=0;k<pos.count;k++){
      if (!(k % 256) && performance.now()>deadline && !await breathe()) return null;
      const x=pos.getX(k),z=pos.getZ(k);
      const column=k%(nx+1),offset=column*samples;
      if(column===0)for(let j=0;j<samples;j++)dz2[j]=(line[j].z-z)**2;
      let total=0,weight=0,cap=Infinity,nearest=Infinity;
      for(let j=0;j<samples;j++){
        const d=dx2[offset+j]+dz2[j];
        const w=1/((d+65)*(d+65));
        total+=heights[j]*w;weight+=w;
        nearest=Math.min(nearest,d);
        if(d<edgeSquared)cap=Math.min(cap,heights[j]);
      }
      // Carve through the lower branch at a crossing, leaving the bridge
      // separate. Taper to the datum outside the mapped area.
      const blend=Math.min(1,(width/2-Math.abs(x))/150,(depth/2-Math.abs(z))/140);
      const h=Math.min(total/weight,cap-(road ? .32 : 0));
      pos.setY(k,-5+(h+10.36)*blend);
      shade[2*k]=Math.min(1,.73+Math.sqrt(nearest)/110);
      shade[2*k+1]=blend;
    }
    ground.computeVertexNormals();
    const normal=ground.attributes.normal, tones=new Float32Array(pos.count*3);
    for(let i=0;i<pos.count;i++){
      const v=shade[2*i]*Math.max(.42,Math.min(1.3,.96+shade[2*i+1]**6*(normal.getX(i)*.76+normal.getZ(i)*.63)));
      tones[3*i]=tones[3*i+1]=tones[3*i+2]=v;
    }
    ground.setAttribute("color",new T.BufferAttribute(tones,3));
    function height(x,z) {
      const u=Math.min(nx-.001,Math.max(0,(x/width+.5)*nx));
      const v=Math.min(nz-.001,Math.max(0,(z/depth+.5)*nz));
      const a=Math.floor(u),b=Math.floor(v),i=a+(nx+1)*b;
      const row=j=>pos.getY(j)*(1-u+a)+pos.getY(j+1)*(u-a);
      return row(i)*(1-v+b)+row(i+nx+1)*(v-b);
    }
    const sight=palette?.place?.({height});
    const atlas=document.createElement("canvas");
    atlas.width=lowQuality && !palette?1024:2048;atlas.height=Math.round(atlas.width*depth/width);
    const brush=atlas.getContext("2d");
    brush.scale(atlas.width/width,atlas.height/depth);
    brush.translate(width/2,depth/2);
    brush.fillStyle=palette?.ground || "#bac4b8";brush.fillRect(-width/2,-depth/2,width,depth);
    // Bake the mowing bands once, before drawing the surrounding streets.
    if (palette) {
      brush.fillStyle="rgba(255,255,224,.085)";
      for(let x=-width/2;x<width/2;x+=14)brush.fillRect(x,-depth/2,7,depth);
    }
    // One repeating facade atlas for the entire city. Reserve the top strip
    // for solid roofs, so a roof and its walls can share a single draw call.
    const facade=document.createElement("canvas");
    facade.width=256; facade.height=256;
    const glass=facade.getContext("2d");
    let lit=false;
    function paintWindows(night) {
      glass.fillStyle=night?"#546d92":"#ffffff";glass.fillRect(0,0,256,256);
      for(let floor=0;floor<15;floor++) {
        const y=16+floor*16;
        glass.fillStyle=night?"#334666":"#b7c2ca";glass.fillRect(0,y,256,2);
        for(let bay=0;bay<16;bay++) {
          const x=bay*16;
          glass.fillStyle=["#6787a2","#99acb7","#57748a","#c8d5da","#7294ac"][(bay*7+floor*3+bay*floor)%5];
          if(palette && !night)glass.fillStyle=["#abc0cb","#c6d4d8","#96b0be","#aec3cd"][(bay+floor*bay)%4];
          if(night)glass.fillStyle=(bay*13+floor*3+floor*bay)%7<2?"#ffe9a6":"#293c60";
          glass.fillRect(x+2,y+4,12,9);
          glass.fillStyle="#2d415688";glass.fillRect(x+2,y+4,12,2);
          glass.fillStyle="#ffffff80";glass.fillRect(x+8,y+5,1,8);
        }
      }
    }
    paintWindows(false);
    const skin=new T.CanvasTexture(facade);
    skin.wrapS=T.RepeatWrapping; skin.colorSpace=T.SRGBColorSpace;
    // Keep nearby buildings together so off-camera blocks can be culled.
    const tiles=new Map();
    let tile;
    const flat=[0,.97,0,.97,0,.97];
    function tri(a,b,c,color,tex=flat) {
      const {vertices,colors,uv}=tile;
      vertices.push(...a,...b,...c);
      uv.push(...tex);
      for(let k=0;k<3;k++)colors.push(color.r,color.g,color.b);
    }
    for(const layer of [3,2,4,1])for(const feature of features){
      const type=feature[0],roof=feature[1];
      if(type!==layer||feature.length<6)continue;
      if (performance.now()>deadline && !await breathe()) return null;
      const ring=[];
      for(let j=2;j<feature.length;j+=2)ring.push(new T.Vector2(feature[j]/10-500,feature[j+1]/10-310));
      brush.beginPath();
      for(const p of ring)brush.lineTo(p.x,p.y);
      if(type===4){
        brush.strokeStyle="#879294";brush.lineWidth=2.8;brush.stroke();
        brush.strokeStyle="#e3e4dc";brush.lineWidth=1.8;brush.stroke();continue;
      }
      brush.closePath();
      if(type!==1){
        if(type===2){
          const sea=brush.createLinearGradient(-300,-250,200,350);
          sea.addColorStop(0,"#55b9bb");sea.addColorStop(1,"#145177");
          brush.fillStyle=sea;brush.fill();
          brush.lineWidth=2;brush.strokeStyle="#a2dbd9";brush.stroke();
        }else{brush.fillStyle=palette?.grass || "#629574";brush.fill();}
        continue;
      }
      // Coarse footprints can straddle the driving surface at street venues.
      if(road){
        const box=new T.Box2().setFromPoints(ring).expandByScalar(halfWidth);
        const intersectsLane=p=>p.x>=box.min.x && p.x<=box.max.x && p.z>=box.min.y && p.z<=box.max.y;
        if(line.some(intersectsLane) || palette?.pit?.some(intersectsLane))continue;
      }
      if(sight && new T.Box2().setFromPoints(ring).distanceToPoint(new T.Vector2(sight.focus.x,sight.focus.z))<palette.clearance)continue;
      const district=Math.floor(ring[0].x/110)+32*Math.floor(ring[0].y/110);
      tile=tiles.get(district);
      if(!tile)tiles.set(district,tile={vertices:[],colors:[],uv:[]});
      const top=Math.max(...ring.map(p=>height(p.x,p.y)))+roof+8;
      const xyz=(v,y=top)=>[v.x,y,v.y];
      const key=Math.abs(Math.round(ring[0].x*5+ring[0].y));
      const finishes=palette ? [0xf1e5d8,0xfff7ef,0xd9e2e9,0xefdacf,0xf3f2ef] : [0xd5d4cc,0xe6e2d9,0xc5ced4,0xddd1c3,0xf0eeea];
      const ink=new T.Color(finishes[key%5]);
      // Fit a small utility enclosure inside a roof triangle. The inscribed
      // circle keeps the corners inside narrow or concave footprints.
      let room=0, center;
      for(const f of T.ShapeUtils.triangulateShape(ring,[])) {
        const [a,b,c]=f.map(j=>ring[j]);
        tri(xyz(a),xyz(b),xyz(c),ink);
        const u=b.distanceTo(c),v=c.distanceTo(a),w=a.distanceTo(b),sum=u+v+w;
        const radius=Math.abs((a.x-c.x)*(b.y-c.y)-(b.x-c.x)*(a.y-c.y))/sum;
        if(radius>room) {
          room=radius;
          center=a.clone().multiplyScalar(u).addScaledVector(b,v).addScaledVector(c,w).divideScalar(sum);
        }
      }
      if(room>1.4 && key%4) {
        const size=Math.min(1.6,room*.52);
        const cap=[[1,1],[1,-1],[-1,-1],[-1,1]].map(([dx,dy])=>
          new T.Vector2(center.x+size*dx,center.y+.76*size*dy));
        const roofPoint=v=>xyz(v,top+size*.74);
        const metal=ink.clone().multiplyScalar(.78);
        tri(roofPoint(cap[0]),roofPoint(cap[1]),roofPoint(cap[2]),metal);
        tri(roofPoint(cap[0]),roofPoint(cap[2]),roofPoint(cap[3]),metal);
        cap.forEach((a,k)=>{
          const b=cap[(k+1)%4],wall=metal.clone().multiplyScalar(k%2?.48:.32);
          tri(xyz(a),xyz(b),roofPoint(a),wall);
          tri(roofPoint(a),xyz(b),roofPoint(b),wall);
        });
      }
      const offset=Math.min(21,(roof+8)*.72);
      brush.fillStyle="rgba(21,39,53,.19)";
      ring.forEach((a,j)=>{
        const b=ring[(j+1)%ring.length];
        const dx=b.x-a.x,dz=b.y-a.y;
        const length=Math.hypot(dx,dz)||1;
        const light=(palette?.8:.59)+(palette?.18:.35)*((dx*.8-dz*.6)/length);
        const c=ink.clone().multiplyScalar(light);
        const u=Math.max(1,Math.round(length/1.45))/16;
        const h=Math.min(15,Math.max(1,Math.round((top+6)/(palette?2.65:1.9))))/16;
        brush.beginPath();brush.moveTo(a.x,a.y);brush.lineTo(b.x,b.y);
        brush.lineTo(b.x+offset,b.y+offset*.65);brush.lineTo(a.x+offset,a.y+offset*.65);brush.fill();
        tri(xyz(a),xyz(b),xyz(a,-6),c,[0,h,u,h,0,0]);
        tri(xyz(b,-6),xyz(a,-6),xyz(b),c,[u,0,0,0,u,h]);
      });
    }
    const facades=new T.MeshBasicMaterial({map:skin,vertexColors:true,side:T.DoubleSide});
    for(const {vertices,colors,uv} of tiles.values()){
      if(!vertices.length)continue;
      const surface=new T.BufferGeometry();
      surface.setAttribute("position",new T.Float32BufferAttribute(vertices,3));
      surface.setAttribute("color",new T.Float32BufferAttribute(colors,3));
      surface.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
      surface.computeBoundingSphere();
      add(new T.Mesh(surface,facades));
    }
    tiles.clear();
    // Sample the painted map once to exclude water, service roads and shadows.
    const sw=512,sh=Math.round(sw*atlas.height/atlas.width);
    let pixels=null;
    if(palette){
      const mask=document.createElement("canvas");
      mask.width=sw;mask.height=sh;
      const ctx=mask.getContext("2d");
      ctx.drawImage(atlas,0,0,sw,sh);
      pixels=ctx.getImageData(0,0,sw,sh).data;
      mask.width=mask.height=1;
    }
    const texture=new T.CanvasTexture(atlas);
    texture.colorSpace=T.SRGBColorSpace;
    if(lowQuality)texture.minFilter=T.LinearMipmapNearestFilter;
    // Share vertex buffers and texture. Only submit visible patches of the ground.
    const turf=new T.MeshBasicMaterial({map:texture,vertexColors:true});
    const step=lowQuality?15:42;
    const indices=ground.index.array;
    const grid=palette?.tunnel ? {nx,nz,width,depth,patches:[],turf,ground} : null;
    for(let z=0;z<nz;z+=step)for(let x=0;x<nx;x+=step){
      const patch=new T.BufferGeometry();
      for(const attr of ["position","uv","color"])patch.setAttribute(attr,ground.attributes[attr]);
      const endX=Math.min(x+step,nx),endZ=Math.min(z+step,nz);
      const subset=[],bounds=new T.Box3(),corner=new T.Vector3();
      for(let r=z;r<=endZ;r++){
        if(r<endZ)subset.push(...indices.subarray(6*(r*nx+x),6*(r*nx+endX)));
        for(let c=x;c<=endX;c++)bounds.expandByPoint(corner.fromBufferAttribute(pos,r*(nx+1)+c));
      }
      patch.setIndex(subset);
      grid?.patches.push(patch);
      patch.boundingBox=bounds;
      patch.boundingSphere=bounds.getBoundingSphere(new T.Sphere());
      // The car, track and stands fill most of the view. Let depth testing
      // reject the ground texels behind them before sampling the atlas.
      add(new T.Mesh(patch,turf)).renderOrder=2;
    }
    const base=add(new T.Mesh(new T.PlaneGeometry(8000,8000),new T.MeshBasicMaterial()));
    base.rotation.x=-Math.PI/2;base.position.y=-5.05;base.renderOrder=3;
    return {height,base,sight,grid,plantable(x,z){
      const u=Math.floor((.5+x/width)*sw),v=Math.floor((.5+z/depth)*sh);
      const k=4*(v*sw+u);
      return pixels && pixels[k+1]>pixels[k+2]+24 && pixels[k+1]>pixels[k]+8;
    },treeShadow(x,z,r){
      brush.fillStyle="rgba(18,54,43,.32)";
      brush.beginPath();
      brush.ellipse(x+r*.64,z+r*.36,r*1.38,r*.86,.4,0,2*Math.PI);
      brush.fill();
    },finishPlanting(){pixels=null;},light(night){
      base.material.color.set(night?0x162235:palette?.ground || 0xb3bfb6);
      turf.color.set(night?(palette?0x307893:0x263452):0xffffff);
      if(palette && lit!==night){
        paintWindows(night);
        skin.needsUpdate=true;
        lit=night;
      }
      facades.color.set(night && !palette?0x52658a:0xffffff);
    }};
  }
// The circuit and the car share a scale. A separate ring marks the car from above.
  function racer(T, add, metric=false) {
    const vertices = [], colors = [];
    const carbon = 0x191f27, paint = 0xe32a21;
    function part(geometry, color, x, y, z, rx=0, ry=0, rz=0) {
      geometry.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z);
      const {position, normal} = geometry.attributes;
      const c = new T.Color(color);
      const indices = geometry.index;
      for (let k=0; k<(indices?.count ?? position.count); k++) {
        const i = indices ? indices.getX(k) : k;
        const light = .68 + .28 * normal.getY(i) - .1 * normal.getX(i);
        // Normalize to unit width and axle spacing. Keep tires circular.
        const x0=position.getX(i),y0=position.getY(i),z0=position.getZ(i);
        const z1=Math.abs(z)===3.22 ? z/6.44+(z0-z)*.108 :
          Math.abs(z0)<=3.22 ? z0/6.44 : Math.sign(z0)*(.5+(Math.abs(z0)-3.22)*.13);
        if(metric)vertices.push(x0/5.096,(y0-.01)*.39,z1);
        else vertices.push(x0,y0,z0);
        colors.push(c.r*light,c.g*light,c.b*light);
      }
      geometry.dispose();
    }
    const box = (w,h,d,...args) => part(new T.BoxGeometry(w,h,d),...args);
    const shell = (w,h,d,...args) => part(new T.SphereGeometry(1,16,10).scale(w,h,d),...args);
    const link = (a,b,width) => part(new T.TubeGeometry(new T.LineCurve3(
      new T.Vector3(...a),new T.Vector3(...b)),1,width,5,false),carbon,0,0,0);
    box(3.94,.16,6.1,carbon,0,.32,-.55);
    shell(1.02,.91,3.55,paint,0,1.18,-.75);
    part(new T.CylinderGeometry(.29,.86,4.8,12).scale(1,1,.7),paint,0,1.13,2.55,1.68);
    shell(.63,.85,1.92,paint,0,1.86,-1.53,.24);
    shell(.68,.32,1.13,carbon,0,1.96,.46);
    shell(.43,.49,.45,0xffcf43,0,2.25,.31);
    shell(.436,.14,.45,0x0b2435,0,2.33,.34);
    for (const s of [-1,1]) {
      shell(.72,.52,2.11,paint,1.13*s,1,-.65,-.1);
      shell(.49,.25,.12,carbon,1.21*s,1.16,1.05);
      link([.74*s,2.35,-.38],[.71*s,2.6,.83],.073);
      link([.71*s,2.6,.83],[0,2.48,1.24],.073);
      box(.12,.94,1.36,paint,s*2.08,2,-4.68);
      box(.1,.55,1.35,carbon,s*2.43,.56,4.78);
      for (const z of [-3.22,3.22]) {
        for (const side of [-1,1]) link([0,1.22,z+.87*side],[s*1.93,.85,z],.073);
        const width = z>0 ? .89 : 1.14;
        const x = s*(2.5-width/2);
        part(new T.CylinderGeometry(.93,.93,width,24),0x202128,x,.94,z,0,0,Math.PI/2);
        part(new T.CylinderGeometry(.58,.58,width+.02,24),0x4a515c,x,.94,z,0,0,Math.PI/2);
        part(new T.TorusGeometry(.76,.038,5,24),0xffca46,2.51*s,.94,z,0,Math.PI/2);
        part(new T.CylinderGeometry(.18,.18,width+.07,12),carbon,x,.94,z,0,0,Math.PI/2);
      }
    }
    link([0,2.48,1.24],[0,1.64,1.45],.08);
    link([0,.8,-4],[0,1.94,-4.75],.13);
    for(let i=0;i<3;i++) {
      box(4.2,.1,.44,i===2?0xffffff:carbon,0,1.86+.21*i,-4.34-.39*i,.31);
      box(4.85,.09,.48,i===2?paint:carbon,0,.35+.13*i,5.17-.4*i,.27);
    }
    box(.36,.3,.15,0xff3522,0,.77,-4.47);
    const mesh = new T.BufferGeometry();
    mesh.setAttribute("position",new T.Float32BufferAttribute(vertices,3));
    mesh.setAttribute("color",new T.Float32BufferAttribute(colors,3));
    return add(new T.Mesh(mesh,new T.MeshBasicMaterial({vertexColors:true})));
  }
  // Integrate speed separately in each timed sector. Propagate gaps to the HUD.
  function fromCar(samples, splits, year) {
    const boundaries = [
      0,
      splits[0],
      splits[0] + splits[1],
      splits.reduce((a, b) => a + b, 0),
    ];
    const output = [];
    for (let j = 0; j < 3; j++) {
      const start = boundaries[j],
        end = boundaries[j + 1],
        chunk = samples.filter((s) => s.t >= start && s.t < end);
      if (
        chunk.length < 2 ||
        chunk[0].t - start > 2 ||
        end - chunk.at(-1).t > 2
      )
        throw Error("Incomplete sector");
      let d = 0;
      const rows = chunk.map((s, k) => {
        const prev = chunk[k - 1] || { ...s, t: start };
        if (s.t - prev.t > 2) throw Error("Missing samples");
        d += ((s.speed + prev.speed) * (s.t - prev.t)) / 2;
        return [s.t * 1000, s.speed, RaceInstruments.channelValue(s, "brake", year), s.throttle, s.n_gear, d, s];
      });
      d += (end - chunk.at(-1).t) * chunk.at(-1).speed;
      if (!d) throw Error("No distance");
      for (const row of rows) {
        row[5] = 10000 * (j + row[5] / d);
        output.push(row);
      }
    }
    return output;
  }

  // Only the selected venue gets a warmed renderer. Cancel on a venue change.
  const sampledPaths=new WeakMap();
  let pendingFlight, prepTimer;
  // A direct link can allocate its canvas before Studio finishes loading.
  // If the visitor leaves first, no renderer exists to dispose of it.
  function releaseEntry() {
    const entry=window.circuitEntry;
    if(!entry)return;
    delete window.circuitEntry;
    entry.context.getExtension("WEBGL_lose_context")?.loseContext();
  }
  function discardFlight() {
    clearTimeout(prepTimer);
    const job=pendingFlight;
    pendingFlight=null;
    if(!job)return;
    job.cancelled=true;
    // Three.js polls shader programs until compilation finishes. Disposing a
    // material during that poll removes the program the next callback reads.
    job.finished.then(() => releaseScene(job.scene, job.renderer));
  }
  function releaseScene(scene, renderer) {
    scene?.traverse(o=>{
      if(o.isInstancedMesh)o.dispose();
      (Array.isArray(o.material)?o.material[0]:o.material)?.map?.dispose();
      o.geometry?.dispose();
      if(Array.isArray(o.material))o.material[0]?.dispose();else o.material?.dispose();
    });
    renderer?.dispose();
    renderer?.forceContextLoss?.();
  }
  // Fetch the core and venue modules while the scene data is in flight.
  // The 2D guide never imports WebGL or the 3D scenery.
  const rideURL = i => "assets/ride-" + i + ".json";
  const venueKit=i=>i>=0 && i<CircuitList.names.length ? import("./geometry/kit.js").then(kit=>{
    Promise.resolve(kit.prepareWidths(i)).catch(()=>{});
    return kit;
  }) : null;
  function prepareFlight(i,gen,requested=false) {
    discardFlight();
    if(!requested && (reduced || navigator.connection?.saveData || /2g/.test(navigator.connection?.effectiveType)))return;
    const start=async()=>{
      if(gen!==generation || document.hidden)return;
      let done;
      const canvas=document.createElement("canvas");
      const context=canvas.getContext("webgl2",{alpha:true,antialias:false});
      if(!context)return;
      const job=pendingFlight={i,requested,context,finished:new Promise(resolve=>{done=resolve;})};
      const current=()=>!job.cancelled;
      try {
        const [T,ride,area,kit]=await Promise.all([
          import("./three.module.min.js"),read(rideURL(i)),
          unpack("scenery-"+Math.floor(i/4)),venueKit(i),import("./three.core.min.js"),import("./layouts.js"),import("./reference.js")
        ]);
        if(!current())return;
        layouts ??= lapLayouts.concat(archiveLayouts);
        const scene=job.scene=new T.Scene();
        const built=await circuitBase(T,scene,i,layouts[i],ride,area,null,"mini","fly",true,current,kit);
        if(!current() || !built)return;
        const renderer=job.renderer=new T.WebGLRenderer({canvas,context});
        renderer.setSize(96,72,false);
        built.lamps.forEach(lamp=>lamp.visible=false);
        const lens=new T.PerspectiveCamera(50,4/3,.15,4500);
        lens.position.set(0,1300,20);
        lens.lookAt(0,0,0);
        scene.fog=new T.Fog(0xbde2f8,500,2400);
        // If the user already tapped, let the actual camera do the first
        // draw. Do not upload an overhead view just to throw it away.
        const compiled=!job.requested;
        if(compiled){
          await renderer.compileAsync(scene,lens);
          if(!current())return;
          if(!job.requested)renderer.render(scene,lens);
        }
        job.ready={canvas,context,renderer,scene,built,compiled};
      } catch {
        if(current())discardFlight();
      } finally {
        if(!job.renderer)context.getExtension("WEBGL_lose_context")?.loseContext();
        done();
      }
    };
    if(requested)start();
    else prepTimer=setTimeout(start,180);
  }
  async function circuitBase(T,scene,i,l,ride,area,custom,mode,cameraMode,compactTerrain,current,kit) {
        const overview=["stationary","orbit"].includes(cameraMode);
        const meta = custom || l,
          reference = ride.trace,
          trace = custom?.trace || reference,
          splits = meta.splits,
          duration = splits.reduce((a, b) => a + b, 0),
          z = reference.map((s) => s[6]),
          low = Math.min(...z),
          high = Math.max(...z),
          distance =
            (venues[i]?.[2] || [4.909, 4.657, 4.259, 5.543][i - 24]) * 1000;
        const pts = sampledPaths.get(l) || l.s.map(points),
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
        // A zero in the venue table can mask real, small changes in the
        // reference lap. Z samples use decimeters. Keep a positive range.
        sampledPaths.set(l,pts);
        const road=kit ? await kit.profile(i,pts,scale,distance) : null;
        if(!current())return;
        const publishedRange=road?.relief || venues[i]?.[4];
        const relief=publishedRange>0 ? publishedRange : (high-low)/10;
        const height = v => (v-low)/Math.max(1, high-low)*relief*scale;
        const line = [];
        const perSector=road?(compactTerrain?200:240):80;
        const samplesPerLap=perSector*3;
        const crestAt=road && i===14 ? road.at(1771) : 0;
        const lowAt=road && i===14 ? road.at(499) : 0;
        const minQ=reference.find(r=>r[6]===low)[5]/30000;
        const maxQ=reference.find(r=>r[6]===high)[5]/30000;
        function level(q){
          // At Suzuka the upper trace snaps down toward the lower deck.
          // Interpolate from the adjacent stretch of the back straight.
          if(i===3 && q>.708 && q<.742){
            const f=(q-.708)/.034;
            return (31.8+.3*f)*scale;
          }
          if(road?.elevation)return road.elevation(road.metres(q))*scale;
          if(i===14){
            q=q<lowAt?q*minQ/lowAt:q<crestAt?minQ+(maxQ-minQ)*(q-lowAt)/(crestAt-lowAt):maxQ+(1-maxQ)*(q-crestAt)/(1-crestAt);
          }
          let lo=0,hi=reference.length-1;
          while(lo<hi){const mid=(lo+hi)>>1;if(reference[mid][5]<30000*q)lo=mid+1;else hi=mid}
          const k=lo;
          if(k<=0)return height(reference[0][6]);
          const a=reference[k-1],b=reference[k];
          return height(a[6]+(b[6]-a[6])*(30000*q-a[5])/Math.max(1,b[5]-a[5]));
        }
        let ri=0;
        for (let k = 0; k < samplesPerLap; k++) {
          const targetQ=k*30000/samplesPerLap;
          while(ri<reference.length-1 && reference[ri][5]<targetQ)ri++;
          const j = Math.floor(k/perSector),
            [x, y] = at(pts[j], (k%perSector)/perSector),
            ref = reference[ri];
          line.push(new T.Vector3(x - 500, road?level(k/samplesPerLap):height(ref[6]), y - 310));
        }
        if(road){
          // Suppress GPS jitter before deriving pitch from the centerline.
          for(let pass=0;pass<3;pass++){
            const before=line.map(v=>v.clone());
            line.forEach((v,j)=>v.multiplyScalar(.5).addScaledVector(before[(j+line.length-1)%line.length],.25).addScaledVector(before[(j+1)%line.length],.25));
          }
        }
        const curve = new T.CatmullRomCurve3(line, true);
        function add(obj) {
          scene.add(obj);
          return obj;
        }
        const mat = (c) => new T.MeshBasicMaterial({ color: c });
        const tube = (path, w, c) =>
          add(
            new T.Mesh(
              new T.TubeGeometry(path, Math.min(300, Math.max(48, path.points.length * 4)), w, 6, path.closed),
              mat(c),
            ),
          );
// Everything follows the same sampled centerline and reference height.
        // Each cross section shares an edge with its neighbor, even through turns.

        // A layer changes road paint only. Keep the same car, scenery, pit
        // lane, track profile and textures when reading different channels.
        const halfWidth = road ? road.width(0)*scale/2 : Math.max(overview ? 6 : 4,6*scale);
        // Give taps and back navigation a turn between heavy geometry batches.
        // A circuit change cancels the old build before the next batch starts.
        let batchStart=performance.now();
        async function checkpoint(){
          if(performance.now()-batchStart>12){
            if(globalThis.scheduler?.yield)await scheduler.yield();
            else await new Promise(done=>setTimeout(done,0));
            batchStart=performance.now();
          }
          return current();
        }
        const sand = [0,1,21,22,23].includes(i);
        const city = [5,7,15,17].includes(i);
        const pitPoints = points(l.pit);
        const palette = {
          tunnel:i===23,
          pit:pitPoints.map(({x,y})=>({x:x-500,z:y-310})),
          kerb:i===11?0xffcf32:0xfffcf3,
          place:kit ? surface=>kit.icons(T,add,curve,line,road,scale,i,surface,compactTerrain,palette.pit) : null,
          clearance:26*scale,
          ground:sand?"#edddc0":city?"#e9e8df":"#bbd5a4",
          grass:sand?"#b1ce8e":city?"#a5d2aa":"#90bf95",
          shadow:sand?0xe7d1a9:city?0xded8c6:0xa3c78e
        };
        const terrain = await landscape(T, add, area?.[i] || [], curve, halfWidth, compactTerrain,
          current, road, palette);
        if (!terrain || !current() || !await checkpoint()) return;
        const pitRoute = road ? kit.makePitRoute(
          T,add,curve,line,road,scale,terrain,pitPoints,i) : null;
        if (terrain.grid) terrain.grid=null;
        if (!current()) return;
        // Record only the road vertices. A driver or layer change repaints
        // the existing buffers once, without another mesh or per-frame work.
        const roadPaint=[];
        const tones=colors=>colors.map(color=>new T.Color(color));
        const sectors=tones([0xff625d,0xf2f4f7,0xffb547]);
        const [pavementGray,asphalt,unknown,braking,released]=tones([0x515969,0x515969,0x929cab,0xff454b,0x78e6ce]);
        const speeds=tones([0x3899ff,0x42d6ed,0x39e39b,0xffcf4c,0xff544f]);
        const speedColor=new T.Color();
        function ribbon(layer,row,q,base){
          if(layer==="sector")return sectors[Math.floor(q/10000)];
          if(layer==="brake"){
            const value=row?.[2];
            if(value===true || value===1 || value===100)return braking;
            if(value===false || value===0)return released;
            return unknown;
          }
          if(layer==="speed"){
            const kph=row?.[1];
            if(!Number.isFinite(kph) || kph<0 || kph>450)return unknown;
            // Fixed stops at 0, 100, 200, 300 and 350+ km/h across every lap.
            const j=Math.min(3,Math.floor(kph/100));
            const fraction=Math.min(1,(kph-j*100)/(j===3?50:100));
            return speedColor.copy(speeds[j]).lerp(speeds[j+1],fraction);
          }
          return base;
        }
        // Pavement builds the miniature's exact base color, including bridge shadows.
        let paintedLayer="mini",paintedTrace=null;
        function setSurface(layer,rows){
          const data=layer==="speed" || layer==="brake" ? rows : null;
          if(layer===paintedLayer && data===paintedTrace)return;
          const base=layer==="asphalt"?asphalt:pavementGray;
          let k=0;
          for(const {attribute,strips} of roadPaint){
            for(const {start,q,shade} of strips){
              // Match the dashboard's last recorded sample. Never borrow the
              // first value before a trace starts or fill the end of a gap.
              while(data && k+1<data.length && data[k+1][5]<=q)k++;
              const row=data?.[k], next=data?.[k+1];
              const valid=row && row[5]<=q && next && next[0]-row[0]<=1000;
              const ink=ribbon(layer,valid?row:null,q,base);
              // Each adjacent band occupies two triangles, six vertices.
              for(let n=0;n<18;n++){
                const c=n>=6 && n<12?ink:base;
                attribute.setXYZ(start+n,c.r*shade,c.g*shade,c.b*shade);
              }
            }
            attribute.needsUpdate=true;
          }
          paintedLayer=layer;
          paintedTrace=data;
        }
        function pavement(path, half, pitLane=false) {
          const vertices=[], colors=[];
          const ink=new T.Color(),green=new T.Color(palette.shadow);
          const corners=Array.from({length:4},()=>new T.Vector3());
          let strips=[];
          const count=pitLane ? 160 : road ? (compactTerrain && !road.bridge?960:1440) : compactTerrain ? 480 : 960;
          const section = j => {
            const tangent=path.getTangent(j/count);
            const point=path.getPoint(j/count);
            point.y += pitLane ? .7 : 5.8;
            const side = new T.Vector3(-tangent.z,0,tangent.x).normalize();
            if(road && !pitLane){
              const d=road.metres(j/count),slope=road.bank(d);
              side.y=-slope;
              side.normalize();
              const ratio=scale*road.width(d)/(2*half);
              return {side,at:(offset,v=new T.Vector3())=>v.copy(point).addScaledVector(side,ratio*offset)};
            }
            return {side,at:(offset,v=new T.Vector3())=>v.copy(point).addScaledVector(side,offset)};
          };
          let a=section(0);
          for(let i=0;i<count;i++) {
            const b=section(i+1);
            const q=(i+.5)/count;
            const shade=road?.bridge && !pitLane
              ? .38+.62*Math.min(1,Math.max(0,(Math.abs(road.metres(q)-2538)-6)/6)) : 1;
            function band(left,right,color) {
              const p=a.at(left,corners[0]), q=a.at(right,corners[1]);
              const r=b.at(left,corners[2]), s=b.at(right,corners[3]);
              ink.set(color).multiplyScalar(shade);
              for(const v of [p,q,r,q,s,r]) {
                vertices.push(v.x,v.y,v.z);
                colors.push(ink.r,ink.g,ink.b);
              }
            }
            const bridge=road?.bridge && !pitLane && Math.abs(road.metres((i+.5)/count)-4910)<28;
            if(bridge){
              const lower=(v)=>v.add(new T.Vector3(0,-scale*1.05,0));
              const p=lower(a.at(-half*1.29)),q=lower(a.at(half*1.29));
              const r=lower(b.at(-half*1.29)),s=lower(b.at(half*1.29));
              for(const v of [p,q,r,q,s,r]){
                vertices.push(v.x,v.y,v.z);colors.push(.065,.078,.096);
              }
            }
            // Tie both road edges into their local terrain. Keep the deck
            // shallow over a second, lower section of track (e.g. Suzuka).
            for(const offset of (bridge?[-half*1.29,half*1.29]:[-half,half])){
              const p=a.at(offset),q=b.at(offset);
              const bottom=v=>bridge?new T.Vector3(v.x,v.y-1.05*scale,v.z):new T.Vector3(v.x,Math.max(v.y-8,Math.min(v.y-.3,terrain.height(v.x,v.z)-1.1)),v.z);
              const u=bottom(p),v=bottom(q);
              for(const t of [p,q,u,q,v,u]){
                vertices.push(t.x,t.y,t.z);colors.push(...(bridge?[.33,.385,.408]:[.082,.097,.12]));
              }
            }
            const edge=half*(road ? .954 : .91);
            if (pitLane) band(-edge,edge,0x556271);
            else {
              const lane=half*(overview ? .66 : cameraMode==="above" ? .39 : .16);
              strips.push({start:vertices.length/3,q:q*30000,shade});
              band(-edge,-lane,pavementGray);
              band(-lane,lane,pavementGray);
              band(lane,edge,pavementGray);
            }
            const bend = a.side.x*b.side.z - a.side.z*b.side.x;
            for(const sign of [-1,1]) {
              // The service road ends at the racing surface. Leave a continuous
              // asphalt apron in each merge zone, clear of paint, walls and grass.
              if(!pitLane && pitRoute?.opening(q,sign)){
                // A flush, broken white edge shows which path continues along the lap.
                band(sign*edge,sign*half,i%2 ? 0xf3f5f7 : pavementGray);
                band(sign*half,sign*half*1.29,pavementGray);
                continue;
              }
              if(!pitLane) {
                const curb=sign*bend>.003*960/count;
                const paint=i%2 ? 0xed4245 : (palette.kerb || 0xfffcf3);
                band(sign*half,sign*half*1.17,curb?paint:0x667483);
                band(sign*half*1.17,sign*half*1.28,curb?0xf5e2b4:0xb5c2c5);
                // Slope the verge down to the terrain. Leave the bridge deck clear.
                if(!bridge && !road?.bridge && !city) {
                  const foot=a.at(sign*half*1.28),next=b.at(sign*half*1.28);
                  const toe=a.at(sign*half*2.12),end=b.at(sign*half*2.12);
                  for(const v of [toe,end])v.y=terrain.height(v.x,v.z)-.2;
                  for(const v of [foot,next,toe,next,end,toe]){
                    vertices.push(v.x,v.y,v.z);
                    colors.push(green.r,green.g,green.b);
                  }
                }
              }
              if(!pitLane && !overview){
                // Narrow outer barriers with a sunlit lip, batched into the road mesh.
                const rail=sign*half*1.29;
                const foot=a.at(rail),next=b.at(rail);
                const top=foot.clone(),end=next.clone();
                top.y+=road?scale*.92:.8;end.y+=road?scale*.92:.8;
                for(const pt of [foot,next,top,next,end,top]){
                  vertices.push(pt.x,pt.y,pt.z);
                  const c=(pt===top || pt===end) ? .61 : .14;
                  colors.push(c,c*1.04,c*1.1);
                }
              }
              band(sign*edge,sign*half,0xf3f5f7);
            }
            a=b;
            // A close camera sees only a few hundred metres. Bound each strip
            // separately so Three can skip the rest without changing detail.
            if(i+1===count || (road && !pitLane && !overview && (i+1)%60===0)){
              const g=new T.BufferGeometry();
              g.setAttribute("position",new T.Float32BufferAttribute(vertices,3));
              g.setAttribute("color",new T.Float32BufferAttribute(colors,3));
              if(!pitLane){
                roadPaint.push({attribute:g.attributes.color,strips});
                strips=[];
              }
              g.computeBoundingSphere();
              add(new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))).renderOrder=-1;
              vertices.length=colors.length=0;
            }
          }
        }
        pavement(curve,halfWidth);
        setSurface(mode,trace);
        if(!await checkpoint())return;
        function nearest(x, y) {
          return line.reduce((a, v) =>
            Math.hypot(v.x - x + 500, v.z - y + 310) <
            Math.hypot(a.x - x + 500, a.z - y + 310)
              ? v
              : a,
          );
        }
        const pit = pitRoute?.lane || pitPoints
          .filter((_, j) => j % 10 === 0)
          .map(
            (p) => new T.Vector3(p.x - 500, nearest(p.x, p.y).y + 5, p.y - 310),
          );
        const exitView=pitRoute?.exitView || null;
        if(exitView)exitView.name="Pit tunnel";
        if(!pitRoute && pit.length>1){
          const path=new T.CatmullRomCurve3(pit);
          // The pit polyline and the reference lap are independent traces.
          // Keep the wall and garage doors on the side facing away from the lap.
          const unit=road?scale:1;
          const mid=path.getPoint(.5), forward=path.getTangent(.5);
          const near=nearest(mid.x+500,mid.z+310);
          const outward=new T.Vector3(-forward.z,0,forward.x).normalize();
          const sign=outward.dot(mid.clone().sub(near))>=0?1:-1;
          pavement(path,3.25*unit,true);
          const clearance=v=>!road || !line.some((p,k)=>{
            const d2=(p.x-v.x)**2+(p.z-v.z)**2;
            return d2<(26*unit)**2 && d2<((road.width(road.metres(k/line.length))/2+9)*unit)**2;
          });
          const wall=pit.map((v,j)=>{
            const t=path.getTangent(j/(pit.length-1));
            return v.clone().addScaledVector(new T.Vector3(-t.z,0,t.x).normalize(),3.6*unit*sign)
              .add(new T.Vector3(0,.7+.5*unit,0));
          });
          if(wall.slice(6,-6).every(clearance))tube(new T.CatmullRomCurve3(wall),.45*unit,0xb6b7bc);
          if(!kit)for(let j=1;j<9;j++){
            const u=.15+j*.07,v=path.getPoint(u),t=path.getTangent(u);
            const s=new T.Vector3(-t.z,0,t.x).normalize().multiplyScalar(sign);
            const center=v.clone().addScaledVector(s,10*unit);
            if(!clearance(center))continue;
            const garage=add(new T.Mesh(new T.BoxGeometry(8*unit,7*unit,10*unit),mat(0x777b84)));
            garage.position.copy(center);garage.position.y+=.7+3.4*unit;garage.rotation.y=Math.atan2(t.x,t.z);
            const door=add(new T.Mesh(new T.BoxGeometry(.2*unit,4*unit,7*unit),mat(0x252932)));
            door.position.copy(garage.position).addScaledVector(s,-4.1*unit);door.position.y-=1.4*unit;door.rotation.y=garage.rotation.y;
          }
        }
        const badges = [];
        function badge(text, v) {
          const img = document.createElement("canvas");
          img.width = 192;
          img.height = 96;
          const ctx = img.getContext("2d");
          ctx.fillStyle = text==="S / F"?"#ce3848":/IN|OUT/.test(text)?"#007772":"#253960";
          ctx.strokeStyle = "#d6e3ee88";
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.roundRect(3, 3, 186, 90, 34);
          ctx.stroke();
          ctx.fill();
          ctx.fillStyle = "#ffffff";
          ctx.font = "600 60px system-ui";
          ctx.textAlign = "center";
          ctx.fillText(text, 96, 71, 180);
          const s = add(
            new T.Sprite(
              new T.SpriteMaterial({ map: new T.CanvasTexture(img) }),
            ),
          );
          const size = overview ? 1 : 0.56;
          s.scale.set((text.length > 2 ? 60 : 35) * size, 20 * size, 1);
          s.position.copy(v);
          s.position.y += 26;
          badges.push({ sprite: s, text });
        }
        if(overview || cameraMode==="above"){
          l.turns.forEach(([n, x, y]) => badge(String(n), nearest(x, y)));
          if(pit.length){badge("IN", pitRoute?.entry ?? pit[0]);badge("OUT", pitRoute?.exit ?? pit.at(-1));}
          badge("S / F", line[0]);
        }
        const start = line[0],
          tan = curve.getTangent(0),
          side = new T.Vector3(-tan.z, 0, tan.x).normalize();
        for (let a = -3; a <= 3; a++)
          for (let b = 0; b < 2; b++) {
            const square = add(
              new T.Mesh(
                new T.BoxGeometry(halfWidth*2/7, .16, halfWidth*2/7),
                mat((a + b) % 2 ? 0xffffff : 0x080808),
              ),
            );
            square.position
              .copy(start)
              .addScaledVector(side, a * halfWidth*2/7)
              .addScaledVector(tan, b * halfWidth*2/7);
            square.position.y += 5.93;
            square.rotation.y = Math.atan2(tan.x, tan.z);
          }
        if(!kit)for (let j = 0; j < 4; j++) {
          const stand = add(
            new T.Mesh(new T.BoxGeometry(80, 5, 5), mat(0x686975)),
          );
          stand.position.copy(start).addScaledVector(side, 24 + j * 5);
          const base=terrain.height(stand.position.x,stand.position.z);
          stand.scale.y=1+j*.8;
          stand.position.y=base+stand.scale.y*2.5-.4;
          stand.rotation.y = Math.atan2(-tan.z, tan.x);
        }
        const sight=terrain.sight;
        if(kit){
          const seating=kit.stands(T,add,curve,line,road,scale,i,terrain,compactTerrain,pit,pitRoute?.bays);
          const clear=terrain.plantable;
          terrain.plantable=(x,z)=>clear(x,z) && !seating.occupied(x,z) && !pitRoute?.near(x,z)
            && (!sight || Math.hypot(x-sight.focus.x,z-sight.focus.z)>31*scale)
            && (!exitView || Math.hypot(x-exitView.focus.x,z-exitView.focus.z)>42*scale);
        }
        if(road){
          kit.landmarks(T,add,curve,line,road,scale,i,terrain,compactTerrain,true,pit);
        }
        terrain.finishPlanting();
        if(!await checkpoint())return;
        const distant = mode => compactTerrain && !["chase","on","trackside","pitwall","grandstand"].includes(mode);
        let carSmall=distant(cameraMode);
        const marker = kit ? kit.raceCar(T,add,carSmall) : racer(T, add, !!road);
        // Follow cameras share the uploaded track. Swap just the geometry
        // when moving between a close camera and the higher flyover rig.
        function fitCar(mode){
          if(!kit || carSmall===distant(mode))return;
          carSmall=distant(mode);
          const car=kit.raceCar(T,m=>m,carSmall);
          marker.geometry.dispose();
          marker.geometry=car.geometry;
          marker.userData.setLivery=car.userData.setLivery;
          car.material.dispose();
        }
        const halo = add(
          new T.Mesh(
            new T.RingGeometry(9, 12, 30),
            new T.MeshBasicMaterial({ color: 0xff3024, side: T.DoubleSide }),
          ),
        );
        halo.rotation.x = -Math.PI / 2;
        const lamps = [];
        const bulb = new T.BoxGeometry(2*scale,.5*scale,.75*scale);
        const panels = new T.InstancedMesh(bulb,mat(0xffdf94),40);
        const lamp = new T.Object3D();
        // A mast runs all the way down to terrain. Check every section in plan,
        // including the road below a bridge and the lane beyond the pit wall.
        function overlapsLane(point,path,closed,clearance) {
          if(!path)return false;
          for(let j=0,n=path.length-(closed?0:1);j<n;j++){
            const a=path[j],b=path[(j+1)%path.length];
            const dx=b.x-a.x,dz=b.z-a.z,x=point.x-a.x,z=point.z-a.z;
            const t=Math.max(0,Math.min(1,(x*dx+z*dz)/(dx*dx+dz*dz||1)));
            const d2=(x-t*dx)**2+(z-t*dz)**2;
            if(d2>(25*scale)**2)continue;
            const margin=closed && road ?
              scale*(.645*road.width(road.metres((j+t)/path.length))+1) : clearance;
            if(d2<margin*margin)return true;
          }
          return false;
        }
        let kept=0;
        for(let j=0;j<40;j++){
          const q=j/40,d=road?.metres(q);
          if(pitRoute?.opening(q,-1))continue;
          if(road?.bridge && (Math.abs(d-2538)<40 || Math.abs(d-4910)<40))continue;
          const dir=curve.getTangent(q);
          const offset=road ? scale*(road.width(d)*.7+2) : halfWidth*1.6;
          curve.getPoint(q,lamp.position);
          lamp.position.addScaledVector(new T.Vector3(dir.z,0,-dir.x).normalize(),offset);
          if(overlapsLane(lamp.position,line,true,halfWidth*1.22) ||
             overlapsLane(lamp.position,pitRoute?.path,false,6*scale))continue;
          const foot=terrain.height(lamp.position.x,lamp.position.z);
          lamp.position.y=Math.max(foot,lamp.position.y+5.8)+8*scale;
          lamp.rotation.y=Math.atan2(-dir.z,dir.x);
          lamp.updateMatrix();
          panels.setMatrixAt(kept++,lamp.matrix);
          const mast=add(new T.Mesh(new T.BoxGeometry(.2*scale,lamp.position.y-foot,.2*scale),mat(0x526477)));
          mast.position.copy(lamp.position);
          mast.position.y=(lamp.position.y+foot)/2;
        }
        panels.count=kept;
        lamps.push(add(panels));
        const target = new T.Box3().setFromPoints(line).getCenter(new T.Vector3());
        // Pit garages, stands and grid markings share a single static draw call.
        const boxes=scene.children.filter(o=>o.geometry?.type==="BoxGeometry" && o!==marker && !o.isInstancedMesh);
        if(boxes.length){
          const position=[],color=[],point=new T.Vector3();
          for(const box of boxes){
            box.updateMatrix();
            const g=box.geometry,c=box.material.color;
            for(const n of g.index.array){
              point.fromBufferAttribute(g.attributes.position,n).applyMatrix4(box.matrix);
              position.push(point.x,point.y,point.z);
              color.push(c.r,c.g,c.b);
            }
            scene.remove(box);
            g.dispose();
            box.material.dispose();
          }
          const batch=new T.BufferGeometry();
          batch.setAttribute("position",new T.Float32BufferAttribute(position,3));
          batch.setAttribute("color",new T.Float32BufferAttribute(color,3));
          add(new T.Mesh(batch,new T.MeshBasicMaterial({vertexColors:true})));
        }
        // Whole-strip spheres include hundreds of metres of invisible road.
        // Reuse up to three draw ranges on large scenery meshes. A hairpin
        // often sees the start and end of a batch but none of its middle.
        const clipped=[];
        const clip=new T.Frustum(), projection=new T.Matrix4();
        function cull(camera){
          camera.updateMatrixWorld();
          clip.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
          for(const {obj,bounds,chunks,ranges} of clipped){
            obj.visible=clip.intersectsBox(bounds);
            if(!obj.visible || !chunks)continue;
            let start=Infinity,end=0,used=0;
            for(const chunk of chunks){
              if(!clip.intersectsBox(chunk.box))continue;
              if(ranges && end && used<2 && chunk.start-end>=3456){
                const range=ranges[used++];
                range.start=start;range.count=end-start;
                start=chunk.start;
              }
              if(start===Infinity)start=chunk.start;
              end=chunk.end;
            }
            obj.visible=end>0;
            if(!end)continue;
            if(!ranges)obj.geometry.setDrawRange(start,end-start);
            else{
              const range=ranges[used++];
              range.start=start;range.count=end-start;
              obj.geometry.groups.length=used;
              for(let j=0;j<used;j++)obj.geometry.groups[j]=ranges[j];
            }
          }
        }
        for(const obj of scene.children){
          if(obj===marker || obj===halo || obj.isSprite)continue;
          obj.updateMatrix();
          obj.matrixAutoUpdate=false;
          // Lights and the distant sky plane have separate visibility rules.
          if(!road || overview || !obj.isMesh || lamps.includes(obj) || obj===terrain.base)continue;
          const g=obj.geometry;
          let chunks;
          if(!g.index && g.attributes.position.count>480){
            chunks=[];
            const pos=g.attributes.position,point=new T.Vector3();
            // Combine the local chunk bounds before applying the object transform.
            const combined=g.boundingBox ? null : new T.Box3();
            const stride=obj.renderOrder===-1 ? 288 : 432;
            for(let start=0;start<pos.count;start+=stride){
              const end=Math.min(start+stride,pos.count),box=new T.Box3();
              for(let j=start;j<end;j++)box.expandByPoint(point.fromBufferAttribute(pos,j));
              combined?.union(box);
              chunks.push({start,end,box:box.applyMatrix4(obj.matrix)});
            }
            if(combined)g.boundingBox=combined;
          }
          if(!g.boundingBox)g.computeBoundingBox();
          const bounds=g.boundingBox.clone().applyMatrix4(obj.matrix);
          let ranges;
          if(chunks?.length>=32 && !g.groups.length && obj.material.isMeshBasicMaterial && !obj.material.map && !obj.material.transparent){
            ranges=Array.from({length:3},()=>({start:0,count:0,materialIndex:0}));
            obj.material=[obj.material];
            g.addGroup(0,g.attributes.position.count,0);
          }
          clipped.push({obj,bounds,chunks,ranges});
        }
        return {surfaceMode:mode,cull,fitCar,pitRoute,setSurface,sight,exitView,road,meta,trace,splits,duration,low,high,scale,publishedRange,relief,line,curve,terrain,badges,start,tan,side,lamps,marker,halo,target};
  }
  async function map(gen, direct = false, departingGlobe = null) {
    // Team colours are optional. Start the lookup with the calendar and let
    // both the numbered guide and WebGL start even on a stalled connection.
    const resuming=initial && query.get("resume")==="1" && !query.has("pit");
    const savedLap=resuming ? window.LapResume?.read() : null;
    const recordedTeams=read("assets/circuit-teams.json").catch(()=>null);
    const cal = (await read("data/calendar_2027.json")).races;
    if (gen !== generation) return;
    out.inert=false;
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
        ["stationary", "Stationary"],
        ["orbit", "Orbit"],
        ["fly", "Flyover"],
        ["on", "Onboard"],
        ["chase", "Chase"],
        ["above", "Overhead"],
        ["trackside", "Trackside"],
        ["grandstand", "Grandstand"],
        ["pitwall", "Pit wall"],
        ["2d", "2D guide"],
      ]) +
      select("quality3", "Graphics", [["auto","Auto"],["low","Low"],["medium","Medium"],["high","High"]]) +
      select("layer", "Surface", [
        ["sector", "Sectors"],
        ["asphalt", "Asphalt"],
        ["mini", "Miniature"],
        ["speed", "Speed"],
        ["brake", "Braking"],
      ]) +
      select(
        "rate",
        "Speed",
        [
          [0.5, "0.5×"],
          [1, "1×"],
          [2, "2×"],
          [4, "4×"],
        ],
        1,
      ) +
      button("rotate", reduced ? "Play" : "Pause") +
      button("light", "Night") +
      "</div><details id=pickLap><summary>Driver and lap</summary><div class=controls>" +
      select("sourceRace", "Recorded race", []) +
      select("pilot3", "Driver", []) +
      select("lap3","Timed lap",[]) +
      button("loadTrace", "Load car telemetry") +
      button("reference", "Restore reference") +
      '</div><small id=readout role=status></small></details><div id=stage class=screen></div><input aria-label="Lap position" type=range id=travel min=0 max=1000 value=0 class=wide><section id=lapDesk aria-label="Lap analysis"><div id=lapGuide></div><div id=caption></div><div id=mapBests></div></section></div>';
    $("layer").value="mini";
    $("camera").value="fly";
    if(initial && query.get("night")==="1")$("light").textContent="Day";
    if(resuming)$("rotate").textContent="Play";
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
    // Keep the same native selects and their keyboard behavior in every layout.
    const dock=out.firstElementChild;
    dock.id="tour";
    const bar=dock.querySelector(".controls");
    bar.className="tour-top";
    const icon=(path)=>'<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>';
    const cameraIcon=icon("M3 7h4l2-3h6l2 3h4v13H3z M16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0");
    const pinIcon=icon("M19 10c0 5-7 12-7 12S5 15 5 10a7 7 0 0 1 14 0 M14 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0");
    const optionsIcon=icon("M3 6h4m4 0h10M3 18h10m4 0h4M7 3v6m10 6v6M3 12h8m4 0h6m-10-3v6");
    const venueLabel=$("venue").parentElement;
    const cameraLabel=$("camera").parentElement;
    const prefs=document.createElement("details");
    prefs.className="tour-settings";
    prefs.innerHTML='<summary aria-label="Map settings">'+optionsIcon+'<span>Map</span></summary><div></div>';
    prefs.lastChild.append($("layer").parentElement,$("quality3").parentElement);
    const unitPicker=$("units").parentElement;
    const originalParent=unitPicker.parentElement, afterUnits=unitPicker.nextSibling;
    const state={mode:initial?query.get("tool"):"",turn:initial?query.get("turn"):"",rival:initial?query.get("rival"):""};
    const season=CircuitList.filter(),seasonLabel=document.createElement("label");
    season.id="circuitSeason";
    if(initial && CircuitList.seasons[query.get("season")]?.includes(+$("venue").value))season.value=query.get("season");
    seasonLabel.append("Season",season);
    prefs.lastChild.prepend(seasonLabel);
    prefs.lastChild.append(unitPicker);
    CircuitList.fill($("venue"),+$("venue").value,season.value);
    season.onchange=()=>{
      const old=+$("venue").value;
      CircuitList.fill($("venue"),old,season.value);
      if(old!==+$("venue").value)$("venue").dispatchEvent(new Event("change",{bubbles:true}));
      else {updateTour();syncLink()}
    };
    const performanceLabel=document.createElement("small");
    performanceLabel.id="tourQualityStatus";
    prefs.lastChild.append(performanceLabel);
    const copyPoint=document.createElement("button");
    copyPoint.type="button";
    copyPoint.className="copy-moment";
    copyPoint.textContent="Copy this moment";
    copyPoint.setAttribute("aria-live","polite");
    const manualLink=document.createElement("input");
    manualLink.readOnly=true;
    manualLink.hidden=true;
    manualLink.setAttribute("aria-label","Copy this replay link");
    const flyovers=document.createElement("div");
    flyovers.className="tour-flights";
    flyovers.append("Fly in from ");
    for (const [label,surface] of [["Map","city"],["Satellite","satellite"]]) {
      const link=document.createElement("a");
      link.textContent=label;
      link.dataset.surface=surface;
      flyovers.append(link);
    }
    const remember=document.createElement("button");
    remember.type="button";
    remember.id="rememberLap";
    remember.title="Remember the last replay on this device. Turn off to delete it.";
    function refreshMemory(){
      const on=window.LapResume?.enabled();
      remember.hidden=!window.LapResume;
      remember.setAttribute("aria-pressed",String(!!on));
      remember.textContent=on?"Forget my lap":"Remember my lap";
    }
    refreshMemory();
    let checkpoint=null;
    remember.onclick=()=>{
      const on=!LapResume.enabled();
      const ok=LapResume.enable(on) && (!on || !checkpoint || checkpoint());
      refreshMemory();
      if(!ok)remember.textContent="Storage unavailable";
    };
    prefs.lastChild.append(remember,copyPoint,manualLink,flyovers);
    prefs.ontoggle=()=>{
      refreshMemory();
      manualLink.hidden=true;
      copyPoint.textContent="Copy this moment";
    };
    const frame=document.createElement("div");
    frame.className="tour-frame";
    const shortcuts=document.createElement("div");
    shortcuts.className="tour-places";
    shortcuts.id="places";
    const timeline=document.createElement("div");
    timeline.className="tour-playback";
    timeline.innerHTML='<span id="elapsed">0:00</span><span id="totalTime"></span>';
    timeline.prepend($("rotate"));
    timeline.lastChild.before($("travel"));
    timeline.append($("rate").parentElement);
    const deck=document.createElement("div");
    deck.className="tour-head";
    deck.innerHTML='<div class="tour-ident"><span id="roundName"></span><h2 id="tourName"></h2></div>';
    venueLabel.firstChild.textContent="Change circuit";
    venueLabel.className="tour-venue";
    deck.firstChild.append(venueLabel);
    deck.querySelector("#tourName").insertAdjacentHTML("afterend",icon("m6 9 6 6 6-6"));
    cameraLabel.className="tour-camera";
    cameraLabel.insertAdjacentHTML("afterbegin",cameraIcon);
    dock.prepend(deck);
    deck.append(bar);
    $("light").title="Switch between day and night on the circuit";
    bar.append(cameraLabel,$("light"),prefs);
    const lapButton=$("pickLap");
    const summary=lapButton.querySelector("summary");
    const driverRow=document.createElement("div");
    driverRow.className="tour-driver";
    driverRow.innerHTML='<strong id="numberBadge"></strong><div><b id="driverName"></b><span id="teamLap"></span></div><span id="changeDriver">Change driver</span>'+icon("m6 9 6 6 6-6");
    summary.replaceChildren(driverRow);
    const raceOptions=lapButton.querySelector(".controls");
    const best=document.createElement("button");
    best.type="button";
    best.textContent="Fastest lap";
    best.title="Fastest available timed lap for this driver";
    best.onclick=()=>{
      if(!archive)return;
      const fastest=timed.filter(r=>+r.driver_number===+$("pilot3").value)
        .sort((a,b)=>a.lap_duration-b.lap_duration)[0];
      if(fastest){$("lap3").value=fastest.lap_number;selectLap();}
    };
    $("loadTrace").before(best);
    $("reference").textContent="Reset lap";
    $("loadTrace").textContent="Get full telemetry";
    frame.append($("stage"),timeline);
    dock.prepend(deck,lapButton,frame,shortcuts);
    const display=TourDisplay.mount(dock,bar,frame,icon,initial && query.get("watch")==="1" && $("camera").value!=="2d");
    const syncLink=()=>{if(gen===generation)history.replaceState(null,"",url())};
    dock.addEventListener("watchchange",syncLink);
    let pitSession=null;
    function resetPit(){
      if(pitSession){
        $("rotate").textContent=pitSession.playing?"Pause":"Play";
        if($("camera").value!=="2d")$("camera").value=pitSession.camera;
      }
      pitSession=null;
      display.setPit(false);
      for(const opt of $("camera").options)opt.disabled=false;
    }
    $("rate").setAttribute("aria-label","Playback speed");
    $("rate").parentElement.firstChild.textContent="";
    const closeSettings=e=>{if(!prefs.contains(e.target))prefs.open=false;};
    document.addEventListener("pointerdown",closeSettings);
    prefs.onkeydown=e=>{if(e.key==="Escape" && prefs.open){e.preventDefault();e.stopPropagation();prefs.open=false;prefs.firstChild.focus();}};
    const colors={"Red Bull":"#203778","Aston Martin":"#00816c",Ferrari:"#eb272c",Mercedes:"#00bfb5",
      "Alfa Romeo":"#a8213b",Alpine:"#2899de",Williams:"#1771ea",AlphaTauri:"#46506c",
      Haas:"#b2bccc",McLaren:"#ff850d","Kick Sauber":"#4bb943",RB:"#365ce8","Racing Bulls":"#417de9",
      Audi:"#d52f1d",Cadillac:"#656575"};
    let teamTable;
    function profileFor(m) {
      const event=Archive.races.find(r=>pos(r)===+$("venue").value && r.year===m.year);
      const number=event?.drivers.find(([code])=>code===m.driver)?.[1];
      // A substitute or a mid-season transfer only changes the affected races.
      const team=event ? teamTable?.lineups?.[teamTable.sessions[event.id]]?.[m.driver]
        : m.driver==="VER" && m.year===2021?"Red Bull":null;
      return {number,team,event};
    }
    const locations=["Bahrain","Saudi Arabia","Australia","Japan","China","United States","Canada","Monaco","Portugal","Great Britain","Austria","Belgium","Hungary","Italy","Spain","Azerbaijan","Türkiye","Singapore","United States","Mexico","Brazil","United States","Qatar","United Arab Emirates"];
    function updateTour(){
      const id=+$("venue").value,venue=cal[id];
      $("tourName").textContent=venue?.venue || $("venue").selectedOptions[0].text.split(" · ")[0];
      flyovers.hidden=id>=24 || reduced || navigator.connection?.saveData || /2g/.test(navigator.connection?.effectiveType);
      for(const link of flyovers.querySelectorAll("a")) {
        const params=new URLSearchParams({view:"map",venue:id,camera:"fly",approach:1,surface:link.dataset.surface});
        link.href="studio.html?"+params;
      }
      const year=season.value || CircuitList.latest[id];
      const place=locations[id] || ["Italy","Spain","Netherlands","Malaysia"][id-24];
      const round=CircuitList.seasons[year].indexOf(id)+1;
      $("roundName").textContent=year+"   /   R"+String(round).padStart(2,"0")+"   /   "+place;
    }
    // Sector links address the reference lap. Race bests may belong to three different drivers.
    let entrySector = initial && /^[123]$/.test(query.get("sector")) ? +query.get("sector") : 0;
    let cleanup = () => {},
      serial = 0;
    let custom,
      worker,
      request = 0;
    function cancel() {
      request++;
      worker?.terminate();
      worker = null;
      $("loadTrace").disabled = false;
      $("readout").textContent = "";
    }
    let archive, session, timed=[];
    const selector=$("pickLap");
    const title=selector.querySelector("summary");
    const ref=()=>layouts[+$("venue").value];
    function describe(m) {
      resetPit();
      labelDriver(m);
    }
    function labelDriver(m) {
      const {number,team}=profileFor(m);
      $("driverName").textContent=driver(m.driver);
      $("numberBadge").textContent=number ?? m.driver;
      $("teamLap").textContent=[team,m.year,"Lap "+m.lap,custom?.timingOnly?"Splits only":null].filter(Boolean).join(" · ");
      dock.style.setProperty("--team",colors[team] || "#3666cb");
    }
    recordedTeams.then(data=>{
      if(gen!==generation || !data?.sessions || !data.lineups)return;
      teamTable=data;
      // A late response must leave the current pit replay and selected lap intact.
      labelDriver(custom || ref());
    });
    function enableLayers(timingOnly) {
      for(const o of $("layer").options)
        if(["speed","brake"].includes(o.value))o.disabled=timingOnly;
      if($("layer").selectedOptions[0]?.disabled)$("layer").value="sector";
    }
    function sessions() {
      const races=Archive.races.filter(r=>pos(r)===+$("venue").value).reverse();
      const l=ref();
      updateTour();
      describe(l);
      enableLayers(false);
      selector.open=false;
      selector.querySelector(".controls").hidden=!races.length;
      $("sourceRace").innerHTML=options(races.map(r=>[r.id,shown(r)]),races.find(r=>r.year===l.year)?.id);
      archive=session=null;
      $("changeDriver").textContent=races.length?"Change driver":"Saved lap";
      if(!races.length){
        $("readout").textContent="Only the reference lap is available for this circuit.";
      }
    }
    // Only offer laps with all three sectors and a matching race lap time.
    async function driversFor(apply) {
      cancel();
      const id=request;
      session=Archive.races.find(r=>r.id===+$("sourceRace").value);
      archive=null;
      $("pilot3").replaceChildren();
      $("lap3").replaceChildren();
      $("loadTrace").disabled=true;
      if(!session)return;
      $("readout").textContent="Reading saved laps…";
      best.disabled=true;
      const saved=await Archive.snapshot(session);
      if(id!==request)return;
      timed=(saved?.laps || []).filter(row=>{
        const split=[row.duration_sector_1,row.duration_sector_2,row.duration_sector_3];
        return !row.is_pit_out_lap && split.every(x=>x>0) &&
          Math.abs(split[0]+split[1]+split[2]-row.lap_duration)<=.12;
      });
      const available=session.drivers.filter(([,n])=>timed.some(row=>+row.driver_number===+n));
      if(!available.length){
        $("readout").textContent="Race timing unavailable. The current replay is unchanged.";
        return;
      }
      best.disabled=false;
      archive=saved;
      const m=custom||ref();
      $("pilot3").innerHTML=options(available.map(([c,n])=>[n,driver(c)]),available.find(([c])=>c===m.driver)?.[1]);
      chooseLap(m.lap);
      if(apply)selectLap();
      else if(+$("lap3").value!==+m.lap)
        $("readout").textContent="Lap "+m.lap+" is playing. The closest complete lap in this archive is lap "+$("lap3").value+".";
      else $("readout").textContent="Choose a driver or lap to replay it. Only complete timed laps are listed.";
    }
    function chooseLap(preferred) {
      const rows=timed.filter(row=>+row.driver_number===+$("pilot3").value).sort((a,b)=>a.lap_number-b.lap_number);
      const nearest=rows.reduce((best,r)=>Math.abs(r.lap_number-preferred)<Math.abs(best.lap_number-preferred)?r:best);
      $("lap3").innerHTML=options(rows.map(r=>[r.lap_number,"Lap "+r.lap_number+" · "+fmt(r.lap_duration)]),nearest.lap_number);
      $("loadTrace").disabled=false;
    }
    function selectLap(full=false, restore=false) {
      if(!archive)return;
      cancel();
      const id=request, r=session, num=+$("pilot3").value, lap=+$("lap3").value;
      const code=r.drivers.find(d=>+d[1]===num)[0];
      const rec=timed.find(row=>+row.driver_number===num && +row.lap_number===lap);
      if(!rec)return;
      const splits=[1,2,3].map(k=>rec["duration_sector_"+k]);
      const tire=RaceInstruments.tireAt(archive.stints,num,lap);
      const l=ref();
      if(!full && !restore && l.year===r.year && l.driver===code && l.lap===lap){
        custom=null;
        describe(l);
        enableLayers(false);
        $("travel").value=0;
        $("readout").textContent="Saved reference telemetry.";
        build();
        return;
      }
      function show(trace,timingOnly){
        if(id!==request || (restore && $("camera").value==="2d"))return;
        custom={trace,driver:code,year:r.year,lap,splits,tire,timingOnly,session:r.id};
        describe(custom);
        enableLayers(timingOnly);
        if(!restore)$("travel").value=0;
        if(restore && full && ["speed","brake"].includes(savedLap.layer))$("layer").value=savedLap.layer;
        if($("camera").value==="2d")$("camera").value="fly";
        setReplayTargets("session="+r.id+"&lap="+lap);
        $("readout").textContent=timingOnly?"Recorded sector times · Position between splits is estimated.":"Recorded car telemetry · OpenF1";
        return build();
      }
      // Sector boundaries are recorded. Never borrow the reference driver's
      // throttle, speed, braking or gear data for another driver.
      if(!full){
        let time=0;
        const trace=[[0,null,null,null,null,0,null]];
        splits.forEach((seconds,j)=>{
          time+=seconds;
          trace.push([time*1000,null,null,null,null,(j+1)*10000,null]);
        });
        return show(trace,true);
      }
      $("loadTrace").disabled=true;
      $("readout").textContent="Loading car telemetry from OpenF1…";
      function failed(){
        if(id!==request)return;
        cancel();
        $("readout").textContent="Car telemetry unavailable. "+(custom?.timingOnly?"Replaying recorded sector times.":"Keeping the current replay.");
      }
      try{
        worker=new Worker("telemetry.js");
        worker.onerror=failed;
        worker.onmessage=({data})=>{
          if(id!==request || data.progress)return;
          try{
            const trace=fromCar(data.result[0].samples,splits,r.year);
            worker.terminate();
            worker=null;
            $("loadTrace").disabled=false;
            show(trace,false);
          }catch{failed()}
        };
        worker.postMessage({session_key:r.id,lap,cars:[[code,num]],laps:[rec],stints:archive.stints,skipLocations:true});
      }catch{failed()}
    }
    function restore(){
      cancel();
      custom=null;
      $("travel").value=0;
      sessions();
      syncContext();
      build();
    }
    sessions();
    selector.ontoggle=()=>{if(selector.open && !archive && $("sourceRace").value)driversFor(false)};
    $("sourceRace").onchange=()=>driversFor(true);
    $("pilot3").onchange=()=>{chooseLap(+$("lap3").value);selectLap()};
    $("lap3").onchange=()=>selectLap();
    action("reference",restore);
    action("loadTrace",()=>selectLap(true));
    // Camera rigs share a scene. A data layer only recolors the road mesh.
    let activeScene;
    let resumeAt=null;
    async function build() {
      if($("camera").value==="2d")checkpoint?.();
      checkpoint=null;
      const token = ++serial;
      copyPoint.hidden=true;
      copyPoint.onclick=null;
      if(landingTime)landingTime=0;
      const timingOnly=!!custom?.timingOnly;
      changeLapUnits=null;
      history.replaceState(null, "", url());
      const viewMode=$("camera").value;
      const follow=["fly","chase","on"].includes(viewMode);
      const sceneKey=[ $("venue").value, follow?"follow":viewMode, $("quality3").value ].join("/");
      if(viewMode==="2d"){
        releaseEntry();
        discardFlight();
        if(pitSession)$("travel").value=Math.round(pitSession.progress*1000);
        resetPit();
        display.leave();
      }
      display.pit.disabled=true;
      $("watch").disabled=viewMode==="2d";
      $("layer").onchange=null;
      shortcuts.replaceChildren();
      dock.classList.toggle("guide-mode",viewMode==="2d");
      prefs.open=false;
      dock.dataset.night=String($("light").textContent==="Day");
      const reuse=activeScene?.key===sceneKey
        && !activeScene.context.isContextLost() ? activeScene : null;
      activeScene=null;
      cleanup(!!reuse);
      cleanup=()=>{};
      const i = +$("venue").value,
        l = layouts[i],
        stage = $("stage"),
        caption = $("caption");
      let loading;
      if(!reuse && viewMode!=="2d"){
        loading=document.createElement("span");
        loading.className="scene-loading";
        loading.setAttribute("role","status");
        const outline=document.createElementNS("http://www.w3.org/2000/svg","svg");
        outline.setAttribute("viewBox","0 0 1000 620");
        outline.setAttribute("aria-hidden","true");
        for(const sector of l.s){
          const path=document.createElementNS(outline.namespaceURI,"path");
          path.setAttribute("d",sector);
          outline.append(path);
        }
        loading.append(outline,"Preparing "+$("tourName").textContent+" in 3D…");
        if (direct) {
          loading.classList.add("direct-entry");
          if(departingGlobe){
            departingGlobe.removeAttribute("style");
            departingGlobe.removeAttribute("id");
            departingGlobe.removeAttribute("tabindex");
            departingGlobe.setAttribute("aria-hidden","true");
            outline.replaceWith(departingGlobe);
            departingGlobe=null;
          } else outline.remove();
        }
        stage.replaceChildren(loading);
        if (direct) {
          stage.scrollIntoView({block:"center",behavior:"instant"});
          direct = false;
        }
      }
      $("lapGuide").replaceChildren();
      function showGuide() {
        drawRacingLine(stage, l);
        if(!entrySector) return;
        for(const path of stage.querySelectorAll("[data-sector]")) {
          if (+path.dataset.sector!==entrySector) path.setAttribute("opacity",".32");
          else path.setAttribute("stroke-width","18");
        }
      }
      if($("camera").value==="2d"){stage.replaceChildren();showGuide();}
      if (entrySector) {
        const startTime = l.splits.slice(0,entrySector-1).reduce((sum,v)=>sum+v,0);
        $("travel").value = Math.ceil(1000*startTime/l.splits.reduce((sum,v)=>sum+v,0));
        $("rotate").textContent="Play";
      }
      if($("camera").value==="2d")window.raceBoard($("mapBests"),i);
      caption.textContent =
        "Numbered guide · " +
        l.year +
        " layout · Red, white and gold sectors · Dashed pit trace." +
        (entrySector ? " Sector "+entrySector+" highlighted." : "");
      $("status").textContent =
        "Circuit reference · " +
        $("venue").selectedOptions[0].text +
        " · Independent of the archive race" + (custom?" · Selected "+custom.year+" "+custom.driver+" lap "+custom.lap:" · Reference trace");
      for (const id of ["layer", "light", "rotate", "travel"])
        $(id).disabled = $("camera").value === "2d";
      $("rate").disabled = $("camera").value === "2d";
      if ($("camera").value === "2d") {syncLink();return;}
      try {
        // Use the renderer's own canvas for detection. A failed context should
        // cost no Three.js, archived lap or scenery requests.
        const autoFlight = !reuse && !custom && $("camera").value==="fly" && $("layer").value==="mini" &&
          pendingFlight?.i===i && $("quality3").value==="auto";
        // A tap during preparation should adopt the same scene, not build a second one.
        if(autoFlight && !pendingFlight.ready){
          await pendingFlight.finished;
          if(gen!==generation || token!==serial)return;
        }
        const warm=reuse || (autoFlight && pendingFlight?.ready && !pendingFlight.ready.context.isContextLost()
          ? pendingFlight.ready : null);
        if(warm)pendingFlight=null;
        else discardFlight();
        const entry=window.circuitEntry;
        const earlyContext=entry?.i===i && !warm && !entry.context.isContextLost()?entry:null;
        if(earlyContext)delete window.circuitEntry;
        else releaseEntry();
        const canvas=warm?.canvas || earlyContext?.canvas || document.createElement("canvas");
        const context = warm?.context || earlyContext?.context || canvas.getContext("webgl2", { antialias:false, alpha:true, powerPreference:"high-performance" });
        if (!context) throw new Error("WebGL 2 unavailable");
        cleanup = () => context.getExtension("WEBGL_lose_context")?.loseContext();
        // The venue reference can be from a different year than the archive selector.
        const source = !custom && Archive.races.find(r => pos(r) === i && r.year === l.year);
        const [T, ride, area, kit] = await Promise.all([
          import("./three.module.min.js"),
          read(rideURL(i)),
          unpack("scenery-" + Math.floor(i / 4)).catch(() => null),
          venueKit(i),import("./three.core.min.js"),
        ]);
        if (gen !== generation || token !== serial) return;
        const renderer = warm?.renderer || new T.WebGLRenderer({ canvas, context, antialias: true }),
          scene = warm?.scene || new T.Scene(),
          camera = new T.PerspectiveCamera(48, 1, 0.15, 4500);
        cleanup = () => {
          renderer.dispose();
          renderer.forceContextLoss?.();
        };
        canvas.id = "three";
        const quality=$("quality3").value;
        // Render high detail at a bounded moving resolution. Paused frames
        // can use more pixels without allocating a new buffer on every frame.
        const software = context.getExtension("WEBGL_debug_renderer_info");
        const fallbackGPU = software && /swiftshader|llvmpipe|software rasterizer/i.test(context.getParameter(software.UNMASKED_RENDERER_WEBGL));
        const mobile=matchMedia("(pointer: coarse)").matches || innerWidth<750;
        const budget=fallbackGPU ? {low:94000,auto:121000,medium:135000,high:159000} :
          mobile ? {low:235000,auto:425000,medium:560000,high:780000} :
                   {low:400000,auto:760000,medium:1050000,high:1700000};
        const cap={low:.8,auto:1.35,medium:1.6,high:2};
        let ratio=reuse?.ratio || 1;
        let resolutionScale=1;
        function motionRatio(w,h){
          const pixels=budget[quality] || budget.auto;
          return resolutionScale*Math.min(devicePixelRatio, cap[quality], Math.sqrt(pixels/Math.max(1,w*h)));
        }
        if(!reuse)stage.prepend(canvas);
        canvas.setAttribute("aria-label","Circuit reference in 3D");
        const lost=event=>{
          event.preventDefault();
          if(gen!==generation||token!==serial)return;
          $("camera").value="2d";
          build().then(()=>{if(gen===generation&&$("camera").value==="2d")caption.textContent="Graphics context lost. Numbered 2D guide active. Choose Orbit to retry."});
        };
        canvas.addEventListener("webglcontextlost",lost,{once:true});
        const overview=["stationary","orbit"].includes($("camera").value);
        const closeView=["fly","chase","on"].includes($("camera").value);
        const compactTerrain=quality==="low" || fallbackGPU || (quality==="auto" &&
          (autoFlight || fallbackGPU || stage.clientWidth<600 || closeView));
        const built=warm?.built || await circuitBase(T,scene,i,l,ride,area,custom,$("layer").value,$("camera").value,compactTerrain,
          ()=>gen===generation && token===serial,kit);
        if(!built || gen!==generation || token!==serial)return;
        const {road,low,high,scale,publishedRange,relief,line,curve,terrain,badges,start,tan,side,lamps,marker,halo,target}=built;
        const meta=custom || l, trace=custom?.trace || ride.trace, splits=meta.splits;
        const pitRoute=built.pitRoute;
        if(warm || built.surfaceMode!==$("layer").value)built.setSurface($("layer").value,trace);
        const {positionAt,timeAt:secondsAt}=LapChannels.timeline(trace,splits);
        const loads=LapLoads.build(trace,meta.timingOnly);
        let room;
        const duration=splits.reduce((a,b)=>a+b,0);

        built.fitCar(viewMode);
        const paintCar=()=>{
          const {team}=profileFor(meta);
          const color=colors[team] || "#8c9ca9";
          marker.userData.setLivery?.(meta.driver,color);
          pitRoute?.setTeam(meta.driver,color);
          const label=display.pitNotes.querySelector(".pit-driver");
          if(label)label.textContent=[team,meta.driver].filter(Boolean).join(" · ");
        };
        paintCar();
        if(!teamTable)recordedTeams.then(()=>{
          if(!teamTable || gen!==generation || token!==serial || !canvas.isConnected)return;
          paintCar();
          previousFrame=null;
          requestDraw();
        });
        const circuit=document.createElement("button");
        circuit.className="tour-outline";
        circuit.type="button";
        circuit.title=overview?"Follow the car":"Show the whole circuit";
        circuit.setAttribute("aria-label",circuit.title);
        const mapX=line.map(v=>v.x),mapZ=line.map(v=>v.z);
        const minX=Math.min(...mapX),minZ=Math.min(...mapZ);
        const spanX=Math.max(...mapX)-minX,spanZ=Math.max(...mapZ)-minZ;
        const mapScale=Math.min(106/spanX,60/spanZ);
        const ux=x=>60+(x-minX-spanX/2)*mapScale,uz=z=>36+(z-minZ-spanZ/2)*mapScale;
        const path=line.filter((v,k)=>!(k%2)).map(v=>ux(v.x).toFixed(1)+","+uz(v.z).toFixed(1)).join(" ");
        circuit.innerHTML='<svg viewBox="0 0 120 72" aria-hidden="true"><polygon fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="3" points="'+path+'"/><circle r="5" fill="#ff433e" stroke="white" stroke-width="2"/></svg>';
        const locator=circuit.querySelector("circle");
        if(pitRoute){
          const route=document.createElementNS("http://www.w3.org/2000/svg","polyline");
          route.setAttribute("points",pitRoute.path.map(v=>ux(v.x).toFixed(2)+","+uz(v.z).toFixed(2)).join(" "));
          route.setAttribute("fill","none");
          route.setAttribute("stroke","#079b93");
          route.setAttribute("stroke-width","2.5");
          locator.before(route);
        }
        circuit.onclick=()=>{leaveStop();$("camera").value=overview?"fly":"stationary";build();};
        let feature=null;
        const stopInfo=document.createElement("button");
        stopInfo.className="tour-stop";
        stopInfo.type="button";
        stopInfo.hidden=true;
        stopInfo.innerHTML=pinIcon+"<span><b></b><small>Return to the lap</small></span><span aria-hidden='true'>×</span>";
        stopInfo.onclick=()=>{
          leaveStop();
          requestDraw();
          $("rotate").focus({preventScroll:true});
        };
        function visit(stop) {
          if(feature===stop){leaveStop();requestDraw();return;}
          seek(secondsAt(road.at(stop.metres)*30000));
          feature=stop;
          copyPoint.hidden=true;
          stopInfo.querySelector("b").textContent=stop.name;
          stopInfo.hidden=false;

          for(const {sprite} of badges)sprite.visible=false;
          shortcuts.querySelectorAll("button").forEach(btn=>btn.setAttribute("aria-pressed",String(btn.textContent===stop.name)));
          stage.scrollIntoView({block:"center",behavior:"instant"});
        }
        function leaveStop(){
          if(!feature)return;
          feature=null;
          copyPoint.hidden=!!custom;
          stopInfo.hidden=true;

          lastPose=null;
          shortcuts.querySelectorAll("button").forEach(btn=>btn.setAttribute("aria-pressed","false"));
        }
        for(const sight of [built.sight,built.exitView]){
          if(!sight)continue;
          const stop=document.createElement("button");
          stop.type="button";
          stop.innerHTML=pinIcon;
          stop.append(sight.name);
          stop.setAttribute("aria-pressed","false");
          stop.onclick=()=>visit(sight);
          shortcuts.append(stop);
        }
        if(built.sight){
          const hint=document.createElement("span");
          hint.textContent="Illustrative scale and location";
          shortcuts.append(hint);
        }
        $("totalTime").textContent=fmt(duration).split(".")[0];
        $("driverName").title=driver(meta.driver);
        $("teamLap").title="Car colors are illustrative";
        const slope = Math.tan(T.MathUtils.degToRad(camera.fov / 2));
        let lastPose;
        function setOverview() {
          const pose = [angle, tilt, radius, camera.aspect, canvas.clientHeight].join(",");
          if (pose === lastPose) return;
          lastPose = pose;
          // Fit the circuit to both perspective frustum axes, including near corners.
          const back = new T.Vector3(Math.cos(tilt)*Math.sin(angle), Math.sin(tilt), Math.cos(tilt)*Math.cos(angle));
          const right = new T.Vector3(Math.cos(angle), 0, -Math.sin(angle));
          const up = back.clone().cross(right);
          let distance = 0;
          for (const point of line) {
            const delta = point.clone().sub(target);
            const edge = Math.max(Math.abs(delta.dot(right)) / camera.aspect, Math.abs(delta.dot(up)));
            distance = Math.max(distance, delta.dot(back) + edge * 1.18 / slope);
          }
          camera.position.copy(target).addScaledVector(back, Math.min(3700, distance * radius / 830));
          camera.lookAt(target);
          camera.updateMatrixWorld();
          // Keep the start line legible. Hide lower priority tags that would overlap
          // at this zoom. The 2D guide retains all turn numbers.
          const areas = [];
          const h = canvas.clientHeight, w = canvas.clientWidth;
          for (let i = badges.length - 1; i >= 0; i--) {
            const {sprite,text} = badges[i];
            const point = sprite.position.clone().project(camera);
            const x = (point.x + 1) * w / 2, y = (1 - point.y) * h / 2;
            const height = w < 550 ? 16 : 21, width = text.length > 2 ? height*2.5 : height*1.6;
            const depth = camera.position.clone().sub(sprite.position).dot(back);
            const perPixel = 2 * slope * depth / h;
            sprite.scale.set(perPixel * width, perPixel * height, 1);
            sprite.visible = depth > 0 && x >= width/2 && x < w-width/2 && y >= height/2 && y < h-height/2 &&
              !areas.some(a => Math.abs(x-a.x) < (width + a.width)/2 + 3 && Math.abs(y-a.y) < height + 3);
            if (sprite.visible) areas.push({x,y,width});
          }
        }
        let raf, carry=0,
          angle = $("camera").value === "stationary" ? 0.12 : 0.6,
          tilt = 0.87,
          radius = 830,
          drag,
          prev = null,
          p = +$("travel").value / 1000,
          night = $("light").textContent === "Day",
          playing = $("rotate").textContent === "Pause";
        const controls = () => {
          scene.background = new T.Color(night ? 0x263d63 : 0xc8e6fb);
          lamps.forEach((x) => (x.visible = night));
          terrain.light(night);
          for(const obj of scene.children){
            if(obj.userData.miniature)obj.material.color.set(night?0x618cb2:0xffffff);
            obj.userData.setTime?.(night);
          }
          scene.fog = new T.Fog(
            scene.background,
            overview ? 2600 : 630,
            4100,
          );
        };
        controls();
        if(!overview)canvas.style.touchAction="pan-y";
        const carWidth=meta.year>=2026?1.90:2;
        const wheelbase=meta.year>=2026?3.40:3.60;
        if(road)marker.scale.set(carWidth*scale,scale,wheelbase*scale);
        const savedRevs=!custom && ride.rpm?.length===trace.length ? ride.rpm : null;
        const hasRPM=!!savedRevs || (!!custom && !timingOnly);
        const number = source && source.drivers.find(([code]) => code === meta.driver)?.[1];
        const tire=custom ? meta.tire : RaceInstruments.tireAt(ride.stints,number,meta.lap);
        const gauge=document.createElement("div");
        gauge.className="track-scale";
        const measure=document.createElement("span");
        const legend=document.createElement("div");
        legend.className="tv-legend";
        const crossing=road?.bridge ? document.createElement("b") : null;
        if(crossing){crossing.hidden=true;gauge.append(crossing);}
        gauge.append(measure,legend);
        stage.replaceChildren(canvas,gauge,circuit,stopInfo);
        if(loading)stage.append(loading);
        const {hud,drive}=TourDisplay.instruments(stage,meta,splits,hasRPM,tire,seekSector,jumpPit);
        const playLabel=()=>{
          $("rotate").textContent=playing?"Pause":"Play";
          $("rotate").dataset.playing=String(playing);
        };
        playLabel();
        display.pit.hidden=!pitRoute;

        display.pit.disabled=!pitRoute;
        display.pit.removeAttribute("aria-busy");
        // Load the stop index only for people using the pit lane. The selected
        // visit stays fixed across camera and quality changes.
        const pitTimes=()=>read("assets/pit-times.json").catch(()=>null);
        display.pit.onpointerenter=display.pit.onfocus=pitRoute?pitTimes:null;
        display.pit.onclick=()=>togglePit(!pitSession);
        function applyVisit(){
          const {visits,visit}=pitSession;
          pitRoute.setStop(visit?.[1]);
          dock.dataset.pitLap=visit?String(visit[0]):"";
          const {team}=profileFor(meta);
          TourDisplay.showVisit(display.pitNotes,meta,team,visits,visit,pitRoute,record=>{
            if(!pitSession || gen!==generation || token!==serial)return;
            pitSession.visit=record;
            syncTrip();
            syncLink();
            jumpPit("box");
          },()=>{$("camera").value="2d";build();stage.scrollIntoView({block:"center"});});
        }
        function syncTrip(){
          if(pitSession){
            dock.dataset.lapOrigin=String(Math.round(pitSession.progress*1000));
            applyVisit();
          }
          display.setPit(!!pitSession);
          display.pit.title=pitSession?"Return to the saved point on the lap":"Follow the illustrated pit lane";
          for(const opt of $("camera").options)
            opt.disabled=!!pitSession && ["trackside","pitwall","grandstand"].includes(opt.value);
          $("travel").setAttribute("aria-label",pitSession?"Pit lane position":"Lap position");
          $("totalTime").textContent=pitSession?TourDisplay.clock(pitRoute.duration):fmt(duration).split(".")[0];
        }
        syncTrip();
        async function togglePit(enter){
          if(!pitRoute || enter===!!pitSession)return;
          let selection;
          if(enter){
            display.pit.disabled=true;
            display.pit.setAttribute("aria-busy","true");
            const data=await pitTimes();
            if(gen!==generation || token!==serial)return;
            display.pit.disabled=false;
            display.pit.removeAttribute("aria-busy");
            const {event}=profileFor(meta);
            const requested=initial?Number(query.get("pitLap")):0;
            selection=TourDisplay.selectVisit(data,i,event?.id,meta,custom?meta.lap:l.stop,requested);
          }
          room?.reset();
          resumeMotion();
          leaveStop();
          if(landingTime){landingTime=0;envelope?.cancel();}
          if(enter){
            checkpoint?.();
            if(worker)cancel();
            pitSession={...selection,progress:p,playing,camera:$("camera").value};
            p=0;
            playing=!reduced;
            selector.open=false;
          } else {
            p=pitSession.progress;
            playing=pitSession.playing;
          }
          const cameraName=enter?(follow?viewMode:"fly"):pitSession.camera;
          if(!enter)pitSession=null;
          syncTrip();
          playLabel();
          $("travel").value=Math.round(p*1000);
          syncLink();
          if($("camera").value!==cameraName){
            $("camera").value=cameraName;
            build();
            return;
          }
          smoothPosition=smoothTarget=null;
          carry=0;
          lastUpdate=-Infinity;
          prev=null;
          previousFrame=null;
          requestDraw();
        }
        // A reference lap has a stable timeline. A custom driver might
        // require a fresh telemetry request, so never share a different lap.
        copyPoint.hidden=!!custom;
        copyPoint.onclick=async()=>{
          const link=new URL(url(),location.origin);
          const t=p*(pitSession?pitRoute.duration:duration);
          link.searchParams.set(pitSession?"pitTime":"at",t.toFixed(3));
          try{
            await navigator.clipboard.writeText(link.href);
            if(token===serial && prefs.open)copyPoint.textContent="Copied · "+fmt(t);
          }catch{
            if(token!==serial || !prefs.open)return;
            copyPoint.textContent="Select and copy below";
            manualLink.value=link.href;
            manualLink.hidden=false;
            manualLink.focus();
            manualLink.select();
          }
        };
        function jumpPit(key){
          if(!pitSession)return;
          pause();
          p=pitRoute.stops[key];
          previousFrame=null;
          lastUpdate=-Infinity;
          requestDraw();
        }
        TourDisplay.legend(legend,$("layer").value);
        $("layer").onchange=()=>{
          built.setSurface($("layer").value,trace);
          TourDisplay.legend(legend,$("layer").value);
          history.replaceState(null,"",url());
          previousFrame=null;
          requestDraw();
        };
        // The direct fly camera culls the scene before render. Let that draw
        // compile just its visible materials instead of walking the full track.
        // Other cameras and the in-page globe keep their precompiled scenes.
        const directFly = earlyContext && viewMode === "fly" && !custom;
        let warming = Boolean(!directFly && (!warm || warm.compiled===false) && renderer.compileAsync);
        // While paused, schedule one frame only when a control or size changes.
        function requestDraw() {
          if (!warming && raf == null && gen === generation && token === serial)
            raf = requestAnimationFrame(animate);
        }
        let previousFrame,stillTimer,sharp=false;
        // Spend extra pixels only on a settled still. Scrubbing, camera drags,
        // the approach and playback use the bounded motion buffer.
        function settle(){
          if(quality==="low" || sharp || playing || drag || flight?.waiting || landingTime)return;
          clearTimeout(stillTimer);
          stillTimer=setTimeout(()=>{
            if(playing || drag || document.hidden || flight?.waiting || landingTime)return;
            sharp=true;
            sizeScene();
          },fallbackGPU?1000:550);
        }
        function resumeMotion(){
          clearTimeout(stillTimer);
          if(!sharp)return;
          sharp=false;
          sizeScene();
        }
        let measuredWidth, measuredHeight;
        const sizeScene = (resizeBuffer=true) => {
          if(gen!==generation || token!==serial)return;
          const width = canvas.clientWidth,
            h = canvas.clientHeight;
          if (!width || !h) return;
          measuredWidth = width;
          measuredHeight = h;
          camera.aspect = width / h;
          // Keep the car and apex above the timing stack on narrow screens.
          // Offset the frustum instead of pitching the camera through the road.
          const phoneWatch=dock.classList.contains("is-watch") && width<=750 && innerHeight>innerWidth;
          const pad=phoneWatch ? Math.min(154,h*.16+60) : width<=750 && h>width ?
            (dock.classList.contains("is-watch")?Math.min(133,h*.22):Math.min(50,h*.14)) :
            width<800 && h>260 ? Math.min(58,h*.16) : 0;
          // The chase rig looks directly at the car. Leave more space above it
          // than flyover, which already aims several metres up the road.
          const shift = ["chase","on"].includes(viewMode) && (phoneWatch||h>width) ? pad*(phoneWatch?.76:.54) : pad;
          if(shift && closeView)camera.setViewOffset(width,h,0,shift,width,h);
          else camera.clearViewOffset();
          if(resizeBuffer){
            ratio=motionRatio(width,h);
            if(sharp){
              const pixels=fallbackGPU?680000:mobile?1100000:2250000;
              ratio=Math.max(ratio,Math.min(devicePixelRatio,2,Math.sqrt(pixels/(width*h))));
            }
            if(canvas.width!==Math.floor(width*ratio) || canvas.height!==Math.floor(h*ratio))
              renderer.setDrawingBufferSize(width,h,ratio);
          }
          lastPose=previousFrame=null;
          requestDraw();
        };
        sizeScene();
        let resizeTimer,resizeFrame;
        // Keep the camera in proportion during a drag. Reallocate the GPU
        // buffer once the viewport has stopped changing, even while paused.
        const resize = new ResizeObserver(()=>{
          // The observer reports its initial size even though sizeScene just
          // measured it. Avoid drawing the same paused frame twice on entry.
          if (canvas.clientWidth === measuredWidth && canvas.clientHeight === measuredHeight) return;
          if(resizeFrame==null)resizeFrame=requestAnimationFrame(()=>{
            resizeFrame=null;
            sizeScene(false);
          });
          clearTimeout(resizeTimer);
          resizeTimer=setTimeout(()=>sizeScene(),85);
        });
        resize.observe(canvas);
        const pause = () => {
          playing = false;
          carry = 0;
          $("rotate").textContent = "Play";
          playLabel();
        };
        canvas.onpointerdown = (e) => {
          if(!overview || feature)return;
          resumeMotion();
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
            requestDraw();
          }
        };
        canvas.onlostpointercapture = () => {drag=null;settle()};
        canvas.onwheel = (e) => {
          if(!overview || feature)return;
          e.preventDefault();
          radius = Math.max(35, Math.min(1800, radius + e.deltaY));
          requestDraw();
        };
        function seek(seconds) {
          room?.reset();
          resumeMotion();
          leaveStop();
          pause();
          p = Math.min(1,Math.max(0, seconds/duration));
          $("travel").value = Math.round(p*1000);
          smoothPosition=smoothTarget=null;
          requestDraw();
        }
        $("travel").oninput = e => {
          if(!pitSession)return seek(+e.target.value*duration/1000);
          resumeMotion();
          pause();
          p=+e.target.value/1000;
          requestDraw();
        };
        action("rotate", () => {
          leaveStop();
          playing = !playing;
          if(playing && pitSession && p>=1)p=0;
          $("rotate").textContent = playing ? "Pause" : "Play";
          playLabel();
          prev = performance.now();
          requestDraw();
        });
        action("light", () => {
          night = !night;
          dock.dataset.night=String(night);
          $("light").textContent = night ? "Day" : "Night";
          controls();
          syncLink();
          requestDraw();
        });
        caption.innerHTML =
          "<div id=lapInstruments></div><b id=timer3></b><small><span>Recorded lap · G-force uses recorded speed changes along the car’s path. Open G-force for peaks and method. · Stint lap counts laps on this run. On* flags simultaneous braking and full throttle in the feed. Modeled position on the " +
          l.year +
          (road ? " reference line. See Scale and sources for dimensions. Curbs, barriers and stands are illustrative. " : " reference line. Car size, curbs, road width, barriers and stands are illustrative. ") +
          (area
            ? '</span>Map data · <a href="https://openfreemap.org/">OpenFreeMap</a> · <a href="https://openmaptiles.org/">OpenMapTiles</a> · <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>'
            : "</span>Surroundings unavailable") +
          ' · <a href="assets/scenery-license.txt">Sources</a></small>';
        const readHeight=h=>RaceUnits.speedLabel()==="mph"?(h*3.28084).toFixed(1)+" ft":h.toFixed(1)+" m";
        const profile=document.createElement("div");
        profile.id="heightTrace";
        const ridge=[...line,line[0]].map((p,k)=>k*720/line.length+","+(68-p.y*60/Math.max(.01,scale*relief))).join(" ");
        profile.innerHTML='<div><b>Lap elevation</b> · <span id="heightNow"></span> above minimum · <span id=heightRange>'+readHeight(relief)+'</span> range</div>'+
          '<svg viewBox="0 0 720 74" preserveAspectRatio="none" role="img" aria-label="Elevation profile around the reference lap">'+
          '<polygon points="0,74 '+ridge+' 720,74" fill="#50b9d4" opacity=".19"/>'+
          '<polyline points="'+ridge+'" fill="none" stroke="#50b9d4" stroke-width="2" vector-effect="non-scaling-stroke"/>'+
          '<path id="heightCursor" d="M0 0V74" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>'+
          '<small>'+(road?'Heights are approximate and measured from the low point':'Reference lap height samples'+(publishedRange>0?' scaled to the published circuit range':' · range estimated from the lap itself'))+'. Nearby terrain is interpolated. Buildings and pit lane heights are modeled.</small>';
        const readSpeed=v=>Math.round(RaceUnits.speed(v))+" "+RaceUnits.speedLabel();
        const readings=[];
        const moments=document.createElement("div");
        moments.className="ride-moments";
        function moment(title,value,seconds) {
          const control=document.createElement("button");
          control.type="button";
          const label=document.createElement("span");
          label.textContent=title;
          const reading=document.createElement("b");
          const units=()=>{
            reading.textContent=value();
            control.title="Jump to "+title.toLowerCase()+" on this lap";
          };
          units();
          readings.push(units);
          control.append(label,reading);
          control.onclick=()=>seek(seconds);
          moments.append(control);
        }
        if(timingOnly)splits.forEach((sec,i)=>moment("Sector "+(i+1),()=>sec.toFixed(3)+" s",splits.slice(0,i).reduce((a,b)=>a+b,0)));
        const fastest=trace.reduce((a,b)=>b[1]>a[1]?b:a);
        if(!timingOnly)moment("Peak speed",()=>readSpeed(fastest[1]),fastest[0]/1000);
        // Trace column 5 runs from 0 to 10,000 per sector. Convert a position
        // on the displayed profile to elapsed seconds on this particular lap.
        if (!timingOnly && relief>0 && high>low) {
          const crest=line.reduce((a,b,k)=>b.y>line[a].y?k:a,0);
          moment("High point",()=>readHeight(line[crest].y/scale),secondsAt(crest*30000/line.length));
        }
        const slowest=trace.reduce((a,b)=>b[1]<a[1]?b:a);
        if(!timingOnly)moment("Lowest speed",()=>readSpeed(slowest[1]),slowest[0]/1000);
        const scrub=document.createElement("input");
        scrub.type="range";
        scrub.min=0;
        scrub.max=30000;
        scrub.step=1;
        scrub.className="ridge-pick";
        scrub.setAttribute("aria-label","Position on the elevation profile");
        scrub.onkeydown=e=>{
          const step=({ArrowLeft:-125,ArrowDown:-125,ArrowRight:125,ArrowUp:125,PageDown:-1000,PageUp:1000})[e.key];
          if(step){ e.preventDefault(); seek(secondsAt(scrub.valueAsNumber+step)); }
        };
        scrub.oninput=()=>seek(secondsAt(scrub.valueAsNumber));
        const rail=document.createElement("div");
        rail.className="ridge";
        rail.append(profile.querySelector("svg"),scrub);
        profile.querySelector("small").before(rail);
        const guide=document.createElement("div");
        guide.className="ride-lead";
        const name=document.createElement("strong");
        name.textContent=meta.year+" · "+driver(meta.driver)+" · Lap "+meta.lap;
        guide.append(name,"Tap a highlight or drag the chart to jump to that point.");
        profile.querySelector("small").prepend("Each third of the chart represents one sector. ");
        $("lapGuide").append(guide,moments,profile);
        if(road){
          const tools=document.createElement("div");
          tools.className="road-tools";
          const jump=document.createElement("div");
          jump.className="road-jumps";
          const stops=road.jumps.length ? road.jumps : [0,1,2].map(k=>["Sector "+(k+1),road.metres(k/3)]);
          for(const [title,d] of stops){
            const b=document.createElement("button");
            b.type="button";
            b.textContent=title;
            b.onclick=()=>{seek(secondsAt(road.at(d)*30000));stage.scrollIntoView({block:"center",behavior:"instant"})};
            jump.append(b);
          }
          const details=document.createElement("details");
          details.innerHTML='<summary>Scale and sources · '+carWidth.toFixed(2)+' m wide · '+wheelbase.toFixed(2)+' m wheelbase</summary><p>'+road.description+'</p><p>Illustrative car sized to <a href="https://www.fia.com/news/new-era-competition-fia-showcases-future-focused-formula-1-regulations-2026-and-beyond">FIA width and wheelbase limits</a> for this era. The car follows the reference line. Road positions are approximate. Trackside structures and trees are illustrative.</p>';
          tools.append(jump,details);
          jump.setAttribute("role","group");
          jump.setAttribute("aria-label","Jump to a point on the lap");
          $("lapGuide").prepend(tools);
        }
        function seekSector(k) {
          seek(splits.slice(0,k).reduce((sum,time)=>sum+time,0));
        }
        window.raceBoard($("mapBests"),i,seekSector);
        const notes=document.createElement("details");
        notes.innerHTML="<summary>How to read the lap</summary>";
        const info=caption.querySelector("small");
        notes.append(profile.querySelector("small"),info.querySelector("span"));
        caption.append(notes,info);
        const note=$("mapBests").querySelector(":scope > small");
        if(note)note.firstChild.textContent="Tap a sector to jump there on the replay. Best times can come from different laps. ";
        const pedalsHelp=document.createElement("p");
        pedalsHelp.textContent="Throttle shows how far the driver presses the accelerator. At 0% the car can still be moving. With the brake on, the driver is braking. With both pedals off, the car is coasting. A dash means no reading was available. Brake is an on/off signal, not pedal pressure. The sector clock counts up until the car crosses the line.";

        if(road){
          notes.querySelector("small").textContent="Each third represents a sector. Track height is relative to the lowest point. Surroundings are illustrative.";
          notes.lastChild.textContent=" · The stands, scenery, car colors and landmarks are illustrations. Landmark locations are approximate. The replay follows the racing line. Pit lane switches to a separate simulation. Its route, speed and stop duration are approximate.";
        }
        notes.append(pedalsHelp);
        if(built.exitView){
          const tunnel=document.createElement("p");
          tunnel.innerHTML='The pit lane passes under the circuit. The tunnel is an illustration based on the <a href="https://api.fia.com/system/files/decision-document/2025_abu_dhabi_grand_prix_-_event_notes_-_circuit_map_pit_lane_drawing_emergency_exits_map_quarantine_zone_and_red_zones.pdf#page=2">FIA circuit plan</a> and OpenStreetMap road data. The ramp depth and slope are approximate.';
          notes.append(tunnel);
        }
        if(hasRPM){
          const help=document.createElement("p");
          help.textContent="RPM means engine revolutions per minute. The lights show engine speed on a 0–15,000 scale. They don’t tell the driver when to shift. ";
          if(savedRevs && ride.rpmSource?.startsWith("https://github.com/TracingInsights/")){
            const credit=document.createElement("a");
            credit.href=ride.rpmSource;
            credit.textContent="Lap data from TracingInsights";
            help.append(credit);
          }else help.append("Data from OpenF1.");
          notes.append(help);
        }
        const cursor=profile.querySelector("path"), readingHeight=profile.querySelector("#heightNow");
        const samples = trace.map((row,index) => ({
          t:row[0]/1000,speed:row[1],
          reading:custom ? row[6] : {
            speed:row[1],brake:row[2],throttle:row[3],n_gear:row[4],rpm:savedRevs?.[index]
          }
        }));
        let panelInView=true;
        const panelWatcher=typeof IntersectionObserver==="undefined"?null:new IntersectionObserver(entries=>{
          if(token!==serial || gen!==generation)return;
          if (entries[0].isIntersecting === panelInView) return;
          panelInView=entries[0].isIntersecting;
          if(panelInView){previousFrame=null;lastUpdate=-Infinity;requestDraw();}
        });
        panelWatcher?.observe($("lapDesk"));
        // Replacing text nodes at 10 Hz also invalidates ancestor :has()
        // selectors. Keep plain text nodes alive and skip unchanged values.
        const setText=(el,text)=>{
          if(el.firstChild?.nodeType!==3)el.textContent=text;
          else if(el.firstChild.data!==text)el.firstChild.data=text;
        };
        const elapsed=$("elapsed"),travel=$("travel"),lapClock=$("timer3");
        const totalLabel=" / "+fmt(duration);
        const sectorButtons=$("mapBests").querySelectorAll("button");
        const updateDash = RaceInstruments.create($("lapInstruments"), {
          tire,
          driver: driver(meta.driver) + " · " + meta.year + " L" + meta.lap,
          year: meta.year, splits, rpm: hasRPM, rollSpeed: false,
        });
        $("lapInstruments").append($("timer3"));
        const head=caption.querySelector(".ri-dash-head b");
        if(head)head.textContent=timingOnly?"Recorded sector times":"Lap telemetry";
        if(timingOnly){
          const card=$("lapInstruments");
          card.classList.add("timed-only");
          const note=document.createElement("p");
          note.textContent="Position between timing lines is estimated. Load car telemetry for speed, throttle and braking.";
          head.parentElement.after(note);
        }
        $("status").textContent =
          $("venue").selectedOptions[0].text +
          " reference · " +
          (custom ? "OpenF1 race lap" : "Saved replay") +
          " · " +
          fmt(duration);
        const timingLines=[0,splits[0]*1000,(splits[0]+splits[1])*1000,duration*1000];
        function lapPosition(time,k,moving){
          const center=positionAt(time,k);
          if(!moving || !road || timingOnly)return center;
          let step=55;
          for(const boundary of timingLines)step=Math.min(step,Math.abs(time-boundary)/3);
          // Symmetric filter avoids a time delay at speed.
          return (6*center+4*(positionAt(time-step,k)+positionAt(time+step,k))+
            positionAt(time-2*step,k)+positionAt(time+2*step,k))/16;
        }
        let smoothPosition=null, smoothTarget=null;
        if (entrySector) {
          seekSector(entrySector-1);
          entrySector=0;
        }

        let lastUpdate = -Infinity;
        changeLapUnits=()=>{
          for(const update of readings) update();
          TourDisplay.legend(legend,$("layer").value);
          $("heightRange").textContent=readHeight(relief);
          lastUpdate=-Infinity;
          previousFrame=null;
          requestDraw();
        };
        // Keep the lap at the line until a real WebGL frame is ready.
        let entering = flight?.waiting ? flight : null;
        let descentMs = 0;
        let approachPose, envelope;
        const flightDuration=3100;
        // Overlap drawing and presentation without queuing unbounded old poses.
        const pending=[];
        function busy(){
          while(pending.length){
            if(context.clientWaitSync(pending[0],0,0)===context.TIMEOUT_EXPIRED)break;
            context.deleteSync(pending.shift());
          }
          return pending.length>=2;
        }
        // A few slow frames during loading should not toggle detail back and
        // forth. Move the fog boundary gradually, leaving the track, car and
        // render buffer intact. All detail levels can cull more distant scenery under load.
        let pressure=0,frameSpan=0,frameCount=0,limited=false,misses=0,healthy=0;
        const qualityStatus=()=>setText(performanceLabel,quality==="auto"?
          (limited || resolutionScale<1?"Auto · Less distant detail":"Auto · Adaptive detail"):
          (limited?"Reduced view distance for smoother motion":""));
        qualityStatus();
        let slowWindows=0;
        // A late GPU frame should not jump the car several metres in one draw.
        // Pay back that time gradually, keeping one clock for camera, car and data.
        function motionStep(dt){
          const portion=Math.min(dt,.055);
          const payback=Math.min(carry,portion*.16);
          carry=Math.min(.15,carry-payback+dt-portion);
          return portion+payback;
        }
        function pace(dt){
          if(!closeView || !playing || landingTime || !dt || flight?.waiting)return;
          // Short bursts of slow frames are hidden by an average over half a
          // second. Fade distant scenery first. Restoring it takes two good windows.
          misses=dt>.035?Math.min(4,misses+2):Math.max(0,misses-1);
          if(misses>=3 && !limited){limited=true;healthy=0;qualityStatus()}
          frameSpan+=dt;
          frameCount++;
          if(frameSpan>=.48){
            const fps=frameCount/frameSpan;
            healthy=fps>53 && !misses?healthy+1:0;
            if(fps<42)limited=true;
            else if(healthy>=2)limited=false;
            slowWindows=fps<31 ? slowWindows+1 : 0;
            // One size change only after two consistently slow windows.
            // A transient stall or a single missed frame cannot trigger it.
            if(slowWindows>=2 && resolutionScale===1 && quality==="auto"){
              resolutionScale=.84;
              sizeScene();
            }
            qualityStatus();
            frameSpan=frameCount=0;
          }
          pressure+=(Number(limited)-pressure)*(1-Math.exp(-dt*(limited?7:1.8)));
        }
        function resumeClock(){
          if(document.hidden)checkpoint?.();
          frameSpan=frameCount=slowWindows=misses=healthy=carry=0;
          prev=null;
          smoothPosition=smoothTarget=null;
          if(!document.hidden)requestDraw();
        }
        document.addEventListener("visibilitychange",resumeClock);
        function revealStage(){
          const bounds = stage.getBoundingClientRect();
          const factor = Math.min(1.85,Math.max(innerWidth/bounds.width,innerHeight/bounds.height)*1.02);
          const x = innerWidth/2 - bounds.x - bounds.width/2;
          const y = innerHeight/2 - bounds.y - bounds.height/2;
          envelope=stage.animate([
            {transform:"translate("+x+"px,"+y+"px) scale("+factor+")",zIndex:1000},
            {transform:"translate(0,0) scale(1)",zIndex:1000}
          ],{duration:flightDuration,easing:"cubic-bezier(.45,0,.65,1)"});
          document.documentElement.classList.add("in-flight");
          const release=()=>document.documentElement.classList.remove("in-flight");
          envelope.onfinish=envelope.oncancel=release;
          hud.animate([{opacity:0,offset:0},{opacity:0,offset:.65},{opacity:1}],flightDuration);
        }
        const carPoint=new T.Vector3(),lookPoint=new T.Vector3(),heading=new T.Vector3(),
          transverse=new T.Vector3(),vertical=new T.Vector3(),offsetRig=new T.Vector3(),orientation=new T.Matrix4();
        function animate(now) {
          raf = null;
          if (gen !== generation || token !== serial) return;
          if (document.hidden) {
            prev = null;
            if (playing || landingTime) requestDraw();
            return;
          }
          if((playing || landingTime) && sharp)resumeMotion();
          if((landingTime || playing) && !flight?.waiting && busy()){requestDraw();return}
          // The pit stopwatch follows foreground playback time, including a slow frame.
          // resumeClock discards time spent in a background tab.
          const delta=prev===null ? 0 : Math.max(0,(now-prev)/1000);
          const raw = Math.min(.2,delta);
          prev = now;
          pace(raw);
          const dt=landingTime ? Math.min(.075,raw) : playing ? motionStep(raw) : 0;
          if (!flight?.waiting && playing && !document.hidden) {
            const ramp = landingTime ? Math.min(1,descentMs/2000) : 1;
            const step = (pitSession?delta:dt) * ramp * +$("rate").value;
            if(pitSession){
              p=Math.min(1,p+step/pitRoute.duration);
              if(p>=1)pause();
            }else {
              const next=p*duration+step, end=room?.step(next)??next;
              if(end<next){smoothPosition=smoothTarget=null;lastUpdate=-Infinity}
              p=(end/duration)%1;
            }
            if ($("camera").value === "orbit") angle += dt * 0.11;
          }
          const frame = playing && !flight?.waiting ? null : [
            feature?.name,
            angle,
            tilt,
            radius,
            night,
            p,
            canvas.width,
            canvas.height,
          ].join("/");
          if (flight?.waiting && !entering && frame === previousFrame) return;
          if (!playing && !landingTime && frame === previousFrame) return;
          previousFrame = frame;
          const simulation=pitSession && pitRoute.at(p);
          const t = p * (pitSession ? pitRoute.duration : duration),
            ms = t * 1000;
          let lo = 0,
            hi = trace.length - 1;
          while (lo + 1 < hi) {
            const k = (lo + hi) >> 1;
            if (trace[k][0] <= ms) lo = k;
            else hi = k;
          }
          const a = trace[lo],
            b = trace[hi],
            row = ms >= b[0] ? b : a;
          // Only filter the visual position. The dashboard reads the original
          // sample and the clock still crosses each timing line at its saved split.
          const q = simulation ? simulation.q : p === 1 ? 1 : lapPosition(ms,lo,playing && !reduced);
          const v = simulation?.position ?? curve.getPoint(q,carPoint),
            ahead = curve.getPoint((q + 0.012) % 1,lookPoint),
            cam = $("camera").value;
          marker.position.copy(v);
          marker.position.y += simulation ? .015*scale : road ? 5.8+.015*scale : 5.86;
          if(road){
            const fwd=simulation?.tangent ?? curve.getTangent(q,heading);
            const left=transverse.set(fwd.z,0,-fwd.x).normalize();
            left.y=simulation?0:road.bank(road.metres(q));
            const up=vertical.crossVectors(fwd,left).normalize();
            left.crossVectors(up,fwd).normalize();
            marker.quaternion.setFromRotationMatrix(orientation.makeBasis(left,up,fwd));
          }else{
            const front=curve.getPoint((q+.002)%1);
            front.y+=5.86;
            marker.lookAt(front);
          }
          marker.visible = cam !== "on";
          halo.visible = overview || cam === "above";
          room?.ghostPose(t,halo.visible,!!simulation || !!feature);
          halo.position.copy(marker.position);
          halo.position.y += 2;
          if(!road)marker.scale.setScalar(halo.visible ? 1.8 : 1);
          if(simulation && closeView){
            pitRoute.camera(camera,p,cam);
          }else if(feature){
            const focus=feature.focus;
            const direction=focus.clone().sub(marker.position).setY(0).normalize();
            const offset=new T.Vector3(direction.z,0,-direction.x);
            // Frame the illustrated stop from the road. Its position is approximate.
            const reach=92*scale/Math.min(1,camera.aspect);
            camera.position.copy(focus).addScaledVector(direction,-reach).addScaledVector(offset,reach*.30);
            camera.position.y+=reach*.37;
            camera.lookAt(focus);
            if(feature===built.exitView){
              const target=new T.Vector3(-21,7,76);
              camera.position.set(-55,32,43).sub(target).multiplyScalar(1/Math.min(camera.aspect,1)).add(target);
              camera.lookAt(target);
            }
            marker.visible=true;
            halo.visible=false;
          }else if (overview) {
            setOverview();
          } else if (cam === "above") {
            camera.position.copy(v);
            camera.position.y += 320;
            camera.position.z += 0.1;
            camera.lookAt(v);
          } else if (cam === "grandstand" || cam === "pitwall") {
            camera.position.copy(start).addScaledVector(side,cam==="grandstand"?32:-10).addScaledVector(tan,-12);
            camera.position.y += cam==="grandstand"?19:9;
            camera.lookAt(start.clone().addScaledVector(tan,35).add(new T.Vector3(0,6,0)));
          } else if (cam === "trackside") {
            const station = ((Math.floor(q * 24) + 0.5) / 24) % 1,
              tan = curve.getTangent(station);
            camera.position
              .copy(curve.getPoint(station))
              .addScaledVector(new T.Vector3(tan.z, 0, -tan.x), 31);
            camera.position.y += 24;
            camera.lookAt(marker.position);
          } else if(road){
            // Use a short chord for the chase rig so GPS noise and tiny
            // changes in the reference line do not shake the horizon.
            const span=(cam==="fly"?11:5)/road.metres(1);
            const tangent=curve.getPoint((q+span)%1,heading).sub(curve.getPoint((q+1-span)%1,transverse)).normalize();
            // Descend before Degner's exit and hold until the camera clears the span.
            const delta=road.metres(q)-2538;
            const ramp=road.bridge?Math.max(0,Math.min(1,(Math.abs(delta-10)-36)/70)):1;
            const ease=ramp*ramp*(3-2*ramp);
            const chaseDistance=8.5+Math.max(0,1-camera.aspect)*10;
            const back=cam==="fly"?10+14*ease:cam==="chase"?chaseDistance:0;
            const rise=cam==="fly"?3.1+14.9*ease:cam==="chase"?3.2:1.05;
            camera.position.copy(marker.position).addScaledVector(tangent,-back*scale);
            camera.position.y+=rise*scale;
            ahead.copy(marker.position).addScaledVector(tangent,(cam==="fly"?7:12)*scale);
            ahead.y+=.65*scale;
            camera.lookAt(cam==="chase"?marker.position:ahead);
          } else {
            camera.position.copy(
              cam === "fly"
                ? curve.getPoint((q + 0.974) % 1)
                : cam === "chase"
                  ? curve.getPoint((q + 0.991) % 1)
                  : v,
            );
            camera.position.y += cam === "fly" ? 85 : cam === "chase" ? 18 : 11;
            ahead.y += 8;
            camera.lookAt(cam === "chase" ? marker.position : ahead);
          }
          if (!playing || (now-lastUpdate>=(fallbackGPU?132:100) && (!landingTime || descentMs>flightDuration*.58))) {
            lastUpdate = now;
            const sector =
              t + 1e-7 < splits[0] ? 0 : t + 1e-7 < splits[0] + splits[1] ? 1 : 2;
            const jumps=sectorButtons;
            if(!simulation && jumps.length && !jumps[sector].hasAttribute("aria-current")){
              jumps.forEach((btn,k)=>k===sector ? btn.setAttribute("aria-current","true") : btn.removeAttribute("aria-current"));
            }
            // The seventh reference field is elevation. Only custom laps carry the raw sample.
            const channels=simulation?null:LapChannels.at(samples,t,row===b?hi:lo,meta.year,loads);
            drive(channels,sector,t,simulation,pitSession?.visit);
            if(!simulation)room?.tick(t,q,Math.max(0,Math.min(relief,v.y/scale)),channels);
            if(!simulation && (panelInView || !playing)){
              updateDash(channels.sample, sector, undefined,channels.g);
              cursor.setAttribute("transform","translate("+720*q+" 0)");
              setText(readingHeight,readHeight(Math.max(0,Math.min(relief,v.y/scale))));
              scrub.value=Math.round(q*30000);
              scrub.setAttribute("aria-valuetext","Sector "+(sector+1)+", "+fmt(t)+", "+readingHeight.textContent+" above low point");
              setText(lapClock,(t>0?fmt(t):"0:00.000")+totalLabel);
            }
            locator.setAttribute("cx",ux(v.x));
            locator.setAttribute("cy",uz(v.z));
            setText(elapsed,simulation?TourDisplay.clock(t):t>0?fmt(t).split(".")[0]:"0:00");
            travel.value=Math.round(p*1000);
            travel.style.setProperty("--lap",p*100+"%");
            const progressText=(simulation?simulation.phase:"Sector "+(sector+1))+" at "+elapsed.textContent;
            if(travel.getAttribute("aria-valuetext")!==progressText)travel.setAttribute("aria-valuetext",progressText);
            if(simulation){
              const toUnits=x=>RaceUnits.speedLabel()==="mph"?Math.round(x*3.28084)+" ft":Math.round(x)+" m";
              if(crossing)crossing.hidden=true;
              setText(measure,toUnits(simulation.distance)+" / "+toUnits(simulation.length));
            } else if(road){
              const d=road.metres(q),bank=100*Math.abs(road.bank(d));
              if(crossing){
                const level=d>=2455 && d<=2568?"Underpass":d>=4825 && d<=4940?"Upper deck":"";
                if(crossing.hidden===!!level)crossing.hidden=!level;
                if(level)setText(crossing,level);
              }
              const w=road.width(d);
              const label=road.estimated || road.reference ? (road.reference?"Model ":"≈ ")+(RaceUnits.speedLabel()==="mph"?(w*3.28084).toFixed(1)+" ft":w.toFixed(1)+" m")+" wide  ·  " : "";
              setText(measure,label+"Elevation +"+readHeight(Math.max(0,v.y/scale))+(i===14?"  ·  "+bank.toFixed(1)+"% bank":""));
            }
          }
          if (!simulation && closeView && !reduced && playing) {
            // Filter the rig relative to the car. Filtering world coordinates
            // made the car pulse in size whenever frame times changed.
            const desired=offsetRig.copy(camera.position).sub(marker.position);
            if(!smoothPosition)smoothPosition=desired.clone();
            const response=1-Math.exp(-dt*(cam==="fly"?14:38));
            smoothPosition.lerp(desired,response);
            camera.position.copy(marker.position).add(smoothPosition);
            if(cam==="fly" || cam==="on"){
              ahead.sub(marker.position);
              if(!smoothTarget)smoothTarget=ahead.clone();
              smoothTarget.lerp(ahead,response);
              ahead.copy(marker.position).add(smoothTarget);
            }
            camera.lookAt(cam==="chase"?marker.position:ahead);
          } else smoothPosition=smoothTarget=null;
          if ((flight?.waiting || landingTime) && cam==="fly") {
            if (!approachPose) {
              const front=ahead.clone().sub(camera.position);
              front.y=0;
              front.normalize();
              // Center the first straight on narrow screens, where the circuit
              // midpoint can be hundreds of metres away from visible pavement.
              const focus=ahead.clone().lerp(target,camera.aspect<1 ? .22 : .55);
              const offset=focus.clone().addScaledVector(front,-85);
              offset.y+=Math.min(1420,820/Math.min(1,camera.aspect));
              approachPose={position:offset,focus};
            }
            if(landingTime)descentMs=Math.max(0,now-landingTime);
            const progress=Math.min(1,descentMs/flightDuration);
            const blend=progress*progress*(3-2*progress);
            // Exponential altitude keeps apparent ground speed even at low height.
            const high=approachPose.position;
            const low=camera.position.y;
            const height=low*Math.pow(high.y/Math.max(1,low),1-blend);
            // Pan and aim by the same altitude fraction. Interpolating the
            // rotation separately can sweep the camera away from the circuit.
            const remaining=(height-low)/Math.max(1,high.y-low);
            camera.position.lerp(high,remaining);
            camera.lookAt(ahead.lerp(approachPose.focus,remaining*remaining));
            if(progress===1)landingTime=0;
          }
          if(road && closeView){
            // Avoid drawing distant buildings through the full descent.
            const altitude=flight?.waiting ? 1 : landingTime ? Math.max(0,1-descentMs/flightDuration) : 0;
            const mix=altitude*altitude*(3-2*altitude);
            const distance=compactTerrain?(cam==="fly"?(fallbackGPU?180:230):300):quality==="high"?495:390;
            const horizon=scale*(feature?520:distance*(1-.38*pressure));
            const far=horizon+(4500-horizon)*mix;
            // Skip the backdrop if the whole visible frustum lies over terrain.
            const radius=far*Math.hypot(1,slope,slope*camera.aspect);
            terrain.base.visible=Math.abs(camera.position.x)+radius>=750 || Math.abs(camera.position.z)+radius>=500;
            if(camera.far!==far){camera.far=far;camera.updateProjectionMatrix()}
            scene.fog.near=far*(.48-.34*mix);
            scene.fog.far=far*(.97-.06*mix);
          }
          if(road && !overview)built.cull(camera);
          renderer.render(scene, camera);
          if (loading) {
            // The first painted frame drives the fade. Never hold playback on a timer.
            const cover=loading;
            loading=null;
            if (cover.classList.contains("direct-entry") && !reduced && cover.animate) {
              const fade=cover.animate([{opacity:1},{opacity:0}], {
                duration:140, easing:"cubic-bezier(.22,.61,.36,1)",fill:"forwards"
              });
              fade.onfinish=fade.oncancel=()=>cover.remove();
            } else cover.remove();
          }
          if(!playing)settle();
          if((landingTime || playing) && !flight?.waiting && !context.isContextLost()){
            const sync=context.fenceSync(context.SYNC_GPU_COMMANDS_COMPLETE,0);
            if(sync)pending.push(sync);
          }
          if (entering) {
            entering.finish((skip) => {
              if (gen !== generation || token !== serial) return;
              prev = performance.now();
              if (!skip) { landingTime = prev; revealStage(); }
              previousFrame = "";
              requestDraw();
            });
            entering = null;
          }
          if ((playing || landingTime) && !flight?.waiting) requestDraw();
        }
        let compilation;
        cleanup = (keep=false) => {
          canvas.removeEventListener("webglcontextlost",lost);
          document.removeEventListener("visibilitychange",resumeClock);
          for(const sync of pending)context.deleteSync(sync);
          envelope?.cancel();
          cancelAnimationFrame(raf);
          resize.disconnect();
          cancelAnimationFrame(resizeFrame);
          clearTimeout(stillTimer);
          panelWatcher?.disconnect();
          clearTimeout(resizeTimer);
          room?.destroy();
          if(keep)return;
          const release = () => releaseScene(scene, renderer);
          if (compilation) compilation.then(release, release);
          else release();
          if ($("travel")) $("travel").oninput = null;
          for (const id of ["rotate", "light"]) if ($(id)) $(id).onclick = null;
        };
        if (warming) {
          compilation = renderer.compileAsync(scene, camera);
          await compilation;
          compilation = null;
          if (gen !== generation || token !== serial) return;
          warming = false;
        }
        activeScene={key:sceneKey,context,canvas,renderer,scene,built,ratio};
        room=LapRoom.attach({T,scene,marker,line,curve,scale,road,layout:l,meta,splits,trace,frame,locator,ux,uz,
          i,driver,seek,play:()=>{if(!playing)$("rotate").click()},
          redraw:()=>{previousFrame=null;lastUpdate=-Infinity;requestDraw()},
          positionAt,read,icon,state,elapsed:()=>p*duration,loads});
        syncLink();
        if(resumeAt!==null){
          seek(resumeAt);
          resumeAt=null;
        } else if(initial && !flight?.waiting && query.get("pit")==="1" && pitRoute && !pitSession){
          await togglePit(true);
          if(gen!==generation || token!==serial || !pitSession)return;
          // A shared pit timestamp is separate from the saved lap position.
          const at=Number.parseFloat(query.get("pitTime"));
          // Copied links round to milliseconds, including the last frame.
          if(Number.isFinite(at) && at>=0 && at<=pitRoute.duration+.0005){
            pause();
            p=Math.min(1,at/pitRoute.duration);
            $("travel").value=Math.round(p*1000);
          }
        } else if(initial && !flight?.waiting && !custom && /^\d{1,3}(?:\.\d{1,3})?$/.test(query.get("at"))){
          const at=Number(query.get("at"));
          if(at<=duration+.0005)seek(at);
        } else if(initial && !flight?.waiting && query.get("spot") && !custom){
          const target=query.get("spot")==="tunnel"?built.exitView:built.sight;
          if(target)visit(target);
        }
        // Snapshot on explicit actions and exits, never from the frame loop.
        // The displayed lap owns the session, even if a different race is
        // being read into the driver picker.
        const replay=custom;
        checkpoint=()=>{
          if(pitSession || token!==serial || !window.LapResume?.enabled())return true;
          return LapResume.save({
            venue:i, name:$("tourName").textContent, season:season.value,
            session:replay?.session ?? source?.id ?? null, custom:!!replay, full:!timingOnly,
            driver:meta.driver, year:meta.year, lap:meta.lap,
            camera:viewMode, layer:$("layer").value, night, at:+(p*duration).toFixed(3)
          });
        };
        requestDraw();
      } catch (e) {
        if (gen !== generation || token !== serial) return;
        activeScene=null;
        resumeAt=null;
        cleanup();
        cleanup=()=>{};
        $("camera").value="2d";
        $("lapGuide").replaceChildren();
        $("rate").disabled=true;
        stage.replaceChildren();
        for (const id of ["layer", "light", "rotate", "travel"])
          $(id).disabled = true;
        resetPit();
        display.leave();
        dock.classList.add("guide-mode");
        shortcuts.replaceChildren();
        showGuide();
        window.raceBoard($("mapBests"),i);
        caption.textContent =
          "WebGL unavailable. Use the numbered 2D guide, including pit entry and exit." +
          (entrySector ? " Sector "+entrySector+" highlighted." : "");
        console.warn(e);
      }
    }
    $("venue").onchange = () => {
      cancel();custom = null;
      entrySector=0;
      sessions();
      $("travel").value = 0;
      build();
    };
    for (const id of ["camera","quality3"]) $(id).onchange = build;
    const persist=()=>checkpoint?.();
    dock.addEventListener("change",persist);
    dock.addEventListener("click",e=>{
      if(e.target.closest("button:not(#rememberLap)"))persist();
    });
    window.addEventListener("pagehide",persist);
    dispose = () => {
      persist();
      window.removeEventListener("pagehide",persist);
      display.destroy();
      document.removeEventListener("pointerdown",closeSettings);
      originalParent.insertBefore(unitPicker,afterUnits);
      request++;
      worker?.terminate();
      serial++;
      changeLapUnits=null;
      cleanup();
    };
    if(!resuming)return build();

    // Resolve the exact race and lap first. An old bookmark must never play
    // the nearest lap, or briefly show the reference driver in its place.
    async function resume(){
      const id=+$("venue").value;
      if(!savedLap || id!==savedLap.venue || $("camera").value!==savedLap.camera)return false;
      const layout=ref();
      if(savedLap.custom){
        $("sourceRace").value=savedLap.session;
        if(+$("sourceRace").value!==savedLap.session)return false;
        await driversFor(false);
        if(gen!==generation || !archive || session.year!==savedLap.year)return false;
        const num=session.drivers.find(([code])=>code===savedLap.driver)?.[1];
        $("pilot3").value=num;
        if(!$("pilot3").value)return false;
        chooseLap(savedLap.lap);
        if(+$("lap3").value!==savedLap.lap)return false;
        const rec=timed.find(row=>+row.driver_number===+num && row.lap_number===savedLap.lap);
        if(!rec || savedLap.at>rec.duration_sector_1+rec.duration_sector_2+rec.duration_sector_3+.0005)return false;
      } else if(savedLap.year!==layout.year || savedLap.driver!==layout.driver ||
        savedLap.lap!==layout.lap || savedLap.at>layout.splits.reduce((a,b)=>a+b,0)+.0005)return false;
      resumeAt=savedLap.at;
      dock.hidden=false;
      if(!savedLap.custom)return build();
      // Restore from the archive immediately. Only an explicitly resumed
      // full trace may request car data, and its absence leaves splits intact.
      const pending=selectLap(false,true);
      const restored=custom;
      await pending;
      if(gen===generation && custom===restored && savedLap.full &&
        !navigator.connection?.saveData && !/2g/.test(navigator.connection?.effectiveType) &&
        !$("rotate").disabled && custom?.timingOnly && !pitSession)selectLap(true,true);
    }
    dock.hidden=true;
    const ok=await resume();
    if(gen===generation && ok===false){
      releaseEntry();
      discardFlight();
      stop();
      $("status").textContent="Saved lap unavailable.";
      out.innerHTML='<div class="box" role="status">This lap could not be restored on this device. '+
        '<a href="explore.html#atlas">Return to the globe</a></div>';
    }
  }
  if ("serviceWorker" in navigator)
    navigator.serviceWorker.register("studio-worker.js").catch(() => {});
  render();
})();
