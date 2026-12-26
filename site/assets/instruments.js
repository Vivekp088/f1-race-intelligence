// Read-only dashboard for recorded car samples. Keep unavailable channels distinct from zero.
(function (root) {
  "use strict";
  const valid = (v, high) => Number.isFinite(v) && v >= 0 && v <= high ? v : null;
  function drs(code) {
    if ([10, 12, 14].includes(code)) return "Open";
    if (code === 8) return "Eligible";
    if (code === 0 || code === 1) return "Closed";
    return "—";
  }

  function reading(sample, year) {
    const s = sample || {};
    const brake = s.brake;
    return {
      speed: valid(s.speed, 450),
      gear: Number.isInteger(s.n_gear) ? valid(s.n_gear, 8) : null,
      rpm: valid(s.rpm, 15000),
      throttle: valid(s.throttle, 100),
      brake: brake === true || brake === 1 || brake === 100 ? "On"
        : brake === false || brake === 0 ? "Off" : "—",
      drs: year < 2026 ? drs(s.drs) : null,
    };
  }

  function create(host, {driver, year, splits, rpm = true}) {
    const card = document.createElement("section");
    card.className = "ri-dash";
    card.setAttribute("aria-label", driver + " telemetry");
    // Only static markup belongs here. Driver and timing fields use textContent.
    card.innerHTML = '<div class="ri-dash-head"><b></b><div class="ri-rpm"><div class="ri-strip" aria-hidden="true"></div><span></span></div></div>' +
      '<div class="ri-dash-body">' +
      '<div class="ri-speed"><svg viewBox="0 0 110 94" aria-hidden="true">' +
      '<path d="M19 82 A47 47 0 1 1 91 82" pathLength="100"/>' +
      '<path class="ri-needle" d="M19 82 A47 47 0 1 1 91 82" pathLength="100" stroke-dasharray="0 100"/></svg>' +
      '<div><strong></strong><span>km/h</span></div></div>' +
      '<div class="ri-gear"><strong></strong><span>Gear</span></div>' +
      '<div class="ri-inputs"><div>Throttle <b></b></div><div class="ri-strip" aria-hidden="true"></div>' +
      '<div>Brake <b></b></div><div class="ri-stop" aria-hidden="true"></div></div></div>' +
      '<div class="ri-actuator"><span></span><b></b></div><div class="ri-sectors"></div>';
    const get = selector => card.querySelector(selector);
    get(".ri-dash-head b").textContent = driver;
    const rev = get(".ri-rpm"), tach = get(".ri-rpm .ri-strip"), revs = get(".ri-rpm span");
    rev.hidden = !rpm;
    const speed = get(".ri-speed strong"), arc = get(".ri-needle"), gear = get(".ri-gear strong");
    const [throttle, brake] = card.querySelectorAll(".ri-inputs b");
    const gas = get(".ri-inputs .ri-strip"), stop = get(".ri-stop");
    const actuator = get(".ri-actuator b");
    get(".ri-actuator span").textContent = year < 2026 ? "DRS" : "Energy deployment";
    if (year >= 2026) actuator.textContent = "Not recorded";
    const caveat = "The feed reports braking and full throttle together. Treat the brake signal with caution.";

    const cells = [0, 1, 2].map(i => {
      const cell = document.createElement("span");
      const seconds = splits?.[i];
      cell.textContent = "S" + (i + 1) + "  " + (Number.isFinite(seconds) && seconds > 0 ? seconds.toFixed(3) : "—");
      get(".ri-sectors").append(cell);
      return cell;
    });
    get(".ri-sectors").setAttribute("aria-label", "Recorded sector times in seconds");
    host.append(card);
    let previous, lastSector = -1;
    return function update(sample, sector, state) {
      if (sector !== lastSector) {
        cells.forEach((el, i) => el.classList.toggle("ri-current", i === sector));
        lastSector = sector;
      }
      if (sample === previous && previous != null) return;
      previous = sample;
      const v = reading(sample, year);
      speed.textContent = v.speed == null ? (state === "Finish" ? "FIN" : "—") : Math.round(v.speed);
      arc.setAttribute("stroke-dasharray", (v.speed || 0) / 4.5 + " 100");
      gear.textContent = v.gear === 0 ? "N" : v.gear ?? "—";
      if (rpm) {
        revs.textContent = (v.rpm ?? "—") + " rpm";
        tach.style.setProperty("--fill", (v.rpm || 0) / 150 + "%");
      }
      throttle.textContent = v.throttle == null ? "—" : v.throttle + "%";
      gas.style.setProperty("--fill", (v.throttle || 0) + "%");
      const conflict = v.brake === "On" && v.throttle === 100;
      if (conflict) brake.title = caveat;
      else brake.removeAttribute("title");
      brake.textContent = conflict ? "On*" : v.brake;
      stop.classList.toggle("ri-lit", v.brake === "On");
      if (year < 2026) {
        actuator.textContent = v.drs;
        actuator.classList.toggle("ri-open", v.drs === "Open");
      }
    };
  }
  function channelValue(sample, key, year) {
    const v = reading(sample, year);
    if (key === "n_gear") return v.gear;
    if (key === "brake") return v.brake === "—" ? null : Number(v.brake === "On");
    if (key === "drs") return !v.drs || v.drs === "—" ? null : Number(v.drs === "Open");
    return v[key];
  }
  const api = {create, reading, channelValue, drs};
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.RaceInstruments = api;
})(globalThis);
