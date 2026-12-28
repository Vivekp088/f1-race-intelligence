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
    active = year === "2026";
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
    '<small>SIMULATED · AERO 01 / 02</small><div id="modeSwitch"></div><div id="balanceRig"></div><div id="beamBar"><i></i></div><div id="frontRead"></div>';
  $("modeSwitch").innerHTML = active
    ? '<label>2026 wings <select id="wingMode"><option value="corner">Corner</option><option value="straight">Straight</option></select></label>'
    : '<a href="?car=2026&view=tunnel&study=forces#benchCar">Try 2026 active wings →</a>';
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
  const row = $("chamber").children[1],
    track = $("surveyX").parentElement;
  const rake = $("probeRake"),
    slice = $("flowSlice");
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
    (b, i) => (b.onclick = () => tab(i)),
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
  tab(params.get("study") === "wake" ? 2 : params.get("study") === "forces" ? 1 : 0);
  render();
  return {
    attach() {
      slot.after(note);
      $("windRun").hidden = false;
    },
    fallback() {
      panel.after(note);
      note.hidden = false;
      $("windRun").hidden = true;
      $("tunnelLesson").textContent =
        "2D test bench · Compare wing settings or sample the wake without 3D.";
    },
  };
}
