const rev = new URL(import.meta.url).search;
const [{ simulate, settings, defaults, decode }, { art, stations }, { FIA }] =
  await Promise.all(
    ["vehicle-models", "vehicle-art", "aero"].map(
      (k) => import("./" + k + ".mjs" + rev),
    ),
  );
const $ = (id) => document.getElementById(id);
const num = (x) =>
  x == null
    ? "—"
    : Number(x.toFixed(Math.abs(x) < 1 ? 4 : 2)).toLocaleString("en-US", {
        maximumFractionDigits: 4,
      });
const notes = {
  "DYN-01": [
    "A spring carries the car. A damper slows the bouncing. The gap is the distance from floor to road.",
    "Try 1 Hz, then return to 3.5 Hz. Near the natural frequency, watch the body move further than the road. Add damping, then compare.",
    "Free decay",
    { bump: 0, aero: 0 },
    "m d²y/dt² = −k(y−r) − c(ẏ−ṙ) − F. Road r is a sine wave. Start 8 mm above the static equilibrium at rest. F = peak × [0.25 + 0.75 exp(−((gap − 28)/20)²)] with gap in mm. Fixed RK4 step 2 ms. Natural frequency √(k/m)/(2π), damping ratio c/(2√(km)). Free solution assumes zero aero and no road motion. This one-mass vertical model omits tire compliance, pitch and contact forces.",
    "../car/?car=2025&view=anatomy#arms",
    "Suspension anatomy",
  ],
  "DYN-03": [
    "A tire can brake or steer. Ask it to do both and the two forces share the available grip. The white point traces the boundary.",
    "Reduce braking until the requested vector fits inside the ellipse. A front tire that saturates first can contribute to understeer. Rear saturation can contribute to oversteer.",
    "Straight braking",
    { fy: 0, fx: -3500 },
    "X = μ Fz (Fz / 3000 N)⁻ˢ. Y = lateral factor × X. Divide the requested pair by max(1, √[(Fx/X)² + (Fy/Y)²]). These are assumed capacities for one tire. The graph gives the available corner force for each longitudinal force. No slip dynamics, temperature or full-car steering prediction.",
    "?lab=DYN-04",
    "Transfer load between wheels",
  ],
  "DYN-04": [
    "Vertical load is the force each tire carries. Braking moves load forward. A left turn loads the right side.",
    "Compare the four circles during a left turn. Now brake. Which tire carries the greatest load? Return both demands to zero and check the total.",
    "Straight braking",
    { ay: 0, ax: -1.5 },
    "Fore-aft transfer = m ax h / wheelbase. Lateral transfer = m ay h / track. Accelerations use 9.80665 m/s² per g. Positive ax unloads the front. Split side transfer in proportion to static axle load, with 45% of downforce on the front. The sweep scales both demands together. Level road, no roll dynamics, four tires in contact.",
    "../car/#arms",
    "Suspension and steering",
  ],
  "PWR-01": [
    "The motor can take energy back under braking, then spend it on acceleration. The bar shows how much of the usable window remains.",
    "Increase the deployment request. Look for the first time the battery empties. Then raise recovery efficiency. A flat response can mean the electrical power cap is binding.",
    "No recovery",
    { regen: 0 },
    "FIA 2026 Section C, Issue 19 · C5.2.7–10. Simplified dry example without override. 4 MJ swing, up to 350 kW DC, default 8.5 MJ recharge cap. The cap slider allows hypothetical tighter limits. Deployment also respects max(0, min(350, 1800−5v below 340 km/h or 6900−20v above)). Divide kW × seconds by 1000 to get MJ. Each of six synthetic cycles slows from 345 to 120 km/h in 2 s, accelerates for 10 s, then holds for 3 s. Crop ηmΔ(v²)/2 at the power, headroom and lap limits in 50 ms steps. Power is positive out of storage. Speeds are prescribed. Actual event zones, engine charging, storage losses and team strategy are excluded.",
    FIA,
    "FIA technical regulations",
  ],
  "PWR-03": [
    "A shorter gear multiplies torque but reaches the shift point sooner. The final drive changes all eight gears together.",
    "Raise the final drive and pin a run. Try a taller setup by lowering it. Look at distance after 15 seconds and the speed when each upshift interrupts thrust.",
    "Short gearing",
    { final: 4.6 },
    "Start at 60 km/h. Ratios are 3.30, 2.64, 2.14, 1.77, 1.52, 1.34, 1.18 and 1.05. Crank torque follows a parabolic curve centered at 9,500 rpm. T = setting × max(0.4, 1 − 0.25[(rpm − 9500)/6500]²). Thrust is T × ratio × final drive × 0.94 / 0.34 m, capped by traction. Subtract 0.6 CdA v², divide by mass and advance at 10 ms steps. The top gear holds at its speed limit. Ignore tire slip, gradients and rotating inertia. Wheel readings are delivered after limiting.",
    "../car/?car=2025&view=crank#benchCar",
    "Step through the V6",
  ],
  "THM-01": [
    "Brakes turn motion into heat. Heat enters in bursts, then moving air and radiation cool the disc.",
    "Pin the baseline. Increase the cooling coefficient and compare the highest temperature. Try no braking to see how a hot disc cools on its own.",
    "Coast and cool",
    { power: 0 },
    "m c dT/dt = P − hA(T−Ta) − εσA(T⁴−Ta⁴). Radiation uses kelvin. Uniform annulus of radii 165 and 85 mm with 6 mm through holes. Constant density 1,800 kg/m³, heat capacity 950 J/(kg·K), conductivity 35 W/(m·K), ambient 25 °C. Forward Euler, 25 ms, six cycles. Check Bi = (h + hᵣ)(V/A)/k at peak. The color represents one bulk temperature. This omits gradients, pads and real team material properties.",
    "?lab=DYN-02",
    "Connect heat to braking distance",
  ],
  "STR-01": [
    "A lightweight honeycomb separates two stiff skins. Separating the skins can make a beam much harder to bend.",
    "Double the core depth and compare deflection with mass. Next change the angle of the fibers. Watch how the specific rigidity changes.",
    "Deep core",
    { core: 30 },
    "Simply supported 100 mm wide beam with one center force P. Each face repeats [0, +θ, −θ, 90] from the core out. 0.125 mm plies with E₁ 135, E₂ 9 and G₁₂ 5 GPa, ν₁₂ 0.28. D = Σ Q̄ (z₂³−z₁³)/3. Use EI = width × D₁₁ with transverse curvature constrained. Center sag = PL³/(48EI) + PL/(4Gcore b tcore). Densities 1,550 and 80 kg/m³. Face bending and uniform core shear only. The separate 1D finite element model tests bending alone. It uses two-node cubic Hermite elements with free rotations, vertical end supports and a consistent center force. No core bending, damage, failure or strength rating.",
    "https://ntrs.nasa.gov/citations/19950009349",
    "NASA laminate mechanics",
  ],
  "OBS-01": [
    "Watch recorded values pass from one sample to the next. Pick a sensor to see which public signal it helps explain.",
    "Switch between RPM and gear. Look for a drop in RPM at a shift. Select a camera and see which information is missing from the timing feed.",
    "Later window",
    { begin: 105, length: 75 },
    "OpenF1 archive · Suzuka race 2025, lap 24. UTC samples and channel values are recorded. Sequence is the original row index plus one. Reject invalid, repeated and decreasing timestamps. A time jump above the threshold or a skipped index breaks the line. Missing values stay blank. Playback is paced by the recorded clock. The pathway and positions are generic. No onboard video, dedicated wheel pickup readings, pressure feed or radio packets are provided.",
    "../car/cockpit/#instruments",
    "Explore all sensor and camera stations",
  ],
};
const make = (tag, id) => {
  const el = document.createElement(tag);
  el.id = id;
  return el;
};
function plot(R, B, ch, k, obs) {
  const w = $("traceLab").clientWidth < 530 ? 365 : 680,
    H = 200,
    x0 = 62;
  const sets = B ? [B, R] : [R],
    series = sets
      .flatMap((t) => t.rows.map((row) => row[ch]))
      .filter(Number.isFinite);
  const hi = Math.max(1, ...series),
    lo = Math.min(0, ...series);
  const left = Math.min(...sets.map((r) => r.rows[0][0])),
    right = Math.max(...sets.map((r) => r.rows.at(-1)[0]));
  const x = (u) => x0 + ((w - x0 - 17) * (u - left)) / (right - left),
    y = (u) => 12 + (145 * (hi - u)) / (hi - lo);
  let svg = "";
  for (let i = 0; i < 4; i++) {
    const n = lo + ((hi - lo) * i) / 3;
    svg +=
      '<path d="M' +
      x0 +
      " " +
      y(n) +
      "H" +
      (w - 12) +
      '" stroke="#42546a"/><text x="2" y="' +
      (y(n) + 5) +
      '">' +
      Number(n.toPrecision(3)) +
      "</text>";
  }
  const ticks = w < 500 ? 3 : 4;
  for (let i = 0; i <= ticks; i++) {
    const t = left + (i * (right - left)) / ticks;
    svg +=
      '<text x="' +
      x(t) +
      '" y="182" text-anchor="' +
      (i === ticks ? "end" : "middle") +
      '">' +
      Number(t.toFixed(Math.abs(t) >= 100 ? 0 : 2)) +
      "</text>";
  }
  sets.forEach((r) => {
    let d = "",
      move = true;
    r.rows.forEach((row, i) => {
      const v = row[ch];
      if (v == null) {
        move = true;
        return;
      }
      d +=
        (move || r.quality?.[i].gap || r.gaps?.[i] ? "M" : "L") +
        x(row[0]).toFixed(2) +
        " " +
        y(v).toFixed(2);
      move = false;
    });
    svg +=
      '<path d="' +
      d +
      '" stroke="' +
      (r === R ? "#67e7f8" : "#ffc067") +
      '" stroke-width="2.5" fill="none" ' +
      (r === B ? 'stroke-dasharray="5 5"' : "") +
      "/>";
  });
  $("traceLab").innerHTML =
    '<svg aria-hidden="true" viewBox="0 0 ' +
    w +
    " " +
    H +
    '" font-family="Plex,monospace" font-size="12" fill="#dde8f5">' +
    svg +
    '<line id="tracePoint" y1="5" y2="163" stroke="#fff" stroke-dasharray="4 3"/><circle r="4" id="traceDot" fill="white"/></svg>';
  $("traceLab").onclick = (e) => {
    const rect = $("traceLab").firstChild.getBoundingClientRect();
    const t =
      left +
      ((((e.clientX - rect.left) * w) / rect.width - x0) / (w - x0 - 17)) *
        (right - left);
    const times = R.rows.map((row) => Math.abs(row[0] - t));
    $("scrubV").value = times.indexOf(Math.min(...times));
    $("scrubV").oninput();
  };
  return (i) => {
    const row = R.rows[i],
      px = x(row[0]),
      dot = $("traceDot");
    $("tracePoint").setAttribute("x1", px);
    $("tracePoint").setAttribute("x2", px);
    dot.setAttribute("cx", px);
    dot.setAttribute("cy", row[ch] === null ? -8 : y(row[ch]));
  };
}
function download(name, text, type) {
  const link = make("a", "resultFile");
  const url = URL.createObjectURL(new Blob([text], { type }));
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
export async function open(outlet, item) {
  const [id, category, name, task, , kind] = item,
    obs = id === "OBS-01";
  const extra = !settings[id];
  const [mod, illustration] = extra
    ? await Promise.all([
        import("./studies.mjs" + rev),
        import("./study-art.mjs" + rev),
      ])
    : [];
  const study = mod?.studies[id];
  let dataset;
  try {
    if (extra) dataset = await mod.inputs(id, rev);
  } catch {
    outlet.innerHTML =
      'This experiment is unavailable because its input could not be verified. <a href="./">All labs</a>';
    return;
  }
  const [intro, tryIt, preset, alt, equation, more, title] =
    study?.notes || notes[id];
  const controls = study?.params || settings[id];
  const initial = () =>
    extra
      ? Object.fromEntries(controls.map((r) => [r[0], r[6]]))
      : defaults(id);
  let p = initial(),
    R,
    B,
    baseline = { ...p },
    source,
    inputHash,
    frames,
    station = 0,
    channel = 1,
    seek,
    anim = 0;
  // Carry only compatible fields. A race profile is not a teaching course.
  // Restore values on the target's own grid, skipping incompatible inputs.
  const pair = {
    "SIM-01": ["SIM-02", "course", "mu"],
    "SIM-02": ["SIM-01", "course", "mu"],
    "STR-01": ["STR-02", "load", "span", "core", "angle", "shear"],
    "STR-02": ["STR-01", "load", "span", "core", "angle", "shear"],
  }[id];
  const sibling = pair && document.querySelector('#labModes a[data-mode="' + pair[0] + '"]');
  if (sibling) {
    const query = new URLSearchParams(location.search);
    for (const [key,,,lo,hi,step] of controls) {
      if (!pair.slice(1).includes(key) || !query.get(key)?.trim()) continue;
      const v = Number(query.get(key));
      if (Number.isFinite(v) && v >= lo && v <= hi && Math.abs((v - lo) / step - Math.round((v - lo) / step)) < 1e-7)
        p[key] = v;
    }
  }
  document.title = name + " · Engineering Labs · F1 Race Intelligence";
  outlet.className = "vehicleBench";
  // Names and asset paths are from the local catalog only. Recorded fields use textContent.
  outlet.innerHTML = `
 <header><small>${category} · ${id} · ${kind}</small><h1>${name}</h1><p>${intro}</p></header>
 <div class="vGrid">
 <section class="vScene" id="chartV" tabindex="-1" aria-label="Interactive instrument">
 <div id="statsV"></div>
 <div id="drawV"></div>
 ${id === "STR-01" ? '<details id="meshV"><summary>Check bending with finite elements</summary><p>We solve the same beam four times with shorter elements. Compare bending alone against the formula. The total sag above also includes core shear.</p><div id="meshResults"></div></details>' : ""}
 <div class="vTransport"><button id="playV">Play</button><input id="scrubV" aria-label="Inspect sample" type="range" min="0" step="1"><output for="scrubV" id="clockV"></output></div>
 <div id="stateV"></div>
 <div class="vSwitch"><label>Plot<select id="channelV"></select></label><span>${obs ? "Recorded sample" : "<b>━ Run</b> <em>┄ Reference</em>"}</span></div>
 <div id="traceLab"></div><p id="captionV"></p>
 </section>
 <section class="vSetup" aria-label="Experiment controls">
 <button id="miniButtonV" type="button" aria-controls="chartV"><span id="miniV"></span><b>Chart ↑</b></button>
 <h2>${obs ? "Inspect a signal" : "Try a setup"}</h2>
 <p>${tryIt}</p>
 <div class="vButtons"><button id="presetV">${preset}</button><button id="resetV">Reset</button>${obs ? "" : '<button id="pinV">Set reference</button>'}</div>
 ${obs ? '<label>Lap 24<select id="pilotV"><option value="0">Verstappen · 2025</option><option value="1">Norris · 2025</option></select></label><label>Sensor or camera<select id="stationV"></select></label><p id="stationText"></p><a id="stationLink">Inspect in 3D →</a>' : ""}
 <div class="vKnobs">${controls.map(([k, label, , lo, hi, step, v, names]) => (names ? '<label class="chooseKnob" for="knob' + k + '">' + label + '<select id="knob' + k + '"></select></label>' : '<label for="knob' + k + '">' + label + ' <output id="val' + k + '" for="knob' + k + '"></output><input id="knob' + k + '" min="' + lo + '" max="' + hi + '" step="' + step + '" value="' + v + '" type="range"></label>')).join("")}</div>
 <p role="status" id="warnV"></p>
 <div class="vButtons"><button id="saveV">${obs ? "Export quality report" : "Save run · JSON"}</button>${obs ? "" : '<button id="csvV">Series · CSV</button>'}</div>
 </section></div>
 ${extra ? '<section class="vehicleDocs" id="comparison"><h2>Compare results</h2><div id="compareV"></div></section>' : ""}
 <details class="vehicleDocs"><summary>How it works · equations and limits</summary><p>${equation}</p><p id="checksV"></p><p><a href="${more}">${title} ↗</a> · <a href="${id === "OBS-02" ? "signals" : extra ? "circuit" : "vehicle"}.ipynb" download>Student notebook ↓</a></p></details>
 <details class="vehicleDocs"><summary>Numerical table</summary><div tabindex="0" role="region" aria-label="Scrollable results" id="dataV"></div></details>
 <div class="returnLab"><a href="./">All labs</a><a href="${more}">${title} →</a></div>`;
  const play = $("playV"),
    slider = $("scrubV"),
    chs = $("channelV");
  if (obs) {
    try {
      const session = (await (await fetch("./sessions.json" + rev)).json())
        .suzuka;
      if (session.file !== "suzuka-10006-24.json") throw Error("File changed");
      const { fingerprint } = await import("./adapter.mjs" + rev);
      const response = await fetch("../assets/" + session.file, {
        signal: AbortSignal.timeout(12000),
      });
      if (!response.ok) throw Error("Missing saved lap");
      const snapshot = await response.text();
      inputHash = await fingerprint(snapshot);
      if (inputHash !== session.manifest.input_sha256[session.file])
        throw Error("Snapshot revision changed");
      const raw = JSON.parse(snapshot);
      source = session.cars.map((c) =>
        decode(raw[c.number].car_data, window.RaceInstruments.reading, 2025),
      );
      frames = source[0];
    } catch {
      outlet.textContent =
        "Could not verify the saved session. Reload to try again. ";
      const back = document.createElement("a");
      back.href = "./";
      back.textContent = "All labs";
      outlet.append(back);
      return;
    }
    stations.forEach(([key], i) => $("stationV").add(new Option(key, i)));
    $("stationV").onchange = () => {
      station = $("stationV").selectedIndex;
      channel = stations[station][4];
      render();
    };
    $("pilotV").onchange = () => {
      frames = source[$("pilotV").selectedIndex];
      render();
    };
  }
  function stop() {
    cancelAnimationFrame(anim);
    anim = 0;
    play.textContent = "Play";
    play.setAttribute("aria-pressed", "false");
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop();
  });
  $("miniButtonV").onclick = () => {
    $("chartV").focus({ preventScroll: true });
    $("chartV").scrollIntoView({ block: "start" });
  };
  function frame() {
    const i = slider.valueAsNumber,
      row = R.rows[i];
    $("clockV").textContent = R.columns[0] + " · " + num(row[0]);
    $("drawV").innerHTML = extra
      ? illustration.scene(id, p, R, i)
      : art(id, p, R, i, station);
    const Q = R.quality?.[i];
    $("stateV").textContent =
      R.columns[channel] +
      "  " +
      num(row[channel]) +
      (Q
        ? " · #" +
          Q.sequence +
          " · " +
          Q.stamp.slice(11, 23) +
          " UTC · " +
          (Q.gap ? "gap before sample" : Q.missing ? "partial" : "ordered")
        : "");
    if (id === "OBS-02") {
      const alerted = row[p.which + 1] >= p.cut;
      $("stateV").textContent =
        (alerted ? "Alert · " : "Quiet · ") +
        R.names[R.classes[i]] +
        " · " +
        (p.which ? "Forest rank " : "Rule score ") +
        num(row[p.which + 1]) +
        " / " +
        p.cut +
        " · Rule evidence: " +
        R.evidence[i] +
        (R.gaps[i] ? " · archive gap" : "");
    }
    slider.setAttribute(
      "aria-valuetext",
      $("clockV").textContent + " · " + $("stateV").textContent,
    );
    seek(i);
  }
  slider.oninput = () => {
    stop();
    frame();
  };
  play.onclick = () => {
    if (anim) {
      stop();
      return;
    }
    if (slider.value === slider.max) slider.value = 0;
    const start = performance.now(),
      initial = slider.valueAsNumber;
    play.textContent = "Pause";
    play.setAttribute("aria-pressed", "true");
    let last = -100;
    function next(now) {
      const seconds = (now - start) / 1000;
      if (now - last >= 34) {
        let i = slider.valueAsNumber;
        if (obs || id === "OBS-02") {
          while (
            i < R.rows.length - 1 &&
            R.rows[i + 1][0] <= R.rows[initial][0] + seconds
          )
            i++;
        } else if (R.map) {
          const end = R.rows.at(-1)[4],
            clock = R.rows[initial][4] + (seconds * end) / 8;
          while (i < R.rows.length - 1 && R.rows[i + 1][4] <= clock) i++;
        } else
          i = Math.min(
            R.rows.length - 1,
            initial + Math.floor((seconds * (R.rows.length - 1)) / 8),
          );
        slider.value = i;
        frame();
        last = now;
        if (i === R.rows.length - 1) {
          stop();
          return;
        }
      }
      anim = requestAnimationFrame(next);
    }
    anim = requestAnimationFrame(next);
  };
  function table() {
    const div = $("dataV");
    div.replaceChildren();
    if (!R || !div.parentElement.open) return;
    const cols = R.columns.concat(obs ? ["UTC", "Sequence", "Quality"] : []);
    const t = document.createElement("table");
    const header = t.createTHead().insertRow();
    for (const key of cols) {
      const h = document.createElement("th");
      h.scope = "col";
      h.textContent = key;
      header.append(h);
    }
    const body = t.createTBody();
    R.rows.forEach((row, i) => {
      const tr = body.insertRow(),
        q = R.quality?.[i];
      for (const value of row
        .map(num)
        .concat(
          q
            ? [
                q.stamp,
                q.sequence,
                [q.gap ? "gap" : "", q.missing ? "partial" : ""]
                  .join(" ")
                  .trim() || "ordered",
              ]
            : [],
        ))
        tr.insertCell().textContent = value;
    });
    div.append(t);
  }
  $("dataV").parentElement.ontoggle = table;
  function graph() {
    if (!R) return;
    seek = plot(R, B, channel, 0, obs);
    frame();
  }
  function render(reset = false) {
    if (sibling) {
      const params = new URLSearchParams({ lab: pair[0] });
      for (const key of pair.slice(1)) params.set(key, p[key]);
      sibling.href = "?" + params;
    }
    stop();
    for (const [key, , unit, , , , , names] of controls) {
      $("knob" + key).value = p[key];
      if (!names) $("val" + key).textContent = num(p[key]) + " " + unit;
    }
    try {
      R = extra ? mod.trial(id, p, dataset?.records) : simulate(id, p, frames);
      if (!obs && !B)
        B = extra
          ? mod.trial(id, baseline, dataset?.records)
          : simulate(id, baseline);
    } catch (e) {
      R = null;
      $("warnV").textContent = e.message;
    }
    for (const b of [play, slider, chs, $("saveV"), $("pinV"), $("csvV")])
      if (b) b.disabled = !R;
    for (const id of [
      "statsV",
      "drawV",
      "clockV",
      "traceLab",
      "stateV",
      "captionV",
      "checksV",
      "miniV",
    ])
      $(id).replaceChildren();
    if (extra) {
      illustration.report($("compareV"), R);
      if (R?.coverage) {
        const a = document.createElement("a");
        a.href = "../circuits/?round=" + (p.track + 1);
        a.textContent = "Open " + R.coverage.name + " in Circuit Passport →";
        $("compareV").append(a);
      }
    }
    if (id === "STR-01" && R) {
      const final = R.meshes.at(-1);
      $("meshResults").innerHTML =
        "<p>Analytical bend · " +
        (R.bend * 1000).toPrecision(5) +
        " mm</p><table><thead><tr><th>Elements</th><th>Bend · mm</th><th>Error</th></tr></thead><tbody>" +
        R.meshes
          .map(
            (m) =>
              "<tr><td>" +
              m.elements +
              "</td><td>" +
              (m.center_m * 1000).toPrecision(5) +
              "</td><td>" +
              (m.relativeError * 100).toPrecision(3) +
              "%</td></tr>",
          )
          .join("") +
        '</tbody></table><p>31 elements · displacement exaggerated</p><svg viewBox="0 0 420 66" role="img" aria-label="Bending deflection at each node between the two supports"><path d="M10 8h400" stroke="currentColor" stroke-dasharray="3 3"/>' +
        final.nodes
          .map(
            (pt, i) =>
              '<circle cx="' +
              (10 + (i * 400) / 31) +
              '" cy="' +
              (8 + (49 * pt.sag_m) / R.bend) +
              '" r="3.5" fill="currentColor"/>',
          )
          .join("") +
        "</svg>";
    }
    if (!R) {
      $("meshResults")?.replaceChildren();
      $("miniV").textContent = $("drawV").textContent =
        "Outside model limits. Adjust a control or reset.";
      table();
      return;
    }
    if (id === "SIM-03") $("knobsecond").closest("label").hidden = p.plan < 2;
    slider.max = R.rows.length - 1;
    if (R.initial != null) slider.value = R.initial;
    $("warnV").textContent = R.warning || "";
    $("miniV").textContent = Object.entries(R.stats)
      .map(([key, value]) => key + " " + num(value))
      .join(" · ");
    $("statsV").innerHTML = Object.entries(R.stats)
      .map(
        ([key, value]) =>
          "<div><span>" +
          key +
          "</span><b>" +
          num(value) +
          "</b>" +
          (obs ? "" : "<small>Δ " + num(value - B.stats[key]) + "</small>") +
          "</div>",
      )
      .join("");
    if (obs) {
      const part = stations[station][4];
      $("stationText").textContent = stations[station][1];
      $("stationLink").href =
        "../car/?car=2025&view=sensors&station=" + part + "#benchCar";
    }
    if (extra && R.map) {
      const el = $("drawV");
      el.title =
        "Select a location on the circuit to inspect the nearest station";
      el.onclick = (e) => {
        if (!R?.art) return;
        const svg = el.firstElementChild,
          pt = svg.createSVGPoint();
        pt.x = e.clientX;
        pt.y = e.clientY;
        const q = pt.matrixTransform(svg.getScreenCTM().inverse());
        const ds = R.art.pts.map(([x, y]) => Math.hypot(x - q.x, y - q.y));
        slider.value = ds.indexOf(Math.min(...ds));
        slider.oninput();
      };
    }
    $("captionV").textContent =
      R.columns[0] +
      " → · " +
      (obs
        ? "Historical replay · Suzuka 2025 · Lap 24. Gaps break the trace."
        : R.caption ||
          (R.map
            ? "Select a point on the circuit or drag the slider. " +
              (R.alternatives
                ? "Gold · shortest, purple · smoothest, cyan · fastest."
                : "Red · slowing, cyan · accelerating." +
                  (id === "PWR-02" ? " Gold · assist." : "")) +
              " Δ compares the pinned run. Playback takes 8 s."
            : "Simulated · Δ compares this run with your reference. Playback compresses or stretches to 8 seconds."));
    $("checksV").textContent =
      R.errorMM != null
        ? "Maximum difference from the free vibration solution is " +
          R.errorMM.toExponential(2) +
          " mm."
        : id === "THM-01"
          ? "Heat input " +
            num(R.J / 1000) +
            " kJ · losses " +
            num(R.cool / 1000) +
            " kJ · residual " +
            R.residual.toExponential(2) +
            " J."
          : id === "PWR-01"
            ? "Kinetic energy lost to braking " +
              num(R.braking) +
              " MJ · drive losses " +
              num(R.losses) +
              " MJ · charge residual " +
              R.residual.toExponential(2) +
              " MJ."
            : id === "STR-01"
              ? "Bending " +
                num(R.bend * 1000) +
                " mm · core shear " +
                num(R.shear * 1000) +
                " mm. The JSON export includes A, B and D in N/m, N and N·m."
              : "";
    chs.replaceChildren(
      ...R.columns
        .slice(1)
        .map((text, i) => new Option(text, i + 1, false, i + 1 === channel)),
    );
    if (reset && R.initial == null)
      slider.value =
        obs || id === "OBS-02"
          ? 0
          : id === "DYN-04"
            ? R.rows.length - 1
            : Math.floor(R.rows.length * (id === "STR-01" ? 0.5 : 0.28));
    graph();
    table();
  }
  chs.onchange = () => {
    channel = +chs.value;
    if (obs) {
      station = channel - 1;
      $("stationV").selectedIndex = station;
      render();
    } else graph();
  };
  // Animate committed simulations only. Never ease a live reading or a delta.
  const settleStats = () => {
    if (obs || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    for (const value of document.querySelectorAll("#statsV b")) {
      value.animate?.([{transform:"translateY(.22em)",opacity:.8},{transform:"none",opacity:1}],
        {duration:150,easing:"ease-out"});
    }
  };
  for (const [key, , , , , , , names] of controls) {
    const el = $("knob" + key);
    if (names) names.forEach((v, i) => el.add(new Option(v, i)));
    el.onchange = settleStats;
    el.oninput = () => {
      p[key] = names ? +el.value : el.valueAsNumber;
      if (id === "OBS-02" && key === "which") channel = 1 + p.which;
      render();
    };
  }
  $("presetV").onclick = () => {
    Object.assign(p, alt);
    render(true);
    settleStats();
  };
  $("resetV").onclick = () => {
    p = initial();
    B = null;
    baseline = { ...p };
    station = 0;
    channel = 1;
    if (obs) {
      frames = source[0];
      $("stationV").selectedIndex = 0;
      $("pilotV").selectedIndex = 0;
    }
    render(true);
  };
  if (!obs) {
    $("pinV").onclick = () => {
      baseline = { ...p };
      B = null;
      render();
    };
    $("csvV").onclick = () =>
      download(
        id + ".csv",
        [R.columns, ...R.rows].map((r) => r.join(",")).join("\r\n"),
        "text/csv",
      );
  }
  $("saveV").onclick = () =>
    download(
      id + ".json",
      JSON.stringify(
        {
          id,
          version: 1,
          kind,
          model: equation,
          inputs: p,
          units: Object.fromEntries(
            controls.map(([k, , u]) => [k, u || "dimensionless"]),
          ),
          ...(obs
            ? {
                dataSource: "OpenF1 · Suzuka 10006 lap 24",
                input_sha256: inputHash,
                station: stations[station][0],
                pilot: $("pilotV").selectedOptions[0].textContent,
                derived: R.stats,
              }
            : {
                reference: baseline,
                comparison: B.stats,
                ...R,
                ...(extra
                  ? {
                      map: undefined,
                      alternatives: undefined,
                      edges: undefined,
                      input_sha256: dataset?.files,
                      choices: Object.fromEntries(
                        controls
                          .filter((r) => r[7])
                          .map((r) => [r[0], r[7][p[r[0]]]]),
                      ),
                    }
                  : {}),
              }),
        },
        null,
        2,
      ),
      "application/json",
    );
  window.addEventListener("resize", graph);
  render(true);
}
