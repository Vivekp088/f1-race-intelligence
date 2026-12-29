// Keep old bookmarks working. Only the chosen workspace loads its code and data.
const rev = new URL(import.meta.url).search,
  id = new URL(location.href).searchParams.get("lab");
const outlet = document.getElementById("startLab");
const garage = "../car/?car=2025&view=tunnel";
const catalog = [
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
    "Trace one sensor signal from a Suzuka lap to the garage.",
    "electronics",
    "Recorded + derived",
  ],
  [
    "OBS-02",
    "Inside the car",
    "Sensor alerts",
    "Add a fault to an archived copy. Can a trained detector catch it?",
    "alerts",
    "Derived + simulated",
  ],
  [
    "OBS-03",
    "Inside the car",
    "Packet detective",
    "Lose a few messages on the way to the garage. Can you still spot a fault?",
    "packets",
    "Recorded + simulated",
  ],
  [
    "AERO-02",
    "Aerodynamics",
    "Wind tunnel",
    "Move the probe behind a car to see how the wake spreads.",
    "aero",
    "3D · Simulated",
    garage + "&study=wake#benchCar",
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
    "AERO-03",
    "Aerodynamics",
    "Aero upgrades",
    "Compare extra drag with corner grip. Find the strongest trade-offs.",
    "polar",
    "Simulated",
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
    "DYN-02",
    "Vehicle dynamics",
    "Braking distance",
    "Find out how much sooner you need to brake on a faster straight.",
    "brakes",
    "Simulated",
  ],
  [
    "DYN-03",
    "Vehicle dynamics",
    "Tire grip",
    "Brake and turn together. See which combinations exceed one tire’s grip.",
    "grip",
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
    "Compare two drivers’ braking points and entry speeds.",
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
    "trend",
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
  [
    "TEL-07",
    "Telemetry",
    "Engine sound",
    "Read an engine sound as a picture. Find the shift and estimate RPM.",
    "sound",
    "Derived + estimated",
  ],
  [
    "SIM-03",
    "Race strategy",
    "Pit strategy",
    "Try one or two stops over 320 possible Bahrain races.",
    "stints",
    "Recorded + simulated",
  ],
  [
    "TEL-06",
    "Race strategy",
    "Qualifying traffic",
    "Find a gap in the queue before time runs out.",
    "traffic",
    "Estimated + simulated",
  ],
  [
    "DS-01",
    "Data science",
    "Points calculator",
    "Could the same results crown a different champion? Rewrite the scoring rules.",
    "score",
    "Recorded + simulated",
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
    "DS-03",
    "Data science",
    "Teammate pace",
    "Give teammates the same conditions. See which laps make a fair comparison.",
    "duel",
    "Recorded + derived",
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
    "DS-05",
    "Data science",
    "Data playground",
    "Ask a question about 93 Grands Prix. Build your own chart and take the data home.",
    "groups",
    "Recorded + derived",
  ],
  [
    "SIM-01",
    "Lap simulation",
    "Racing lines",
    "Compare four lines on the same track. Does the shortest path win?",
    "corner",
    "Simulated",
  ],
  [
    "SIM-02",
    "Lap simulation",
    "Lap time",
    "Find the point where you need to brake. Add grip or power and watch it move.",
    "pace",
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
    "boost",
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
    "PWR-04",
    "Powertrain",
    "Engine eras",
    "Compare 77 seasons. See how a V10 and a hybrid V6 make power.",
    "engine",
    "Recorded + simulated",
  ],
  [
    "THM-01",
    "Heat and structures",
    "Brake cooling",
    "Test cooling passages against a series of hot braking zones.",
    "heat",
    "Simulated",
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
    "beam",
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
];
// One question per starting point. Each mode retains its own URL and evidence.
const paths = [
  ["Compare laps", "Where did the second driver lose time?", "pace", ["TEL-01", "TEL-02", "TEL-03"]],
  ["Read a stint", "What else could explain a drop in pace?", "stints", ["TEL-04", "TEL-05", "DS-04"]],
  ["Test aerodynamics", "What changes when a wing opens?", "aero", ["AERO-02", "AERO-01", "AERO-03", "car"]],
  ["Balance the car", "Which tire runs out of grip first?", "arms", ["DYN-01", "DYN-03", "DYN-04"]],
  ["Stop and cool", "How do the brakes shed heat?", "brakes", ["DYN-02", "THM-01", "THM-02"]],
  ["Build a panel", "Can a lighter panel stay stiff enough?", "panel", ["STR-01", "STR-02"]],
  ["Manage energy", "Where should the driver spend stored energy?", "energy", ["PWR-01", "PWR-02"]],
  ["Understand the engine", "What changes when a driver shifts up?", "engine", ["PWR-03", "PWR-04", "TEL-07", "v6"]],
  ["Model a lap", "Is the shortest line always the quickest?", "corner", ["SIM-01", "SIM-02", "SIM-04"]],
  ["Plan the session", "When should the car leave the pits?", "traffic", ["TEL-06", "SIM-03"]],
  ["Investigate results", "How much does the scoring system matter?", "duel", ["DS-01", "DS-02", "DS-03", "DS-05"]],
  ["Follow a signal", "How do you tell a lost packet from a fault?", "electronics", ["OBS-01", "OBS-02", "OBS-03"]],
];
const byKey = new Map(catalog.map(row => [row[0],row]));
const urlFor = row => row[6] || "?lab=" + row[0];
const path = paths.find(row => row[3].includes(id));
function showModes(select) {
  const nav = document.createElement("nav");
  nav.id = "labModes";
  nav.setAttribute("aria-label", path[0]);
  const title = document.createElement("strong");
  title.textContent = path[0];
  nav.append(title);
  for (const key of path[3]) {
    const dest = byKey.get(key);
    const link = document.createElement("a");
    link.textContent = dest[2];
    link.href = urlFor(dest);
    link.dataset.mode = key;
    if (key === id) link.setAttribute("aria-current", "page");
    nav.append(link);
  }
  document.getElementById("experiments").after(nav);
  // Only the active experiment knows which fields have the same meaning.
  // Update link targets too so open-in-new-tab carries the same comparison.
  select.onchange = () => {
    const dest = byKey.get(select.value);
    const mode = [...nav.querySelectorAll("a")].find(a => a.dataset.mode === select.value);
    if (dest) location.assign(mode?.href || urlFor(dest));
  };
}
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
  showModes(select);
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
  const drag = (speed) => force({ ...base, speed }).drag;
  const scale = drag(50);
  const x = (speed) => 56 + 5.6 * speed;
  const y = (speed) => 170 - (132 * drag(speed)) / scale;
  const curve = Array.from({ length: 51 }, (_, v) => x(v) + " " + y(v).toFixed(2)).join(" L");
  outlet.innerHTML = `
 <header class="labsIntro">
 <div><h1>Engineering <span>Labs</span></h1>
 <p>Change a car setup and compare the results, or use recorded laps to see where a driver gained time.</p>
 <a href="#choose">Find an experiment</a></div>
 <section class="firstRun">
 <div class="illustrated">
 <svg id="dragCurve" viewBox="0 0 360 214" aria-hidden="true">
   <defs><linearGradient id="forceWash" x1="0" x2="0" y1="0" y2="1">
   <stop stop-color="#4acbff" stop-opacity=".4"/><stop offset="1" stop-color="#4acbff" stop-opacity=".02"/>
   </linearGradient></defs>
   <g fill="#d1e1f2">
     <text x="18" y="18" fill="#85e4ff">SIMULATED</text><text x="336" y="18" text-anchor="end">Drag (N)</text>
     <path d="M56 38H336M56 104H336M56 170H336" stroke="#8eaec4" stroke-opacity=".52" fill="none"/>
     <g text-anchor="end">
       <text x="48" y="43">${Math.round(scale)}</text>
       <text x="48" y="109">${Math.round(scale / 2)}</text>
       <text x="48" y="175">0</text>
     </g>
     <g text-anchor="middle">
       ${[0, 10, 20, 30, 40, 50].map((v) => '<text x="' + x(v) + '" y="189">' + v + '</text>').join("")}
       <text x="196" y="211">Air speed (m/s)</text>
     </g>
   </g>
   <path d="M${curve} L336 170 Z" fill="url(#forceWash)"/>
   <path d="M${curve}" stroke="#76e1ff" fill="none" stroke-width="3.5"/>
   <circle cx="${x(20)}" cy="${y(20)}" r="10" fill="#101825" stroke="#fff" stroke-width="2"/>
   <path id="dragGuide" fill="none" stroke="#ffbc55" stroke-width="1.5" stroke-dasharray="4 3"/>
   <circle id="dragPoint" r="6" fill="#ffbc55" stroke="#101825" stroke-width="2"/>
 </svg>
 </div>
 <div class="dial">
 <h2>Double the air speed</h2>
 <p>Move the slider from 20 to 40 m/s. Does drag double too?</p>
 <label>Air speed <output id="quickV" for="quick"></output><input type="range" id="quick" min="0" max="50" step="1" value="20"></label>
 <div class="forceRow">Drag <output id="quickF" for="quick"></output></div>
 <small class="gaugeKey"><i aria-hidden="true"></i> Reference at 20 m/s · <span id="quickRef"></span></small>
 <a href="${garage}&study=forces&from=quick#benchCar" id="intoRig">Run in the wind tunnel</a>
 </div></section></header>
 <div class="tryHead" id="choose"><h2>What would you like to test?</h2><span id="foundV" role="status"></span></div>
 <div id="domains"><label>Topic<select id="labKind"><option value="All">All topics</option><option value="List">Individual experiments</option></select></label>
 <label>Search Labs<input type="search" id="lookFor" maxlength="64" placeholder="Try grip, braking or sensors"></label>
 <button id="clearV">Clear filters</button></div>
 <details class="readingKey"><summary>How to read the data labels</summary><p>Recorded values come from past sessions. Derived results use math on those records. Estimates rely on assumptions. Simulations let you test a hypothetical car. Illustrations explain how components fit together.</p></details>
 <section id="shelf" aria-label="Available experiments"></section><p id="empty" role="status"></p>
 <details class="readingKey"><summary>Student notebooks</summary><p class="keyText"><a href="../assets/evolution/LICENSES.txt">Illustration credits</a> · <a href="project.ipynb" download>Lap analysis notebook ↓</a> · <a href="vehicle.ipynb" download>Vehicle notebook ↓</a> · <a href="circuit.ipynb" download>Simulation notebook ↓</a> · <a href="signals.ipynb" download>Sensor notebook ↓</a> · <a href="instruments.ipynb" download>Engines and signals ↓</a> · <a href="science.ipynb" download>Race data ↓</a> · <a href="podium.ipynb" download>Podium model ↓</a></p></details>`;
  const $ = (k) => document.getElementById(k);
  $("quickRef").textContent = Math.round(drag(20)) + " N";
  const change = () => {
    const v = $("quick").valueAsNumber;
    $("quickV").textContent = v + " m/s";
    $("quick").setAttribute("aria-valuetext", v + " meters per second");

    $("quickF").textContent =
      Math.round(drag(v)) + " N · " + ((v / 20) ** 2).toFixed(2) + "×";
    $("dragPoint").setAttribute("cx", x(v));
    $("dragPoint").setAttribute("cy", y(v));
    $("dragGuide").setAttribute("d", "M56 " + y(v) + "H" + x(v) + "V170");
    $("intoRig").href = garage + "&study=forces&speed=" + v + "#benchCar";
  };
  // The slider provides keyboard and touch access to exactly the same speeds.
  $("dragCurve").onclick = (event) => {
    const matrix = $("dragCurve").getScreenCTM();
    if (!matrix) return;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    $("quick").value = Math.round((point.x - x(0)) / (x(1) - x(0)));
    change();
    settle();
  };
  const settle = () => {
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
      $("quickF").animate?.([{transform:"translateY(.2em)"},{transform:"none"}],140);
  };
  $("quick").oninput = change;
  $("quick").onchange = settle;
  change();
  function art(k) {
    const art = {
      whole:
        '<g stroke-width="3" stroke-linejoin="round"><path fill="#778ba0" d="M31 11H53V95H31ZM297 20H328V86H297Z"/>' +
        '<path d="M85 19L130 53L85 87V19M280 17L235 53L280 89V17" stroke="#abc1db"/>' +
        '<path d="M32 50L148 38Q153 15 187 16L267 42L317 47V59L267 64L187 90Q153 91 148 68L32 56Z" fill="#ff9432"/>' +
        '<path d="M155 34L209 33L273 53L209 73H155Z" fill="#162b41"/><path d="M177 53H282" stroke="#ff9432" stroke-width="9"/>' +
        '<g stroke="#9cb2c8" fill="#0f1826"><rect x="67" y="5" width="38" height="21" rx="6"/><rect x="67" y="80" width="38" height="21" rx="6"/><rect x="261" y="5" width="42" height="23" rx="6"/><rect x="261" y="78" width="42" height="23" rx="6"/></g>' +
        '<ellipse cx="161" cy="53" rx="20" ry="13" fill="#102136" stroke="#7fe1f7"/></g>',
      alerts:
        '<path d="M10 67H350" stroke="#8fa1b8" stroke-dasharray="8 8"/><path d="M10 77L43 58L78 76L110 53L137 77L164 65L184 69L202 12L224 76L267 54L295 75L350 57" stroke="#66e2ff"/><circle cx="202" cy="12" r="10" fill="#ffbe61"/>',
      packets:
        '<path d="M20 26H340M20 82H100M172 82H300" stroke="#66e2ff" stroke-width="22" stroke-dasharray="31 10"/><path d="M103 82H166" stroke="#ffbe61" stroke-dasharray="10 9"/>',
      corner:
        '<path d="M5 78Q113 85 167 43T350 47" stroke="#354b62" stroke-width="56"/><path d="M4 58C174 108 113 -18 350 52" stroke="#66e2ff"/><path d="M5 92C155 87 170 -5 350 31" stroke="#ffbe61"/>',
      pace:
        '<path d="M10 18L59 7L84 89L105 92Q170 20 257 14L281 78Q318 23 350 15" stroke="#66e2ff"/><path d="M59 94V7 M257 94V15" stroke="#ffbe61" stroke-dasharray="6 7"/>',
      stints:
        '<g stroke-width="19"><path d="M15 20H115M15 54H160M15 88H205" stroke="#ffbe61"/><path d="M127 20H345M172 54H345M217 88H345" stroke="#66e2ff"/></g>',
      traffic:
        '<path d="M32 18h150M68 51h150M160 84h150" stroke="#66e2ff" stroke-width="14"/><path d="M181 18h16M218 51h16M309 84h16" stroke="#ffbe61" stroke-width="14"/>',
      heat:
        '<path d="M8 95Q56 9 71 9Q108 70 138 77Q177 3 191 3Q220 59 250 67Q290 14 305 14Q333 69 352 73" stroke="#ffbe61"/><path d="M8 95Q56 31 71 31Q88 87 138 91Q177 22 191 22Q213 88 250 90Q290 32 305 32Q322 87 352 91" stroke="#66e2ff"/>',
      grip:
        '<ellipse cx="180" cy="53" rx="80" ry="48" stroke="#66e2ff"/><path d="M180 0V106M73 53H287" stroke="#71869b" stroke-width="3"/><path d="M180 53L233 24" stroke="#ffbe61"/><circle cx="233" cy="24" r="8" fill="#ffbe61"/>',
      boost:
        '<path d="M14 91H37V33H93V91H164V7H211V91H266V52H330V91H350" stroke="#66e2ff"/><path d="M14 12H37L93 32H164L211 64H266L330 80H350" stroke="#ffbe61"/>',
      beam:
        '<path d="M20 32H340" stroke="#90a5ba" stroke-dasharray="9 9"/><path d="M20 32Q180 122 340 32" stroke="#66e2ff" stroke-width="10"/><path d="M180 0V59M164 43L180 59L196 43M27 49L10 79H44ZM333 49L316 79H350Z" stroke="#ffbe61"/>',
      polar:
        '<path d="M26 98Q45 14 331 10" stroke="#66e2ff"/><path d="M65 68h1M123 80h1M209 61h1M241 29h1M292 69h1M104 39h1M161 29h1" stroke="#ffbe61" stroke-width="14" stroke-linecap="round"/>',
      trend:
        '<path d="M24 89L336 19" stroke="#ffbe61"/><path d="M35 93h1M66 68h1M104 70h1M132 48h1M161 68h1M192 32h1M226 55h1M272 27h1M314 34h1" stroke="#66e2ff" stroke-width="14" stroke-linecap="round"/>',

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
        '<svg viewBox="-4 -6 368 118" fill="none" stroke-width="6" aria-hidden="true">' +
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
        '.webp?v=2" loading="lazy" decoding="async" fetchpriority="low" alt="" width="480" height="270">'
      );
    const d = cases[k],
      wing = k === "wing";
    return `<svg viewBox="-4 -6 368 118" aria-hidden="true"><g fill="none" stroke-width="3.5" stroke-linejoin="round"><path stroke="#ffbf62" transform="${wing ? "translate(2 -25) scale(.92 .94)" : "translate(3 33) scale(1 .61)"}" d="${d}"/><path stroke="#62e4fc" fill="${wing ? "#2f4957" : "none"}" d="${d}"/></g></svg>`;
  }
  for (const k of new Set(catalog.map((c) => c[1])))
    $("labKind").add(new Option(k, k));
  // Keep filters scoped to this history entry. A search never enters a URL.
  const saved = history.state?.labFilters;
  if (saved && typeof saved.text === "string") {
    if (saved.kind === "List" || catalog.some((row) => row[1] === saved.kind))
      $("labKind").value = saved.kind;
    $("lookFor").value = saved.text.slice(0, 64);
  }
  $("labKind").onchange = show;
  $("clearV").onclick = (event) => {
    $("labKind").value = "All";
    $("lookFor").value = "";
    show(event);
  };
  const aliases = {
    "TEL-01": "where did i lose time where was i faster lost pace",
    "TEL-02": "where did i lose time late braking",
    "TEL-03": "where did i lose time lifting off",
    "TEL-04": "why did my tires slow down",
    "SIM-02": "how fast is a lap",
    "AERO-01": "wing flap",
    "OBS-02": "anomaly isolation forest",
    "TEL-07": "audio pitch",
    "THM-01": "brake temperature",
    "DS-02": "machine learning classification",
    "DYN-03": "friction ellipse",
    "PWR-01": "SOC ERS recovery",
    "SIM-03": "Monte Carlo pitstop",
    "STR-01": "fiber finite element FEA",
  };
  const normalize = (s) => s.toLowerCase().replace(/\btyre/g, "tire")
    .replace(/[^a-z0-9]+/g, " ").trim();
  const search = new Map(catalog.map(row => [
    row[0], normalize(row.slice(0, 6).join(" ") + " " + (aliases[row[0]] || "")),
  ]));
  // Reuse the same nodes while filtering, keeping the decoded artwork.
  const cards = new Map();
  // Directory illustrations are separate from the signal plots used for individual results.
  function cover(key) {
    const src = ["pace","stints","panel","corner","traffic","duel"].includes(key)
      ? "cover-" + key + ".webp"
      : "../assets/evolution/studies/cards/" + key + ".webp?v=2";
    return '<img width="480" height="270" loading="lazy" decoding="async" alt="" src="' + src + '">';
  }
  function pathways() {
    const collection = document.createDocumentFragment();
    for (const [label, prompt, illustration, keys] of paths) {
      const section = document.createElement("section");
      section.className = "task";
      // Only local constants select a diagram. Search terms never enter HTML.
      section.innerHTML = '<div class="tileArt">' + cover(illustration) +
        '</div><div><h3></h3><p></p></div><div class="modeList"></div>';
      section.querySelector("h3").textContent = label;
      section.querySelector("p").textContent = prompt;
      const box = section.querySelector(".modeList");
      for (const key of keys) {
        const row = byKey.get(key);
        const link = document.createElement("a");
        link.className = "experiment";
        link.href = urlFor(row);
        link.title = row[3];
        link.dataset.entry = key;
        const name = document.createElement("span");
        name.textContent = row[2];
        const evidence = document.createElement("span");
        evidence.className = "evidence";
        evidence.textContent = row[5];
        link.append(name, evidence);
        box.append(link);
      }
      collection.append(section);
    }
    return collection;
  }
  let home;
  function show(event) {
    const kind = $("labKind").value;
    const query = normalize($("lookFor").value);
    const terms = query.split(" ");
    const code = /^([a-z]+) ?(\d{2})$/.exec(query);
    const target = code && code[1].toUpperCase() + "-" + code[2];
    const hits = catalog.filter(
      (c) =>
        (kind === "All" || kind === "List" || kind === c[1]) &&
        (target ? c[0] === target : terms.every(term => search.get(c[0]).includes(term)) || paths.some(([label,,,keys]) => normalize(label) === query && keys.includes(c[0]))),
    );
    const labs = hits.filter(([key]) => /^[A-Z]+-\d{2}$/.test(key)).length;
    const views = hits.length - labs;
    $("foundV").textContent = [
      labs && (labs === 1 ? "1 lab" : labs + " labs"),
      views && (views === 1 ? "1 car view" : views + " car views"),
    ].filter(Boolean).join(" · ");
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
    // Filtering shows individual experiments. Reuse the original diagrams when cleared.
    const shelf = $("shelf");
    const grouped = kind === "All" && !query;
    if (shelf.classList.contains("pathways")) home.append(...shelf.children);
    shelf.classList.toggle("pathways", grouped);
    if (grouped) {
      home ??= pathways();
      shelf.replaceChildren(home);
      $("empty").textContent = "";
      return;
    }
    const fragment = document.createDocumentFragment();
    let section;
    for (const [key, group, name, desc, img, mode, href] of hits) {
      if (section?.firstChild.textContent !== group) {
        section = document.createElement("section");
        const title = document.createElement("h3");
        title.textContent = group;
        section.append(title);
        fragment.append(section);
      }
      if (!cards.has(key)) {
        const tpl = document.createElement("template");
        tpl.innerHTML = `<a class="experiment" href="${href || "?lab=" + key}"><div class="tileArt">${art(img)}</div><div><h4>${name}</h4><span class="evidence">${mode}</span></div><p>${desc}</p></a>`;
        cards.set(key, tpl.content.firstElementChild);
      }
      section.append(cards.get(key));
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
