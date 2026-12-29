// One data path feeds the tunnel, the probe, the comparison and the offline fallback.
import { base, force, section, FIA } from "../../labs/aero.mjs";
const $ = (id) => document.getElementById(id);
const controls = [
  ["front", "Front trim", 0, 100, 1, "%"],
  ["rear", "Rear trim", 0, 100, 1, "%"],
  ["gap", "Floor gap", 10, 100, 1, "mm"],
  ["density", "Density", 0.7, 1.5, 0.01, "kg/m³"],
  ["area", "Reference area", 0.5, 3, 0.1, "m²"],
  ["cd", "Base drag coefficient", 0, 2, 0.01, ""],
  ["cl", "Base downforce coefficient", 0, 6, 0.01, ""],
];
function slider([key, label, min, max, step], v = base[key]) {
  return (
    "<label>" +
    label +
    ' <output id="rOut' +
    key +
    '"></output><input id="rIn' +
    key +
    '" type="range" min="' +
    min +
    '" max="' +
    max +
    '" step="' +
    step +
    '" value="' +
    v +
    '"></label>'
  );
}
function plane(canvas, deficit) {
  const c = canvas.getContext("2d"),
    w = canvas.width,
    h = canvas.height;
  const pixels = c.createImageData(w, h);
  const stops = [
    [17, 28, 55],
    [36, 116, 168],
    [72, 215, 209],
    [255, 203, 94],
    [255, 117, 65],
  ];
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const u = Math.min(
          3.999,
          8 * deficit((i / (w - 1) - 0.5) * 2.7, (1 - j / (h - 1)) * 1.6),
        ),
        k = Math.floor(u);
      for (let channel = 0; channel < 3; channel++)
        pixels.data[4 * (j * w + i) + channel] =
          stops[k][channel] * (1 - u + k) + stops[k + 1][channel] * (u - k);
      pixels.data[4 * (j * w + i) + 3] = 255;
    }
  c.putImageData(pixels, 0, 0);
  canvas.revision = (canvas.revision || 0) + 1;
}
const read = (id) => Number($(id).value);
const rounded = (n) => (n == null ? "—" : n.toFixed(1));
export function connect(year) {
  const note = $("windNote"),
    panel = $("benchCar"),
    slot = document.createComment("Tunnel"),
    active = true;
  note.before(slot);
  const params = new URLSearchParams(location.search);
  const speed = $("flowSpeed"),
    initial = params.has("speed") ? Number(params.get("speed")) : 30;
  speed.replaceChildren(
    ...Array.from({ length: 51 }, (_, i) => new Option(i + " m/s", String(i))),
  );
  speed.value =
    Number.isInteger(initial) && initial >= 0 && initial <= 50
      ? String(initial)
      : "30";
  $("scales").innerHTML =
    '<small>SIMULATED · AIR LOADS</small><div id="modeSwitch"></div><div id="balanceRig"></div><div id="beamBar"><i></i></div><div id="frontRead"></div>';
  $("modeSwitch").innerHTML = '<label>Wing mode <select id="wingMode"><option value="corner">Corner</option><option value="straight">Straight</option></select></label><p class="rigContext">2026 wing experiment on a 2025 silhouette. Forces are simulated.</p>';
  $("windTabs").innerHTML =
    "<button>Airflow</button><button>Setup</button><button>Wake map</button>";
  $("trim").innerHTML =
    "<p>Trim is a relative setting. The coefficients and area are hypothetical. Hold speed fixed to isolate the effect of a change.</p>" +
    controls.map((s) => slider(s)).join("");
  $("traverse").innerHTML =
    '<div class="probePlot"><canvas role="img" id="wakeMap" width="162" height="96" aria-label="Rear view of simulated speed deficit. Use the two probe sliders to sample the plane."></canvas><i></i></div><div class="legendWake"><span>0%</span><span>Speed lost</span><span>50%+</span></div>' +
    slider(["z", "Across", -1.35, 1.35, 0.05], 0) +
    slider(["h", "Height", 0, 1.6, 0.05], 1.05) +
    '<output id="probeOut"></output><p>Look from behind. Probe the two wheels at ±0.76 m and 0.4 m high, then move the rake aft. The colors represent local speed loss relative to the inlet.</p>';
  $("mathRig").innerHTML =
    '<button type="button" aria-expanded="false" aria-controls="rigEq">How the numbers work</button><div id="rigEq" hidden><p>q = ½ρv² in Pa. Multiply by reference area and cos²(yaw) to get the force scale S in newtons. Downforce is positive toward the ground. Drag is a resisting magnitude. Power to overcome drag is Dv.</p><p>f and r are trim fractions. Straight mode multiplies them by 0.62 and 0.32. Floor factor g = 0.68 + 0.32 exp(−[(gap − 35)/27]²), gap in mm. A fixed road multiplies g by 0.88.</p><p>Front = S Cₗ(0.38f + 0.22g). Rear = S Cₗ(0.50r + 0.28g). D = S Cᴅ(0.68 + 0.22f² + 0.42r² + 0.08g). Front balance is the front fraction of total downforce.</p><p>In a real run a balance reads forces and a rake samples pressures. Here four Gaussian lobes approximate a wake. They spread and fade downstream. Neither the streaks nor the map solve the flow or predict a lap time.</p><p><a href="' +
    FIA +
    '">2026 FIA C3.10.10 and C3.11.6 · Issue 19</a> inform the two wing positions. The response factors, geometry and animation are teaching choices.</p></div>';
  $("mathRig").firstChild.onclick = (e) => {
    const n = $("rigEq");
    n.hidden = !n.hidden;
    e.currentTarget.setAttribute("aria-expanded", String(!n.hidden));
  };
  const guide = document.createElement("div");
  guide.className="rigCoach";
  guide.innerHTML='<button type="button" id="helpToggle" aria-controls="helpReadout" aria-expanded="false">Control guide</button><button id="windReset" type="button">Reset run</button><p hidden id="helpReadout">Hover, focus or tap a control to learn what it changes.</p>';
  $("windTabs").after(guide);
  const row = $("chamber").children[1],
    track = $("surveyX").parentElement;
  const rake = $("probeRake"),
    slice = $("flowSlice");
  // Side view when the WebGL surface is unavailable. The indicators use
  // the same front/rear fractions as the computed forces and JSON export.
  const plan = document.createElement("div");
  plan.id = "windPlan";
  plan.hidden = true;
  plan.innerHTML = `<svg viewBox="0 0 520 190" role="img" aria-label="Axle load split diagram. Read the share of front and rear downforce.">
    <defs>
      <pattern id="rigGrid" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M0 20V0H20" stroke="#94c9ed" stroke-opacity=".11" fill="none"/></pattern>
      <linearGradient id="rigPaint" x2="0" y2="1"><stop stop-color="#ffc460"/><stop offset="1" stop-color="#f54b31"/></linearGradient>
      <g id="tunnelWheel"><circle r="35" fill="#090d14" stroke="#95aac0" stroke-width="2"/><circle r="28" fill="none" stroke="#f8bd50" stroke-width="2"/><circle r="21" fill="#253349" stroke="#8594ad"/><circle r="8" fill="#121922" stroke="#94b2c9"/><circle r="3" fill="#c9d8ee"/></g>
    </defs>
    <rect width="520" height="190" fill="url(#rigGrid)"/>
    <path d="M13 164H507" stroke="#a5b8ca" stroke-width="3"/>
    <g stroke="#a5b8ca" stroke-width="2" stroke-linejoin="round">
      <path d="M58 140L168 112 212 108 235 121 276 89 325 106 394 128 453 137 440 150H124Z" fill="url(#rigPaint)"/>
      <path d="M48 140L75 138 81 150 44 150ZM160 152L336 145 396 138 437 147 382 155H134Z" fill="#334962"/>
      <path d="M211 111L233 99H257L268 111M436 130L430 90 470 80 463 99 445 100 447 130" fill="none" stroke-width="5"/>
      <path d="M207 126Q220 118 256 120L332 134 228 141Z" fill="#182539"/>
    </g>
    <use href="#tunnelWheel" x="132" y="128"/><use href="#tunnelWheel" x="398" y="128"/>
    <g id="axleArrows">
      <path fill="#66e3ff" d="M127 0H137V57H147L132 76 117 57H127Z"/>
      <path fill="#ffbd5c" d="M393 0H403V57H413L398 76 383 57H393Z"/>
    </g>
    <g font-family="Manrope, sans-serif" font-weight="800" font-size="20" text-anchor="middle">
      <text fill="#66e3ff" x="132" y="25" id="planFront"></text>
      <text fill="#ffbd5c" x="398" y="25" id="planRear"></text>
    </g>
  </svg><p>Arrows show the share of downforce at each axle. Change wing trim in Setup and watch the balance shift.</p>`;
  $("windTabs").before(plan);
  let flat = false;
  const only3D = ["flowSlice", "openRig", "probeRake"].map((id) =>
    $(id).closest("label"),
  );
  function diagram(F) {
    const split = F.balance;
    const parts = split == null ? [0, 0] : [split, 100 - split];
    [...$("axleArrows").children].forEach((arrow, i) => {
      const fraction = parts[i] / 100;
      arrow.setAttribute(
        "transform",
        "translate(0," +
          (92 - 60 * fraction) +
          ") scale(1," +
          (60 * fraction) / 76 +
          ")",
      );
    });
    $("planFront").textContent =
      split == null ? "Front —" : "Front " + rounded(parts[0]) + "%";
    $("planRear").textContent =
      split == null ? "Rear —" : "Rear " + rounded(parts[1]) + "%";
    plan.hidden = !$("traverse").hidden;
    track.hidden = $("traverse").hidden;
    $("surveyX").disabled = false;
  }
  function tab(i) {
    Array.from($("windTabs").children).forEach((b, j) =>
      b.setAttribute("aria-pressed", String(i === j)),
    );
    for (const [j, k] of ["chamber", "trim", "traverse"].entries())
      $(k).hidden = j !== i;
    if (i === 2) {
      $("traverse").prepend(track);
      slice.value = "wake";
      rake.checked = true;
      slice.dispatchEvent(new Event("input", { bubbles: true }));
    } else {
      row.append(track);
      if (i === 0 && slice.value === "wake") {
        slice.value = "all";
        slice.dispatchEvent(new Event("input", { bubbles: true }));
      }
    }
  }
  Array.from($("windTabs").children).forEach(
    (b, i) =>
      (b.onclick = () => {
        tab(i);
        if (flat) render();
      }),
  );
  let ref = {
      p: { ...base, speed: read("flowSpeed") },
      F: force({ ...base, speed: read("flowSpeed") }),
    },
    last;
  const sheet = $("wakeMap");
  sheet.onclick = (e) => {
    const b = sheet.getBoundingClientRect();
    $("rInz").value = 2.7 * ((e.clientX - b.left) / b.width - 0.5);
    $("rInh").value = 1.6 * (1 - (e.clientY - b.top) / b.height);
    render();
  };
  function render() {
    const p = {
      speed: read("flowSpeed"),
      yaw: read("windYaw"),
      station: read("surveyX"),
      belt: $("beltRoll").checked,
      straight: active && $("wingMode").value === "straight",
    };
    for (const [key, , , , , unit] of controls) {
      p[key] = read("rIn" + key);
      $("rOut" + key).textContent = p[key] + " " + unit;
    }
    const F = force(p),
      field = section(p, F),
      signature = JSON.stringify(p);
    if (signature !== last) plane(sheet, field);
    last = signature;
    const z = read("rInz"),
      h = read("rInh"),
      loss = field(z, h),
      local = p.speed * (1 - loss);
    $("rOutz").textContent = z.toFixed(2) + " m";
    $("rOuth").textContent = h.toFixed(2) + " m";
    const cross = sheet.nextElementSibling;
    cross.style.left = 50 + (100 * z) / 2.7 + "%";
    cross.style.top = 100 - (h * 100) / 1.6 + "%";
    $("probeOut").textContent =
      rounded(local) +
      " m/s · " +
      (p.speed ? rounded(100 * loss) + "% slower" : "no flow") +
      " · local q " +
      rounded(0.5 * p.density * local ** 2) +
      " Pa";
    $("windLoad").textContent = "Dynamic pressure · " + rounded(F.q) + " Pa";
    $("windDelta").textContent =
      "Reference · " +
      ref.p.speed +
      " m/s at " +
      ref.p.yaw +
      "° · " +
      rounded(ref.F.q) +
      " Pa. Pressure change " +
      (ref.F.q
        ? (100 * (F.q / ref.F.q - 1)).toFixed(1) + "%"
        : rounded(F.q) + " Pa") +
      ".";
    $("yawValue").textContent = p.yaw + "°";
    $("surveyX").disabled = !rake.checked;
    $("rakeValue").textContent = (p.station - 2.5).toFixed(2) + " m aft";
    $("beamBar").firstChild.style.width = (F.balance ?? 0) + "%";
    $("frontRead").textContent =
      "Front " +
      rounded(F.front) +
      " N · Rear " +
      rounded(F.rear) +
      " N · " +
      (F.balance == null ? "no load" : rounded(F.balance) + "% front");
    $("balanceRig").innerHTML = [
      ["drag", "Drag", "N"],
      ["load", "Downforce", "N"],
      ["power", "Power", "kW"],
    ]
      .map(
        ([k, title, unit]) =>
          "<div>" +
          title +
          "<b>" +
          rounded(F[k]) +
          "</b>" +
          unit +
          "<small>Δ " +
          rounded(F[k] - ref.F[k]) +
          "</small></div>",
      )
      .join("");
    if (flat) diagram(F);
    note.state = {
      p,
      F,
      sheet,
      probe: { z, h, local, loss: p.speed ? loss : null },
    };
    note.dispatchEvent(new Event("rigchange"));
  }
  note.addEventListener("input", render);
  note.addEventListener("change", render);
  $("windSave").onclick = () => {
    ref = { p: note.state.p, F: note.state.F };
    render();
  };
  $("windReset").onclick=()=>{
    speed.value="30";
    $("windYaw").value="0";
    $("surveyX").value="3.05";
    $("beltRoll").checked=true;
    $("openRig").checked=false;
    rake.checked=false;
    slice.value="all";
    if (active) $("wingMode").value="corner";
    for(const [key] of controls) $("rIn"+key).value=String(base[key]);
    $("rInz").value="0";
    $("rInh").value="1.05";
    tab(0);
    speed.dispatchEvent(new Event("input",{bubbles:true}));
    speed.dispatchEvent(new Event("change",{bubbles:true}));
    $("windSave").click();
  };
  $("windExport").onclick = () => {
    const { p, F, probe } = note.state,
      a = document.createElement("a");
    const data = {
      model: "AERO-01/02 v1 · simulated · illustrative wake",
      profile: active ? "FIA 2026 C issue 19 · simplified" : "static trim",
      year,
      units:
        "SI with gap in mm, yaw in degrees, power in kW, balance and trims in %, probe.loss in fraction",
      ref,
      p,
      F,
      probe,
    };
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
    );
    a.href = url;
    a.download = "tunnel-run.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };
  tab(
    params.get("study") === "wake"
      ? 2
      : params.get("study") === "forces"
        ? 1
        : 0,
  );
  render();
  return {
    attach() {
      flat = false;
      plan.hidden = true;
      for (const control of only3D) control.hidden = false;
      track.hidden = false;
      note.classList.remove("flatTunnel");
      slot.after(note);
      $("windRun").hidden = false;
    },
    fallback() {
      flat = true;
      for (const control of only3D) control.hidden = true;
      note.classList.add("flatTunnel");
      panel.after(note);
      render();
      note.hidden = false;
      $("windRun").hidden = true;
      $("tunnelLesson").textContent =
        "2D test bench · Compare wing settings or sample the wake without 3D.";
    },
  };
}
