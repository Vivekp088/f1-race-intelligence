// Keep old bookmarks working. Only the chosen workspace loads its code and data.
const rev = new URL(import.meta.url).search,
  id = new URL(location.href).searchParams.get("lab");
const outlet = document.getElementById("startLab");
const garage = "../car/?car=2026&view=tunnel";
const catalog = [
  [
    "DS-01",
    "Data science",
    "Points calculator",
    "Could the same results crown a different champion? Rewrite the scoring rules.",
    "score",
    "Recorded + simulated",
  ],
  [
    "DS-04",
    "Data science",
    "Weather and tires",
    "Replay a shower in Melbourne. Find the lap when drivers change tires.",
    "rain",
    "Recorded + derived",
  ],
  [
    "DS-03",
    "Data science",
    "Teammate pace",
    "Give teammates the same conditions. See which laps make a fair comparison.",
    "duel",
    "Recorded + derived",
  ],
  [
    "DS-02",
    "Data science",
    "Podium predictions",
    "Make a pick before revealing the finish. See how a model learns from past races.",
    "odds",
    "Estimated + recorded",
  ],
  [
    "DS-05",
    "Data science",
    "Data playground",
    "Ask a question about 93 Grands Prix. Build your own chart and take the data home.",
    "groups",
    "Recorded + derived",
  ],
  [
    "PWR-04",
    "Powertrain",
    "Engine eras",
    "Compare 77 seasons. See how a V10 and a hybrid V6 make power.",
    "engine",
    "Recorded + simulated",
  ],
  [
    "TEL-07",
    "Telemetry",
    "Engine sound",
    "Read an engine sound as a picture. Find the shift and estimate RPM.",
    "sound",
    "Derived + estimated",
  ],
  [
    "OBS-03",
    "Inside the car",
    "Packet detective",
    "Lose a few messages on the way to the garage. Can you still spot a fault?",
    "electronics",
    "Recorded + simulated",
  ],
  [
    "SIM-03",
    "Race strategy",
    "Pit strategy",
    "Try one or two stops over 320 possible Bahrain races.",
    "fuel",
    "Recorded + simulated",
  ],
  [
    "TEL-06",
    "Race strategy",
    "Qualifying traffic",
    "Find a gap in the queue before time runs out.",
    "line",
    "Estimated + simulated",
  ],
  [
    "THM-02",
    "Heat and structures",
    "Cooling ducts",
    "Size an air passage and compare cooling with pressure loss.",
    "cooling",
    "Simulated",
  ],
  [
    "STR-02",
    "Heat and structures",
    "Panel design",
    "Find the lightest sandwich panel under a bending limit.",
    "safety",
    "Simulated",
  ],
  [
    "OBS-02",
    "Inside the car",
    "Sensor alerts",
    "Add a fault to an archived copy. Can a trained detector catch it?",
    "electronics",
    "Derived + simulated",
  ],
  [
    "SIM-01",
    "Lap simulation",
    "Racing lines",
    "Compare four lines on the same track. Does the shortest path win?",
    "line",
    "Simulated",
  ],
  [
    "SIM-02",
    "Lap simulation",
    "Lap time",
    "Find the point where you need to brake. Add grip or power and watch it move.",
    "delta",
    "Simulated",
  ],
  [
    "SIM-04",
    "Lap simulation",
    "Circuit profile",
    "Compare braking, acceleration and recovery across 24 reference layouts.",
    "line",
    "Derived + simulated",
  ],
  [
    "PWR-02",
    "Powertrain",
    "Energy deployment",
    "Choose a battery budget and search for the quickest boost plan.",
    "energy",
    "Simulated",
  ],
  [
    "AERO-03",
    "Aerodynamics",
    "Aero upgrades",
    "Compare extra drag with corner grip. Find the strongest trade-offs.",
    "wing",
    "Simulated",
  ],
  [
    "AERO-02",
    "Aerodynamics",
    "Wind tunnel",
    "Move the probe behind a car to see how the wake spreads.",
    "aero",
    "3D · Simulated",
    garage + "#benchCar",
  ],
  [
    "AERO-01",
    "Aerodynamics",
    "Active wings",
    "Flatten both wings and compare drag with the grip you give up.",
    "wing",
    "Simulated",
    garage + "&study=forces#benchCar",
  ],
  [
    "car",
    "Inside the car",
    "3D car anatomy",
    "Take the body off. Follow the path from the engine to the rear wheels.",
    "whole",
    "11 systems",
    "../car/?car=2025&view=anatomy#benchCar",
  ],
  [
    "v6",
    "Inside the car",
    "Inside the V6",
    "Turn the crank by hand and see how the pistons drive the shaft.",
    "engine",
    "3D · Illustrative",
    "../car/?car=2025&view=crank#benchCar",
  ],
  [
    "OBS-01",
    "Inside the car",
    "Sensors to pit wall",
    "Replay a recorded Suzuka lap one sample at a time. Follow a signal from the car to the team.",
    "electronics",
    "Recorded + derived",
  ],
  [
    "DYN-01",
    "Vehicle dynamics",
    "Suspension and ride height",
    "Drive across repeated bumps. Find the frequency that makes the car bounce.",
    "arms",
    "Simulated",
  ],
  [
    "DYN-03",
    "Vehicle dynamics",
    "Tire grip",
    "Brake and turn together. See which combinations exceed one tire’s grip.",
    "rubber",
    "Simulated",
  ],
  [
    "DYN-04",
    "Vehicle dynamics",
    "Weight transfer",
    "Move weight between four wheels under braking and turning.",
    "cell",
    "Simulated",
  ],
  [
    "PWR-01",
    "Powertrain",
    "Hybrid energy",
    "Can you reach the final straight with energy to spare?",
    "energy",
    "Simulated",
  ],
  [
    "PWR-03",
    "Powertrain",
    "Gears and acceleration",
    "Choose a ratio that gets you furthest in 15 seconds.",
    "drive",
    "Simulated",
  ],
  [
    "THM-01",
    "Heat and structures",
    "Brake cooling",
    "Test cooling passages against a series of hot braking zones.",
    "brakes",
    "Simulated",
  ],
  [
    "STR-01",
    "Heat and structures",
    "Carbon sandwich",
    "Use fiber angles and a honeycomb core to make a lighter, stiffer panel.",
    "safety",
    "Simulated",
  ],
  [
    "DYN-02",
    "Vehicle dynamics",
    "Braking distance",
    "Find out how much sooner you need to brake on a faster straight.",
    "brakes",
    "Simulated",
  ],
  [
    "TEL-01",
    "Telemetry",
    "Lap delta",
    "Spot where Norris gained or lost time against Verstappen at Suzuka.",
    "delta",
    "Recorded + derived",
  ],
  [
    "TEL-02",
    "Telemetry",
    "Braking zones",
    "Compare where two drivers hit the brakes and their speeds through each zone.",
    "brake",
    "Recorded + derived",
  ],
  [
    "TEL-03",
    "Telemetry",
    "Lift and coast",
    "Look for the gap between lifting off the throttle and braking.",
    "lift",
    "Derived",
  ],
  [
    "TEL-04",
    "Telemetry",
    "Tire trend",
    "Fit a line through a set of laps to see whether the driver lost pace.",
    "rubber",
    "Estimated",
  ],
  [
    "TEL-05",
    "Telemetry",
    "Fuel effect",
    "Try different fuel assumptions on the same laps. Does the tire trend change?",
    "fuel",
    "Estimated + simulated",
  ],
];
const item = catalog.find((r) => r[0] === id);
function picker() {
  const select = document.getElementById("experimentPicker");
  const groups = new Map();
  for (const [key, category, name] of catalog) {
    if (!groups.has(category)) {
      const group = document.createElement("optgroup");
      group.label = category;
      groups.set(category, group);
      select.append(group);
    }
    groups.get(category).append(new Option(name, key, key === id, key === id));
  }
  select.onchange = () => {
    const next = catalog.find((row) => row[0] === select.value);
    if (next) location.assign(next[6] || "?lab=" + next[0]);
  };
  window.addEventListener("pageshow", () => {
    select.value = id;
  });
  document.querySelector("#experiments a").hash = "choose";
  document.getElementById("experiments").hidden = false;
}

async function load() {
  if (!item) return directory();
  if (item[6]) return location.replace(item[6]);
  picker();
  if (/^(TEL-0[1-5]|DYN-02)$/.test(id)) {
    outlet.replaceChildren();
    document.getElementById("lapTools").hidden = false;
    await import("./bench.js" + rev);
  } else if (
    id.startsWith("DS-") ||
    ["PWR-04", "TEL-07", "OBS-03"].includes(id)
  ) {
    const { investigate } = await import("./investigate.js" + rev);
    await investigate(outlet, item);
  } else {
    const { open } = await import("./vehicle.js" + rev);
    await open(outlet, item);
  }
}

async function directory() {
  const { base, force } = await import("./aero.mjs" + rev);
  outlet.innerHTML = `
 <header class="labsIntro">
 <div><h1>Engineering <span>Labs</span></h1>
 <p>Try a car setup, change one thing and see what happens. You can also use recorded laps to investigate decisions drivers made on track.</p>
 <a href="#choose">Browse experiments ↓</a></div>
 <section class="firstRun">
 <div class="illustrated"><img src="../assets/evolution/assembly.webp" width="1440" height="720" alt="Illustration of a McLaren MCL39" fetchpriority="high">
 <small>SIMULATED</small></div>
 <div class="dial">
 <b>Try it here</b><h2>Double the air speed</h2>
 <p>Drag is the force that holds the car back. Move from 20 to 40 m/s. Watch what happens to drag.</p>
 <label>Air speed <output id="quickV" for="quick"></output><input type="range" id="quick" min="0" max="50" step="1" value="20"></label>
 <div class="forceRow">Drag <output id="quickF" for="quick"></output></div>
 <div class="gauge"><i></i></div>
 <a href="${garage}&study=forces&from=quick#benchCar" id="intoRig">Run in the wind tunnel →</a>
 </div></section></header>
 <div class="tryHead" id="choose"><h2>Choose an experiment</h2><span id="foundV" role="status"></span></div>
 <div id="domains"><label>Topic<select id="labKind"><option value="All">All topics</option></select></label>
 <label>Search Labs<input type="search" id="lookFor" maxlength="64" placeholder="Try grip, braking or sensors"></label>
 <button id="clearV">Clear filters</button></div>
 <details class="readingKey"><summary>What do the data labels mean?</summary><p>Recorded values come from past sessions. Derived results use math on those records. Estimates rely on assumptions. Simulations let you test a hypothetical car. Illustrations explain how components fit together.</p></details>
 <section id="shelf" aria-label="Available experiments"></section><p id="empty" role="status"></p>
 <details class="readingKey"><summary>Student notebooks · download a Python project</summary><p class="keyText"><a href="../assets/evolution/LICENSES.txt">Illustration credits</a> · <a href="project.ipynb" download>Lap analysis notebook ↓</a> · <a href="vehicle.ipynb" download>Vehicle notebook ↓</a> · <a href="circuit.ipynb" download>Simulation notebook ↓</a> · <a href="signals.ipynb" download>Sensor notebook ↓</a> · <a href="instruments.ipynb" download>Engines and signals ↓</a> · <a href="science.ipynb" download>Race data ↓</a> · <a href="podium.ipynb" download>Podium model ↓</a></p></details>`;
  const $ = (k) => document.getElementById(k);
  const change = () => {
    const v = $("quick").valueAsNumber,
      drag = (speed) => force({ ...base, speed }).drag;
    $("quickV").textContent = v + " m/s";

    $("quickF").textContent =
      Math.round(drag(v)) + " N · " + ((v / 20) ** 2).toFixed(2) + "×";
    outlet.querySelector(".gauge i").style.width = 100 * (v / 50) ** 2 + "%";
    $("intoRig").href = garage + "&study=forces&speed=" + v + "#benchCar";
  };
  $("quick").oninput = change;
  change();
  function art(k) {
    if (k === "whole")
      return '<img src="../assets/evolution/assembly.webp" loading="lazy" alt="" width="1440" height="720">';

    const art = {
      score:
        '<path d="M60 20h241M60 42h163M60 64h146M60 86h75" stroke="#66e2ff" stroke-width="12"/><path d="M60 29h205M60 51h189M60 73h113M60 95h94" stroke="#ffbe61" stroke-width="5"/>',
      rain: '<path d="M0 18H76V62H195V20H310V46H360" stroke="#66e2ff" stroke-width="3" fill="#6ae2ff1a"/><path d="M0 66L37 51L70 65L123 84L137 61L183 75L198 19L220 73L260 52L290 81L319 31L360 39" stroke="#ffbe61" stroke-width="3"/>',
      duel:
        '<path d="M10 54H350" stroke="#7793a9"/>' +
        Array.from(
          { length: 21 },
          (_, i) =>
            '<rect x="' +
            (20 + i * 15) +
            '" y="' +
            (i % 4 === 0 ? 54 : 54 - (10 + ((i * 17) % 35))) +
            '" width="9" height="' +
            (10 + ((i * 17) % 35)) +
            '" fill="' +
            (i % 4 === 0 ? "#ffbe61" : "#66e2ff") +
            '"/>',
        ).join(""),
      odds:
        '<path d="M40 96L320 10" stroke="#98acc9" stroke-dasharray="5 5" stroke-width="2"/>' +
        [28, 52, 76, 32, 105, 125, 202, 170, 248, 292]
          .map(
            (x, i) =>
              '<circle cx="' +
              (x + 8) +
              '" cy="' +
              (98 - x * 0.275 + Math.sin(i) * 15) +
              '" r="' +
              (6 + (i % 4)) +
              '" fill="' +
              (i % 3 === 0 ? "#ffbe61" : "#66e2ff") +
              '"/>',
          )
          .join(""),
      groups: Array.from(
        { length: 48 },
        (_, i) =>
          '<rect x="' +
          (60 + (i % 12) * 20) +
          '" y="' +
          (12 + Math.floor(i / 12) * 22) +
          '" width="16" height="16" rx="3" fill="' +
          (i % 7 ? "#66e2ff" : "#ffbe61") +
          '" opacity="' +
          (0.27 + ((i * 53) % 73) / 100) +
          '"/>',
      ).join(""),
    };
    if (art[k])
      return (
        '<svg viewBox="0 0 360 106" fill="none" aria-hidden="true">' +
        art[k] +
        "</svg>"
      );
    const cases = {
      sound:
        "M8 52H22L30 18L36 85L43 11L50 95L59 19L67 71L75 42L85 49H98L109 27L118 84L128 12L138 96L147 15L156 94L164 19L171 66L182 45H200L214 18L226 94L238 14L251 88L266 21L274 72L283 38L292 51H355",
      line: "M35 62C40 5 80 3 135 30S230 6 289 20Q366 34 304 70C247 95 196 60 150 84S10 105 35 62Z",
      wing: "M20 92Q44 46 210 48 Q256 53 327 14 Q263 78 205 83 Q57 81 20 92Z",
      brake: "M14 14H105L151 86H189L245 26H347",
      delta:
        "M12 78L45 66L79 67L114 32L158 56L192 52L212 29L270 64L304 21L348 14",
      lift: "M10 28H86L107 91H192L217 24H344",
      fuel: "M22 26L78 24L142 49L167 43L201 58L262 54L341 87",
    };
    if (!cases[k])
      return (
        '<img src="../assets/evolution/studies/cards/' +
        k +
        '.webp" loading="lazy" decoding="async" fetchpriority="low" alt="" width="480" height="270">'
      );
    const d = cases[k],
      wing = k === "wing";
    return `<svg viewBox="0 0 360 106" aria-hidden="true"><g fill="none" stroke-width="3.5" stroke-linejoin="round"><path stroke="#ffbf62" transform="${wing ? "translate(2 -25) scale(.92 .94)" : "translate(3 33) scale(1 .61)"}" d="${d}"/><path stroke="#62e4fc" fill="${wing ? "#2f4957" : "none"}" d="${d}"/></g></svg>`;
  }
  for (const k of new Set(catalog.map((c) => c[1])))
    $("labKind").add(new Option(k, k));
  // Keep filters scoped to this history entry. A search never enters a URL.
  const saved = history.state?.labFilters;
  if (saved && typeof saved.text === "string") {
    if (catalog.some((row) => row[1] === saved.kind))
      $("labKind").value = saved.kind;
    $("lookFor").value = saved.text.slice(0, 64);
  }
  $("labKind").onchange = show;
  $("clearV").onclick = (event) => {
    $("labKind").value = "All";
    $("lookFor").value = "";
    show(event);
  };
  // Reuse the same nodes while filtering, keeping the decoded artwork.
  const cards = new Map();
  function show(event) {
    const kind = $("labKind").value;
    const term = $("lookFor").value.trim().toLowerCase();
    const hits = catalog.filter(
      (c) =>
        (kind === "All" || kind === c[1]) &&
        c.slice(0, 6).join(" ").toLowerCase().includes(term),
    );
    $("foundV").textContent =
      hits.length + " of " + catalog.length + " activities";
    if (event) {
      // Browsers may throttle history writes during rapid typing.
      try {
        history.replaceState(
          {
            ...history.state,
            labFilters: { kind, text: $("lookFor").value },
          },
          "",
        );
      } catch {
        // Filtering remains usable without history access.
      }
    }
    const fragment = document.createDocumentFragment();
    for (const [key, group, name, desc, img, mode, href] of hits) {
      if (!cards.has(key)) {
        const tpl = document.createElement("template");
        tpl.innerHTML = `<a class="experiment" href="${href || "?lab=" + key}"><div class="tileArt">${art(img)}</div><div><small>${group}</small><h3>${name} <svg width="19" height="19" viewBox="0 0 20 20" aria-hidden="true"><path d="M4 16 16 4M5 4h11v11" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round"/></svg></h3><p>${desc}</p><span class="evidence">${mode}</span></div></a>`;
        cards.set(key, tpl.content.firstElementChild);
      }
      fragment.append(cards.get(key));
    }
    $("shelf").replaceChildren(fragment);
    $("empty").textContent = hits.length
      ? ""
      : "No experiments match. Try another topic or choose All.";
  }
  $("lookFor").oninput = show;
  show();
  if (location.hash === "#choose") $("choose").scrollIntoView();
}

try {
  await load();
} catch {
  document.getElementById("lapTools").hidden = true;
  outlet.innerHTML =
    '<section class="vehicleDocs"><h1>Engineering Labs</h1><p role="alert">The experiment files could not load. Check your connection and try again.</p><button type="button">Retry</button> · <a href="./">All experiments</a> · <a href="../learn/">Read the guides</a></section>';
  outlet.querySelector("button").onclick = () => location.reload();
}
