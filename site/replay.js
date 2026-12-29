(() => {
  "use strict";
  const $ = (id) => document.getElementById(id),
    q = new URLSearchParams(location.search);
  const links = {};
  for (const [key,title] of Object.entries(StudioViews)) {
    const a = links[key] = document.createElement("a");
    a.textContent=title;
    a.href="studio.html?view="+key;
    if(key==="director") $("single").before(a);
    else $("race-tools").append(a);
  }
  const workspace=document.createElement("a");
  workspace.href="app/";
  workspace.textContent="Workspace";
  $("single").before(workspace);
  const targets = JSON.parse($("toLab")?.dataset.labPairs || "{}");
  function linkLab(lap) {
    if (!$("toLab") || $("toLab").hasAttribute("data-soon")) return;
    const a=$("toLab"), record=targets[race.id];
    const pair=chosen().slice(0,2);
    const exact=lap===24 && record && pair.length===2 && pair[0]!==pair[1] && pair.every(c=>record[1].includes(c));
    const args=new URLSearchParams({lab:"TEL-01",units:$("units").value});
    if (exact) {
      args.set("venue",record[0]);
      args.set("reference",pair[0]);
      args.set("comparison",pair[1]);
    }
    a.href="labs/?"+args;
    a.textContent=exact ? "Compare "+pair.join(" and ")+" on lap 24 in Labs →" :
      "Try a different lap in Labs · Suzuka 2025, lap 24 →";
  }
  function displayUnits() {
    const speed = $("signal").options[0], label = "Speed · "+RaceUnits.speedLabel();
    if (speed.textContent !== label) speed.textContent = label;
    const method = $("method");
    const next = method.textContent.replace(/0–(450 km\/h|280 mph)/,"0–"+Math.round(RaceUnits.speed(450))+" "+RaceUnits.speedLabel());
    if (next !== method.textContent) method.textContent = next;
  }
  window.addEventListener("unitschange",()=>{
    displayUnits();
    if (ready) {graph();paint(elapsed||0)}
    if (race) linkLab(ready ? inspectedLap : +$("lap").value);
  });
  const colors = ["#ff5148", "#f8f8ff", "#46d8ff", "#ffcc47", "#c597ff"];
  const picks = ["a", "b", "c", "d", "e"].map($);
  const chosen = () => picks.map((p) => p.value).filter(Boolean);
  const initial =
    Archive.races.find((r) => r.id === +q.get("session")) ||
    Archive.races.find((r) => r.year === 2025 && r.country === q.get("race")) ||
    Archive.races.at(-1);
  const requested = q.get("drivers")?.split(",") || [q.get("a"), q.get("b")];
  const el = (tag, text) => {
    const n = document.createElement(tag);
    if (text != null) n.textContent = text;
    return n;
  };
  const pad = (n) => String(n).padStart(2, "0");
  const clock = (t) =>
    Math.floor(t / 60) +
    ":" +
    pad(Math.floor(t % 60)) +
    "." +
    Math.floor((t * 10) % 10);
  const clamp = Ghost.clamp;
  let race,
    layout,
    curves,
    seq = 0,
    frame,
    worker,
    elapsed,
    stamp,
    span,
    data,
    model,
    pack,
    track,
    series, sampleAxis, trendUpdate, inspectedLap,
    mode = q.get("mode") === "ghost",
    lastSingle = 24,
    range = [1, 0],
    ready = false;
  function stop() {
    cancelAnimationFrame(frame);
    frame = null;
    $("play").textContent = "Play";
  }
  function change() {
    seq++;
    stop();
    worker?.terminate();
    ready = false;
    $("load").disabled = false;
    $("note").classList.remove("ri-loading");
    $("intro").hidden = false;
    $("broadcast").hidden = true;
    $("note").textContent =
      Archive.label(race) +
      " · " +
      race.laps +
      " laps" +
      (race.sprint ? " · Sprint weekend" : "");
    $("prompt").textContent = mode
      ? "Race the full distance."
      : "Who brakes later?";
    $("hint").textContent = mode
      ? "Pick two to five drivers. Keep the full distance or set your first and last lap."
      : "Select up to five drivers. Lap 24 has saved traces at Suzuka 2025 (VER, NOR) and Yas Marina 2026 (five drivers). Other laps use OpenF1.";
    // Refresh the destination even when a network-only lap fails to load.
    linkLab(+$("lap").value);
    $("more").href = Archive.link(
      race,
      chosen().slice(0, 2),
      "moment-heading",
      +$("lap").value,
    );
  }
  function configure() {
    $("single").setAttribute("aria-pressed", !mode);
    $("ghost").setAttribute("aria-pressed", mode);
    $("line").classList.toggle("multi", mode);
    $("last").hidden = $("whole").hidden = $("to").disabled = !mode;
    $("lapLabel").textContent = mode ? "From lap" : "Lap";
    $("lap").value = mode ? range[0] : lastSingle;
    $("to").value = range[1];
    $("load").textContent = mode ? "Load race →" : "Load lap →";
    $("speed").replaceChildren();
    for (const x of mode
      ? [1, 5, 10, 25, 50, 100]
      : [0.25, 0.5, 1, 2, 3, 5, 10])
      $("speed").add(new Option(x + "×", x));
    $("speed").value = mode ? "25" : "1";
    change();
  }
  function switchTo(next) {
    if (mode === next) return;
    if (mode) range = [+$("lap").value || 1, +$("to").value || race.laps];
    else lastSingle = +$("lap").value || 1;
    mode = next;
    if (mode && chosen().length === 1)
      picks[1].value = race.drivers.find((x) => x[0] !== picks[0].value)[0];
    configure();
    if ($("line").checkValidity()) $("line").requestSubmit();
  }
  $("single").onclick = () => switchTo(false);
  $("ghost").onclick = () => switchTo(true);
  $("whole").onclick = () => {
    $("lap").value = 1;
    $("to").value = race.laps;
    $("line").requestSubmit();
  };
  Archive.bind(
    $("year"),
    $("race"),
    (r) => {
      const first = !race;
      race = r;
      const index = Ghost.keys.indexOf(r.key);
      layout = [...window.lapLayouts, ...window.archiveLayouts][index];
      curves = window.sectorCurves[index + 1];
      for (const [i, s] of picks.entries()) {
        s.replaceChildren();
        if (i) s.add(new Option("—", ""));
        for (const [code] of r.drivers) {
          const opt = new Option(code, code);
          opt.title = window.driverNames[code] || code;
          s.add(opt);
        }
        s.value =
          first && r.drivers.some((x) => x[0] === requested[i])
            ? requested[i]
            : i === 0 || (i === 1 && !(first && q.has("drivers")))
              ? r.drivers[i][0]
              : "";
      }
      $("lap").max = $("to").max = r.laps;
      const bound = (n) => Math.max(1, Math.min(n, r.laps));
      lastSingle = bound(
        first && !mode && Number.isInteger(+q.get("lap")) && +q.get("lap") > 0
          ? +q.get("lap")
          : 24,
      );
      range =
        first && mode
          ? [bound(+q.get("lap") || 1), bound(+q.get("to") || r.laps)]
          : [1, r.laps];
      configure();
    },
    initial,
  );
  picks.concat($("lap"), $("to")).forEach((n) => (n.oninput = change));
  function share(t) {
    const args = new URLSearchParams({
      session: race.id,
      units: $("units").value,
      drivers: chosen().join(","),
      lap: $("lap").value,
    });
    if (mode) {
      args.set("mode", "ghost");
      args.set("to", $("to").value);
    }
    if (q.get("guide") === "1") args.set("guide", "1");
    if (t > 0) args.set("t", t.toFixed(2));
    return "?" + args + location.hash;
  }
  let seek = Number.isFinite(+q.get("t")) ? +q.get("t") : 0;
  $("line").onsubmit = async (e) => {
    e.preventDefault();
    change();
    const codes = chosen(),
      lap = +$("lap").value,
      id = seq,
      offset = seek;
    seek = 0;
    if (new Set(codes).size !== codes.length || codes.length < (mode ? 2 : 1)) {
      $("note").textContent = mode
        ? "Pick two to five different drivers."
        : "Pick different drivers.";
      return;
    }
    $("load").disabled = true;
    $("note").classList.add("ri-loading");
    $("note").textContent = "Reading archived timing…";
    const saved = await Archive.snapshot(race);
    if (id !== seq) return;
    pack = saved;
    const fail = (msg) => {
      if (id === seq) {
        $("note").classList.remove("ri-loading");
        $("note").textContent = msg;
        $("load").disabled = false;
        worker?.terminate();
      }
    };
    function show(message) {
      if (id !== seq) return;
      try {
        $("note").classList.remove("ri-loading");
        $("intro").hidden = true;
        $("broadcast").hidden = false;
        $("load").disabled = false;
        $("cursor").max = span;
        $("moments").hidden = !mode;
        $("note").textContent = Archive.label(race) + "  /  " + message;
        $("chart").textContent = mode ? "Lap times" : "Speed traces";
        $("unit").textContent = mode ? "SECONDS / LAP" : "KM/H / SECONDS";
        $("board").textContent = mode ? "Race order" : "Driver telemetry";
        $("method").textContent = mode
          ? "Shared race clock. Positions between sector crossings and pit routes are reconstructed from timing and a reference lap. Order is among your cars. Gaps use the last shared lap line, before penalties. Blank intervals indicate missing timing."
          : "Laps start together. Longitudinal G estimates acceleration (+) and deceleration (−) from speed changes. Stint lap counts from the recorded stop or start, including used tires. Speed, throttle, brake, gear and RPM use recorded samples. Markers follow integrated speed on the reference circuit, aligned to sector splits. Missing samples over one second stay blank. Speed arc 0–450 km/h. RPM strip 0–15,000. Brake is a switch. On* flags simultaneous full throttle and braking in the source. Sectors show recorded splits in seconds. DRS codes apply through 2025. Energy deployment is not in this feed.";
        prepare();
        ready = true;
        // Show all available readings on first load, even when samples start a fraction late.
        const start = !mode && !offset ? Math.max(...data.map(d => d.samples[0].t)) : offset;
        paint(Math.min(span, Math.max(0, start)));
        history.replaceState(null, "", share(offset));
        if (location.hash === "#pace")
          $("pace").scrollIntoView({ block: "center" });
      } catch (err) {
        fail(err.message);
        console.error(err);
      }
    }
    if (mode) {
      try {
        model = Ghost.build(
          race,
          pack,
          codes,
          lap,
          +$("to").value,
          layout,
          window.openingLaps,
        );
        data = model.cars;
        span = model.span;
        show(
          "Laps " +
            lap +
            "–" +
            $("to").value +
            " · " +
            data.length +
            " cars · Timing reconstruction" +
            (model.missing.length
              ? " · No completed laps for " + model.missing.join(", ")
              : ""),
        );
      } catch (err) {
        fail(err.message);
      }
      return;
    }
    let w;
    try {
      w = worker = new Worker("telemetry.js");
    } catch {
      return fail("Enable Web Workers to load telemetry.");
    }
    w.onerror = () => fail("Telemetry worker unavailable. Retry the lap.");
    w.onmessage = ({ data: d }) => {
      if (id !== seq) return;
      if (d.progress) {
        $("note").textContent = d.progress;
        return;
      }
      if (d.error) return fail(d.error);
      w.terminate();
      data = d.result;
      span = Math.max(...data.map((x) => x.duration));
      pack = { ...saved, stints: d.stints };
      for (const car of data) {
        car.num = race.drivers.find((x) => x[0] === car.code)[1];
        const rows =
          pack.laps?.filter((r) => r.driver_number === car.num) || [];
        const row = rows.find((r) => r.lap_number === lap);
        car.single = {
          n: lap,
          recorded: [1,2,3].map(i => row?.["duration_sector_" + i]),
          cuts: Ghost.splits(row, car.duration, layout),
          out: row?.is_pit_out_lap,
          into: rows.some((r) => r.lap_number === lap + 1 && r.is_pit_out_lap),
        };
        car.distance = [0];
        for (let i = 1; i < car.samples.length; i++) {
          const a = car.samples[i - 1],
            b = car.samples[i];
          car.distance.push(
            car.distance.at(-1) + ((b.t - a.t) * (a.speed + b.speed)) / 7.2,
          );
        }
        car.anchors = car.single.cuts.map((t) => distanceAt(car, t));
      }
      show(
        "Lap " +
          lap +
          " · " +
          data.length +
          " of " +
          codes.length +
          " traces" +
          (d.warnings.length ? " · " + d.warnings.join(" · ") : ""),
      );
    };
    w.postMessage({
      session_key: race.id,
      lap,
      cars: codes.map((c) => race.drivers.find((v) => v[0] === c).slice(0, 2)),
      laps: pack?.laps.filter((x) => x.lap_number === lap),
      stints: pack?.stints,
      skipLocations: true,
    });
  };
  function indexAt(list, t) {
    let l = 0,
      h = list.length;
    while (l < h) {
      const mid = (l + h) >> 1;
      if (list[mid].t <= t) l = mid + 1;
      else h = mid;
    }
    return l - 1;
  }
  function distanceAt(d, t) {
    const j = indexAt(d.samples, t),
      a = d.samples[j],
      b = d.samples[j + 1];
    if (!a) return 0;
    if (!b) return d.distance.at(-1);
    return (
      d.distance[j] +
      (d.distance[j + 1] - d.distance[j]) * clamp((t - a.t) / (b.t - a.t))
    );
  }
  // Cache the track geometry once so seeking and five-car playback avoid SVG layout work.
  function makePath(path) {
    const len = path.getTotalLength(),
      points = Array.from({ length: 901 }, (_, i) =>
        path.getPointAtLength((i * len) / 900),
      );
    function at(f) {
      const k = clamp(f) * 900,
        i = Math.min(899, Math.floor(k)),
        a = points[i],
        b = points[i + 1];
      return { x: a.x + (b.x - a.x) * (k - i), y: a.y + (b.y - a.y) * (k - i) };
    }
    function nearest(p) {
      let best = Infinity,
        f = 0;
      points.forEach((q, i) => {
        const d = (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
        if (d < best) {
          best = d;
          f = i / 900;
        }
      });
      return f;
    }
    return { at, nearest };
  }
  function prepare() {
    const map = $("map");
    map.replaceChildren();
    window.drawRacingLine(map, layout);
    track = map.firstElementChild;
    track.id = "track";
    map.setAttribute(
      "aria-label",
      race.city +
        " · " +
        layout.turns.length +
        " labelled bends · " +
        data.map((d) => d.code).join(", "),
    );
    $("ref").textContent =
      layout.year + " layout · " + layout.turns.length + " bends";
    const paths = [
      ...track.querySelectorAll("g:first-child>path:not([stroke-width])"),
    ].map(makePath);
    const pit = makePath(track.querySelector(".pitLayer path"));
    const enter = paths[2].nearest(pit.at(0)),
      exit = paths[0].nearest(pit.at(1));
    const line = pit.nearest(paths[0].at(0));
    const mix = (a, b, f) => ({
      x: a.x + (b.x - a.x) * f,
      y: a.y + (b.y - a.y) * f,
    });
    function locate(lap, k, f) {
      if (lap.into && k === 2 && f > enter) {
        const r = (f - enter) / Math.max(0.001, 1 - enter);
        return mix(paths[2].at(enter), pit.at(line * r), clamp(r * 8));
      }
      if (lap.out && k === 0 && f < exit) {
        const r = f / Math.max(0.001, exit);
        return mix(
          pit.at(line + (1 - line) * r),
          paths[0].at(exit),
          clamp((r - 0.875) * 8),
        );
      }
      return paths[k].at(f);
    }
    function add(tag, attrs) {
      const n = document.createElementNS(track.namespaceURI, tag);
      for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
      track.append(n);
      return n;
    }
    $("follow").replaceChildren(new Option("Full track", ""));
    $("drivers").replaceChildren();
    $("drivers").classList.toggle("ri-live", !mode);
    $("rubber").replaceChildren();
    for (const [i, d] of data.entries()) {
      d.locate = locate;
      d.color = colors[chosen().indexOf(d.code)];
      d.trail = add("polyline", {
        stroke: d.color,
        "stroke-width": 7,
        "stroke-linecap": "round",
        "stroke-linejoin": "round",
        fill: "none",
      });
      d.dot = add("circle", {
        r: 7,
        fill: d.color,
        stroke: "#050505",
        "stroke-width": 2.5,
      });
      $("follow").add(new Option(d.code, d.code));
      if (mode) {
        d.panel = el("div");
        d.panel.className = "car";
        d.panel.append(el("b", d.code), el("span"), el("strong"), el("small"), el("i"));
        $("drivers").append(d.panel);
      } else {
        d.updateDash = RaceInstruments.create($("drivers"), {
          driver: d.code, year: race.year, splits: d.single.recorded,
          tire: RaceInstruments.tireAt(pack.stints, d.num, d.single.n)
        });
        d.panel = $("drivers").lastElementChild;
      }
      d.panel.style.setProperty("--car", d.color);
      const row = el("div"),
        runs = el("div");
      row.className = "rubberRow";
      runs.className = "runs";
      const label = el("b", d.code);
      label.style.color = d.color;
      row.append(label, runs);
      d.runs = (pack.stints || [])
        .filter((s) => s.driver_number === d.num && s.lap_start && s.lap_end)
        .sort((a, b) => a.lap_start - b.lap_start);
      for (const s of d.runs) {
        const btn = el(
          "button",
          (s.compound || "Unknown") + " · " + s.lap_start + "–" + s.lap_end,
        );
        btn.style.flexGrow = Math.max(1, s.lap_end - s.lap_start + 1);
        btn.style.setProperty(
          "--tyre",
          {
            SOFT: "#ff413a",
            MEDIUM: "#ffcf35",
            HARD: "#fff",
            INTERMEDIATE: "#3ad581",
            WET: "#57afff",
          }[s.compound] || "#aaa",
        );
        const lap =
          mode && d.laps.find((l) => l.n >= s.lap_start && l.n <= s.lap_end);
        btn.disabled = mode && !lap;
        btn.onclick = () => {
          if (mode) go(lap.start - model.start);
          else {
            $("lap").value = s.lap_start;
            $("line").requestSubmit();
          }
        };
        btn.title = mode ? "Seek to stint" : "Load first lap of stint";
        runs.append(btn);
      }
      if (!d.runs.length) runs.textContent = "No recorded stints";
      d.buttons = runs.children;
      $("rubber").append(row);
    }
    if (mode) moments();
    $("traceControls").hidden=mode;
    $("traceValue").hidden=mode;
    prepareTrends();
    $("sensorImport").hidden=mode;
    if(!mode) $("sensorHelp").textContent="Match session "+race.id+" and lap "+data[0].single.n+
      " using a loaded driver code. CSV header (up to 4 MB)";
    resetSensors();
    const drsOption = $("signal").querySelector('[value="drs"]');
    drsOption.disabled = drsOption.hidden = mode || race.year >= 2026 ||
      !data.some(car => car.samples.some(s => RaceInstruments.drs(s.drs) !== "—"));
    if (drsOption.disabled && $("signal").value === "drs") $("signal").value = "speed";
    $("signal").onchange=$("traceZoom").onchange=()=>{graph();paint(elapsed||0)};
    $("traceZoom").value="1";
    graph();
  }
  // No additional request. Use only timed laps in this saved snapshot.
  // Build the lines on first disclosure, then move just the cursor and text.
  function prepareTrends() {
    const details=$("paceTrends"), slider=$("trendLap"), graphs=$("stintGraphs");
    trendUpdate=null;
    inspectedLap=0;
    details.hidden=!pack?.laps?.length || !data.some(d=>d.runs.length);
    details.ontoggle=slider.oninput=null;
    graphs.replaceChildren();
    if (details.hidden) return;
    const end=race.laps;
    slider.max=end;
    const create=()=>{
      if (!details.open || trendUpdate) return;
      const cars=data.map(d=>{
        const rows=pack.laps.filter(r=>r.driver_number===d.num && r.lap_number>=1 &&
          r.lap_number<=end && Number.isFinite(r.lap_duration) && r.lap_duration>0);
        return {d, laps:new Map(rows.map(r=>[r.lap_number,r.lap_duration]))};
      });
      const all=cars.flatMap(car=>[...car.laps.values()]);
      if (!all.length) {details.hidden=true; return;}
      const low=Math.min(...all), high=Math.max(...all);
      const x=n=>6+588*(n-1)/Math.max(1,end-1);
      const y=t=>64-56*(t-low)/Math.max(.01,high-low);
      const svg=(tag,attrs)=>{
        const s=document.createElementNS("http://www.w3.org/2000/svg",tag);
        for(const [name,value] of Object.entries(attrs))s.setAttribute(name,value);
        return s;
      };
      for (const car of cars) {
        const {d,laps}=car;
        const row=el("div"), info=el("b"), title=el("span",d.code);
        title.style.color=d.color;
        const graph=svg("svg",{viewBox:"0 0 600 72","aria-hidden":"true"});
        for (const stint of d.runs) {
          let path="", draw=false;
          for (let n=Math.max(1,stint.lap_start);n<=Math.min(end,stint.lap_end);n++) {
            if (!laps.has(n)) {draw=false;continue;}
            const v=y(laps.get(n));
            path+=(draw?"L":"M")+x(n)+","+v+"l.01,0";
            draw=true;
          }
          if (path) graph.append(svg("path",{d:path,fill:"none",stroke:d.color,
            "stroke-width":2,"stroke-linecap":"round","vector-effect":"non-scaling-stroke",pathLength:1}));
        }
        const line=svg("line",{y1:0,y2:72,stroke:"#fff","stroke-width":2});
        const dot=svg("circle",{fill:d.color,stroke:"#131820",r:5});
        graph.append(line,dot);
        row.append(title,graph,info);
        graphs.append(row);
        car.update=n=>{
          line.setAttribute("x1",x(n));line.setAttribute("x2",x(n));
          const run=d.runs.find(r=>r.lap_start<=n && r.lap_end>=n);
          const known=laps.has(n) && run;
          dot.style.display=known?"":"none";
          if (known) {dot.setAttribute("cx",x(n));dot.setAttribute("cy",y(laps.get(n)));}
          info.textContent=known ? laps.get(n).toFixed(3)+" s · "+(run.compound||"Unknown") : "No time";
        };
      }
      trendUpdate=n=>{
        slider.value=n;
        $("trendNumber").textContent=n+" / "+end;
        for (const car of cars) car.update(n);
        slider.setAttribute("aria-valuetext","Lap "+n+". "+cars.map((car,i)=>
          car.d.code+" "+graphs.children[i].lastElementChild.textContent).join(". "));
      };
      slider.oninput=()=>trendUpdate(+slider.value);
      trendUpdate(Math.max(1,Math.min(end,inspectedLap || +$("lap").value)));
    };
    details.ontoggle=create;
    create();
  }
  function moments() {
    $("jump").replaceChildren(
      ...model.marks.map((m) => new Option("Lap " + m.n, m.t)),
    );
    $("jump").onchange = () => go(+$("jump").value);
    $("finish").onclick = () => go(model.marks.at(-1).t);
    let battle = 0,
      pit = 0;
    const set = (id, event, label, fn) => {
      $(id).hidden = !event;
      if (event) {
        $(id).textContent = label;
        $(id).onclick = fn;
      }
    };
    const update = () => {
      const b = model.battles[battle],
        s = model.stops[pit];
      set(
        "fight",
        b,
        (battle ? "Next battle" : "Closest battle") +
          " · L" +
          b?.n +
          " · " +
          b?.gap.toFixed(3) +
          " s",
        () => {
          go(b.t);
          $("speed").value = "1";
          $("follow").value = b.pair.split(" / ")[0];
          paint(elapsed);
          battle = (battle + 1) % model.battles.length;
          update();
          $("note").textContent =
            b.pair +
            " · Lap " +
            b.n +
            " · " +
            b.gap.toFixed(3) +
            " s at the line · Play at 1×";
        },
      );
      set("stops", s, "Pit window · " + s?.code + " L" + s?.n, () => {
        go(s.t);
        $("follow").value = s.code;
        paint(elapsed);
        pit = (pit + 1) % model.stops.length;
        update();
      });
    };
    update();
  }
  let windowStart=0, windowSpan=1;
  function isSensor(channel) {
    return channel==="longG"||channel==="latG";
  }
  let recording, importId=0;
  function resetSensors() {
    importId++;
    recording=null;
    $("sensorFile").value="";
    $("sensorStatus").textContent="";
    $("sensorClear").hidden=$("sensorReadout").hidden=true;
    if(isSensor($("signal").value))$("signal").value="accel";
    for(const op of $("signal").options)if(isSensor(op.value))op.hidden=op.disabled=true;
  }
  $("sensorClear").onclick=()=>{resetSensors();graph();paint(elapsed||0)};
  $("sensorFile").onchange=async e=>{
    const file=e.target.files[0];
    if(!file)return;
    resetSensors();
    graph();paint(elapsed||0);
    const ticket=importId, generation=seq;
    try{
      if(file.size>4000000)throw Error("Choose a CSV up to 4 MB.");
      const contents=await file.text();
      if(ticket!==importId||generation!==seq)return;
      recording=RaceInstruments.sensorTrace(contents,race.id,data);
      $("sensorClear").hidden=$("sensorReadout").hidden=false;
      for(const op of $("signal").options)if(isSensor(op.value))op.hidden=op.disabled=false;
      $("signal").value="latG";
      const {rows, gaps, car} = recording;
      $("sensorStatus").textContent = car.code + " · " + rows.length + " imported samples. " +
        rows[0].t + "–" + rows.at(-1).t + " s · " + gaps +
        (gaps === 1 ? " gap" : " gaps") + " over 1 s. Between samples the cursor shows the last recorded value.";
      graph();paint(elapsed||0);
    }catch(err){
      if(ticket===importId&&generation===seq)$("sensorStatus").textContent=err.message;
    }
  };
  function graph() {
    displayUnits();
    const channel=$("signal").value;
    const binary = channel === "brake" || channel === "drs";
    windowSpan=mode?span:span/Number($("traceZoom").value);
    windowStart=Math.max(0,Math.min(span-windowSpan,(elapsed||0)-windowSpan/2));
    if(!mode){
      $("unit").textContent=$("signal").selectedOptions[0].textContent+" / elapsed s";
      $("chart").textContent="Aligned lap traces";
    }
    series = el("canvas");
    series.width = 1000;
    series.height = 370;
    const ctx = series.getContext("2d");
    const durations = mode
      ? data
          .flatMap((c) => c.laps.map((l) => l.end - l.start))
          .sort((a, b) => a - b)
      : [];
    const lo = mode ? Math.floor(durations[0] - 2) : channel==="accel" ? -6 : isSensor(channel) ? -10 : 0;
    const hi = mode
      ? Math.ceil(durations[Math.floor(durations.length * 0.95)] + 3)
      : ({speed:450,longG:10,latG:10,accel:6,throttle:100,brake:1,n_gear:8,rpm:15000,drs:1})[channel];
    ctx.font = "25px Inter,sans-serif";
    ctx.fillStyle = "#aaaab4";
    for (let j = 0; j < 5; j++) {
      const y = 317 - 71 * j;
      ctx.fillStyle = "#35353a";
      ctx.fillRect(80, y, 895, 2);
      ctx.fillStyle = "#c2c2cb";
      if(!mode && binary && j%4)continue;
      if(!mode && binary) {
        ctx.fillText(j ? "On" : "Off", 6, y+7);
        continue;
      }
      const value = lo + ((hi - lo) * j) / 4;
      ctx.fillText(!mode && channel === "rpm" ? (value / 1000) + "k" : Math.round(!mode && channel==="speed" ? RaceUnits.speed(value) : value), 6, y + 7, 68);
    }
    const start = mode ? model.marks[0].n : windowStart,
      last = mode ? model.marks.at(-1).n : windowStart+windowSpan;
    const x = (t) => 80 + (895 * (t - start)) / Math.max(1, last - start);
    const y = (v) => 317 - clamp((v - lo) / (hi - lo)) * 284;
    sampleAxis={x,y,lo,hi,channel};
    for (let i = 0; i <= 4; i++) {
      const t = start + ((last - start) * i) / 4;
      if (mode && !Number.isInteger(t) && last - start < 4) continue;
      ctx.fillText(
        mode ? "L" + Math.round(t) : t.toFixed(1),
        70 + 209 * i,
        358,
      );
    }
    ctx.save();ctx.beginPath();ctx.rect(80,18,895,301);ctx.clip();
    for (const d of data) {
      if(!mode&&isSensor(channel)&&d!==recording?.car)continue;
      ctx.strokeStyle = ctx.fillStyle = d.color;
      ctx.lineWidth = 4;
      ctx.beginPath();
      if (mode) {
        d.laps.forEach((l, j) => {
          const v = l.end - l.start;
          ctx[j && d.laps[j - 1].n === l.n - 1 ? "lineTo" : "moveTo"](
            x(l.n),
            y(v),
          );
          if (v > hi || d.laps.length === 1)
            ctx.fillRect(x(l.n) - 5, y(v) - 5, 10, 10);
        });
      } else {
        let prev;
        for(const [index,p] of (isSensor(channel)?recording.rows:d.samples).entries()){
          const raw = isSensor(channel) ? p[channel] : channel==="accel" ? RaceInstruments.longitudinalG(d.samples,index) : RaceInstruments.channelValue(p, channel, race.year);
          if(raw==null||!Number.isFinite(+raw)){prev=null;continue}
          const v=+raw;
          if(v<lo||v>hi){prev=null;continue}
          if(!prev||p.t-prev.t>1)ctx.moveTo(x(p.t),y(v));
          else{
            if(binary||channel==="n_gear")ctx.lineTo(x(p.t),y(prev.v));
            ctx.lineTo(x(p.t),y(v));
          }
          prev={t:p.t,v};
        }
      }
      ctx.stroke();
      if(!mode){
        ctx.setLineDash([5,8]);ctx.lineWidth=2;ctx.beginPath();
        for(const t of d.single.cuts.slice(1,3)){ctx.moveTo(x(t),20);ctx.lineTo(x(t),317)}
        ctx.stroke();ctx.setLineDash([])
      }
    }
    ctx.restore();
    const fastest=mode?0:Math.min(...data.map(d=>d.duration));
    $("cuts").textContent=mode?"":"Dashed lines mark S1 and S2 ends in each trace color. Reference splits fill missing sectors. Δ to quickest loaded lap.";
    if(!mode && isSensor(channel)) $("cuts").textContent=recording.car.code+" · Local CSV only. Gaps over one second stay blank. The dashboard retains its speed-based estimate.";
    if(!mode && channel === "drs") $("cuts").textContent += " On means open. Eligible counts as closed. Unknown codes leave gaps.";
    $("delta").textContent = mode
      ? "Select a lap on the chart to jump there. Squares on the top edge mark long laps above the scale."
      : data
          .slice()
          .sort((a, b) => a.duration - b.duration)
          .map((d) => d.code + " " + d.duration.toFixed(3) + " s (+"+(d.duration-fastest).toFixed(3)+")")
          .join("  ·  ");
    $("pace").onpointermove=e=>{
      if (mode || frame || e.pointerType!=="mouse") return;
      const u=(e.offsetX/$("pace").clientWidth*1000-80)/895;
      if (u<0 || u>1) return;
      const t=windowStart+windowSpan*u;
      if (Math.abs(t-elapsed)>.005) go(t);
    };
    $("pace").onclick = (e) => {
      const ratio = clamp(
        ((e.offsetX / $("pace").clientWidth) * 1000 - 80) / 895,
      );
      if (!mode) return go(windowStart+windowSpan*ratio);
      const n = start + ratio * (last - start);
      go(
        model.marks.reduce((a, b) =>
          Math.abs(a.n - n) < Math.abs(b.n - n) ? a : b,
        ).t,
      );
    };
  }
  function markers(ctx,t,all) {
    const {x,y,lo,hi,channel}=sampleAxis;
    const csv=isSensor(channel);
    const fields=[];
    for (const {d,sample,sampleIndex} of all) {
      if (csv && recording?.car!==d) continue;
      const point=csv ? RaceInstruments.sensorAt(recording.rows,t) : sample;
      const v = !point ? null : csv ? point[channel] : channel==="accel" ?
        RaceInstruments.longitudinalG(d.samples,sampleIndex) : RaceInstruments.channelValue(point,channel,race.year);
      if (v==null || !Number.isFinite(v) || v<lo || v>hi) { fields.push(d.code+" —");continue; }
      // The vertical cursor is the shared time. Dots sit on each actual sample.
      const sx=x(point.t);
      if (sx>=80 && sx<=975) {
        ctx.beginPath();ctx.arc(sx,y(v),7,0,Math.PI*2);
        ctx.fillStyle=d.color;ctx.strokeStyle="#090e17";ctx.lineWidth=3;
        ctx.fill();ctx.stroke();
      }
      const label=channel==="speed" ? Math.round(RaceUnits.speed(v))+" "+RaceUnits.speedLabel() :
        channel==="accel" || csv ? v.toFixed(2)+" g" :
        channel==="brake" || channel==="drs" ? (v ? "On":"Off") :
        v+(channel==="throttle"?"%":channel==="rpm"?" rpm":"");
      fields.push(d.code+" "+label+" at "+point.t.toFixed(2)+" s");
    }
    const value=fields.join("  ·  ");
    const readout=$("traceValue");
    if (readout.textContent!==value) readout.textContent=value;
  }
  function position(d, t) {
    if (mode) {
      const state = Ghost.state(d, model.start + t);
      if (!state.lap) {
        if (state.label === "Finish" && Math.abs(model.start + t - d.end) < 0.1)
          state.point = d.locate(d.laps.at(-1), 2, 1);
        return state;
      }
      const k = state.sector,
        z = state.f * 40,
        i = Math.min(39, Math.floor(z)),
        curve = curves[k];
      const f = (curve[i] + (curve[i + 1] - curve[i]) * (z - i)) / 10000;
      return { ...state, point: d.locate(state.lap, k, f) };
    }
    if (t > d.duration) return { label: "Finish" };
    const sampleIndex = indexAt(d.samples, t);
    const sample = d.samples[sampleIndex];
    if (!sample || t - sample.t > 1) return { label: "—" };
    const lap = d.single,
      k = t < lap.cuts[1] ? 0 : t < lap.cuts[2] ? 1 : 2;
    const f = clamp(
      (distanceAt(d, t) - d.anchors[k]) /
        Math.max(0.01, d.anchors[k + 1] - d.anchors[k]),
    );
    return { lap, sector: k, f, point: d.locate(lap, k, f), sample, sampleIndex };
  }
  function paint(t) {
    elapsed = t;
    if(recording&&!mode){
      const row = RaceInstruments.sensorAt(recording.rows, t);
      $("sensorReadout").textContent = recording.car.code + " · CSV · " + (row
        ? row.longG.toFixed(2) + " g longitudinal · " + row.latG.toFixed(2) +
          " g lateral · sample at " + row.t + " s"
        : "No sample");
    }
    $("cursor").value = t;
    $("clock").textContent = mode ? clock(t) : t.toFixed(2) + " s";
    const focus = $("follow").value,
      all = data.map((d) => ({ d, ...position(d, t) }));
    const sorted = mode
      ? [...all].sort((a, b) => progress(b) - progress(a))
      : all;
    function progress(s) {
      if (s.lap) return s.lap.n - 1 + (s.sector + s.f) / 3;
      if (s.label === "Finish") return 1000 - (s.d.end - model.start) / 1e5;
      return -1;
    }
    let lead = sorted[0].d;
    const m = mode && model.marks.findLastIndex((x) => x.t <= t + 0.00001);
    if (mode) {
      const resume = Math.min(...all.map((a) => a.resume || Infinity));
      $("skip").hidden = !Number.isFinite(resume);
      $("skip").onclick = () => go(Math.min(span, resume - model.start + 0.01));
      $("jump").selectedIndex = Math.max(0, m);
      $("prev").disabled = m <= 0;
      $("next").disabled = m === model.marks.length - 1;
      $("prev").onclick = () => go(model.marks[m - 1].t);
      $("next").onclick = () => go(model.marks[m + 1].t);
    }
    const watchNote = $("watchNote");
    if (watchNote) {
      const lap = mode ? model.marks[Math.max(0, m)].n : 0;
      if (watchNote.dataset.frame !== race.id + "/" + lap) {
        watchNote.dataset.frame = race.id + "/" + lap;
        const back = watchNote.nextElementSibling;
        back.search = window.RaceGuide.windows[race.id] ? "?session=" + race.id : "";
        watchNote.textContent = mode
          ? window.RaceGuide.caption(race, lap)
          : "Single lap · Compare brake and throttle at the same elapsed time.";
      }
    }
    $("position").textContent =
      "LAP " +
      (mode ? model.marks[Math.max(0, m)].n : $("lap").value) +
      " / " +
      race.laps;
    if(!mode&&(t<windowStart||t>windowStart+windowSpan))graph();
    const currentLap=mode?model.marks[Math.max(0,m)].n:+$("lap").value;
    if (currentLap!==inspectedLap) {
      inspectedLap=currentLap;
      linkLab(currentLap);
      if ($("paceTrends").open) trendUpdate?.(currentLap);
    }
    if($("toDirector").dataset.lap!==String(currentLap)||$("toDirector").dataset.seq!==String(seq)){
      const args=new URLSearchParams({session:race.id,lap:currentLap,drivers:chosen().join(",")});
      for(const [key,a] of Object.entries(links)) a.href="studio.html?view="+key+"&"+args;
      workspace.href="app/?"+new URLSearchParams({race:Archive.id(race),open:1});
      $("toDirector").href="studio.html?view=director&"+args;
      $("toDirector").dataset.lap=currentLap;
      $("toDirector").dataset.seq=seq;
      $("toStrategy").href="studio.html?view=strategy&"+args;
    }
    const ctx = $("pace").getContext("2d");
    ctx.clearRect(0, 0, 1000, 370);
    ctx.drawImage(series, 0, 0);
    ctx.fillStyle = "white";
    ctx.fillRect(
      80 +
        895 *
          (mode
            ? (model.marks[Math.max(0, m)].n - model.marks[0].n) /
              Math.max(1, model.marks.at(-1).n - model.marks[0].n)
            : (t-windowStart)/windowSpan),
      20,
      3,
      302,
    );
    if (!mode) markers(ctx,t,all);
    let camera;
    sorted.forEach(({ d, lap, sector, f, point, sample, sampleIndex, label }, i) => {
      const p = d.panel;
      p.style.order = i;
      const tyre = d.runs.find(
        (s) => lap && lap.n >= s.lap_start && lap.n <= s.lap_end,
      );
      if (mode) {
        const [, mid, right, detail, bar] = p.children;
        mid.textContent = lap ? "Lap " + lap.n + " · S" + (sector + 1) : "—";
        const common = lap && lead.byLap.get(lap.n - 1),
          previous = lap && d.byLap.get(lap.n - 1);
        const gap =
          common && previous && common.end <= model.start + t
            ? previous.end - common.end
            : null;
        right.textContent =
          label ||
          (gap != null ? (gap >= 0 ? "+" : "") + gap.toFixed(3) + " s" : "—");
        if (!i && lap) right.textContent = "Leader";
        if (label === "Finish" && lead.end < d.end)
          right.textContent = "+" + (d.end - lead.end).toFixed(3) + " s";
        detail.textContent = lap
          ? [
              tyre?.compound || "Tire unknown",
              lap.out
                ? "Out lap"
                : lap.into
                  ? "Pit in"
                  : "Lap clock " +
                    (model.start + t - lap.start).toFixed(1) +
                    " s",
            ].join(" · ")
          : label === "Waiting" ? "First timed lap " + d.laps[0].n
          : label === "Long interval" ? "Timing interrupted"
          : "Last timed lap " + d.laps.at(-1).n;
        bar.style.setProperty(
          "--value",
          lap ? ((sector + f) * 100) / 3 + "%" : "0%",
        );
      } else {
        d.updateDash(sample, sector, label, sample && RaceInstruments.longitudinalG(d.samples, sampleIndex));
      }
      d.runs.forEach((s, j) =>
        d.buttons[j].classList.toggle(
          "active",
          mode
            ? tyre === s
            : +$("lap").value >= s.lap_start && +$("lap").value <= s.lap_end,
        ),
      );
      const visible = !!point;
      for (const n of [d.dot, d.trail])
        n.setAttribute("visibility", visible ? "visible" : "hidden");
      if (!visible) return;
      if (d.code === focus) camera = point;
      const trail = [];
      for (let j = 13; j >= 1; j--) {
        const before = position(d, t - j * 0.13).point;
        if (before) trail.push(before.x + "," + before.y);
      }
      trail.push(point.x + "," + point.y);
      d.trail.setAttribute("points", trail.join(" "));
      d.trail.setAttribute("opacity", focus && focus !== d.code ? 0.35 : 0.9);
      const near = all.filter(
        (a) =>
          a.point && Math.hypot(a.point.x - point.x, a.point.y - point.y) < 13,
      );
      const slot = near.findIndex((a) => a.d === d) - (near.length - 1) / 2;
      if (!lap) {
        d.dot.setAttribute("cx", point.x);
        d.dot.setAttribute("cy", point.y);
        if (d.code === focus) camera = point;
        return;
      }
      const a = d.locate(lap, sector, Math.max(0, f - 0.02)),
        b = d.locate(lap, sector, Math.min(1, f + 0.02));
      const angle = Math.atan2(b.y - a.y, b.x - a.x);
      d.dot.setAttribute("cx", point.x - Math.sin(angle) * slot * 12);
      d.dot.setAttribute("cy", point.y + Math.cos(angle) * slot * 12);
    });
    const w = $("map").clientWidth < 600 ? 325 : 440,
      h = w * 0.62;
    track.setAttribute(
      "viewBox",
      camera
        ? [camera.x - w / 2, camera.y - h / 2, w, h].join(" ")
        : "0 0 1000 620",
    );
  }
  function go(t) {
    stop();
    paint(Math.max(0, Math.min(span, t)));
  }
  function tick(now) {
    const t = Math.min(
      span,
      elapsed + ((now - stamp) / 1000) * Number($("speed").value),
    );
    stamp = now;
    paint(t);
    if (t < span) frame = requestAnimationFrame(tick);
    else stop();
  }
  $("play").onclick = () => {
    if (frame) return stop();
    if (elapsed >= span - 0.001) elapsed = 0;
    stamp = performance.now();
    $("play").textContent = "Pause";
    const rect = $("mapPanel").getBoundingClientRect();
    if (rect.top < 0 || rect.bottom > innerHeight)
      $("mapPanel").scrollIntoView({ block: "start" });
    frame = requestAnimationFrame(tick);
  };
  $("cursor").oninput = () => go(+$("cursor").value);
  $("cursor").onkeydown = e => {
    if (!ready || mode || !["ArrowRight","ArrowLeft"].includes(e.key) || e.altKey || e.metaKey || e.ctrlKey) return;
    const series=isSensor($("signal").value) ? recording.rows : (data.find(d=>d.code===$("follow").value)||data[0]).samples;
    const right=e.key==="ArrowRight";
    const idx=indexAt(series,elapsed);
    const target=right ? idx+1 : (series[idx]?.t===elapsed ? idx-1 : idx);
    e.preventDefault();
    go(series[target]?.t ?? (right ? span : 0));
  };
  $("follow").onchange = () => paint(elapsed);
  $("layers").onclick = (e) => {
    if (!e.target.matches("button")) return;
    for (const b of $("layers").children)
      b.setAttribute("aria-pressed", b === e.target);
    $("map").dataset.mode = e.target.textContent;
  };
  $("stripe").onchange = () =>
    $("map").classList.toggle("noStart", !$("stripe").checked);
  $("pit").onchange = () =>
    $("map").classList.toggle("noPit", !$("pit").checked);
  $("expand").onclick = () => {
    const on = $("broadcast").classList.toggle("wide");
    $("expand").setAttribute("aria-pressed", on);
    $("expand").textContent = on ? "Restore ↙" : "Expand ⛶";
    $("mapPanel").scrollIntoView({ block: "start" });
  };
  $("copy").onclick = async () => {
    history.replaceState(null, "", share(elapsed));
    try {
      await navigator.clipboard.writeText(location.href);
      $("note").textContent =
        "Replay link copied with drivers and playback time.";
    } catch {
      $("note").textContent = location.href;
    }
  };
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop();
  });
  document.addEventListener("keydown", (e) => {
    if (!ready || e.target.closest("button,input,select,a")) return;
    if (e.code === "Space") {
      e.preventDefault();
      $("play").click();
    }
    if (["ArrowRight", "ArrowLeft"].includes(e.key)) {
      e.preventDefault();
      go(elapsed + (e.key === "ArrowRight" ? 1 : -1) * (mode ? 10 : 1));
    }
  });
  $("line").requestSubmit();
})();
