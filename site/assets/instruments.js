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

  // Centered speed difference over the adjacent recorded samples. No lateral
  // acceleration or accelerometer data is implied. Never cross a missing sample.
  function longitudinalG(rows, index) {
    const points = [rows[index - 1], rows[index], rows[index + 1]];
    if (!points.every(p => p && Number.isFinite(p.t) && valid(p.speed, 450) !== null))
      return null;
    const [a, b, c] = points;
    for (const dt of [b.t - a.t, c.t - b.t])
      if (dt <= 0 || dt > 1) return null;
    if (c.t - a.t < 0.15) return null;
    return (c.speed - a.speed) / (3.6 * (c.t - a.t) * 9.80665);
  }

  function tireAt(stints, number, lap) {
    if (number == null || !Number.isInteger(lap) || lap < 1) return null;
    const matches = (stints || []).filter(s => s.driver_number === number &&
      Number.isInteger(s.lap_start) && Number.isInteger(s.lap_end) &&
      s.lap_start > 0 && s.lap_start <= lap && lap <= s.lap_end);
    if (matches.length !== 1) return null;
    const {compound, lap_start} = matches[0];
    if (!["SOFT", "MEDIUM", "HARD", "INTERMEDIATE", "WET"].includes(compound)) return null;
    return {compound, stintLap: lap - lap_start + 1};
  }

  // The DOM always contains the current sample. Roll only changed digits,
  // with no interpolation across gaps or units, and no animation per frame.
  function dialReading(node, next, roll) {
    const text=String(next);
    if (node.dataset.value === text) return;
    const last=node.dataset.value;
    node.dataset.value=text;
    if (!last || last.length!==text.length || !roll || !/^\d/.test(last) || !/^\d/.test(text)) {
      node.textContent=text;
      return;
    }
    if (node.childElementCount!==text.length) {
      node.replaceChildren(...Array.from(text,char=>{
        const digit=document.createElement("i");
        digit.textContent=char;
        return digit;
      }));
    }
    for (let i=0;i<text.length;i++) {
      if (text[i]===last[i] || !/\d/.test(text[i])) continue;
      const digit=node.children[i];
      digit.textContent=text[i];
      digit.getAnimations?.().forEach(a=>a.cancel());
      const up=parseFloat(text)>parseFloat(last);
      digit.animate?.([{transform:up?"translateY(.24em)":"translateY(-.24em)"},{transform:"none"}],
        {duration:95,easing:"ease-out"});
    }
  }
  // Use a fixed scale across drivers. Updating the number as one text node
  // avoids restarting a separate animation for each digit at every sample.
  const revFormat = new Intl.NumberFormat("en-US", {maximumFractionDigits: 0});
  function tachometer(host) {
    const strip = host.querySelector(".ri-strip");
    const number = host.querySelector("span");
    let previous;
    return raw => {
      const value = valid(raw, 15000);
      const rpm = value == null ? null : Math.round(value);
      if (previous === rpm) return;
      previous = rpm;
      number.textContent = (rpm == null ? "—" : revFormat.format(rpm)) + " RPM";
      strip.style.setProperty("--fill", (rpm || 0) / 150 + "%");
    };
  }

  function create(host, {driver, year, splits, rpm = true, tire = null, rollSpeed = true}) {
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
      '<div class="ri-motion"><div>Tire <b class="ri-tire"></b></div>' +
      '<div>Longitudinal G · est. <b class="ri-force"></b></div></div>' +
      '<div class="ri-actuator"><span></span><b></b></div><div class="ri-sectors"></div>';
    const get = selector => card.querySelector(selector);
    get(".ri-dash-head b").textContent = driver;
    const rev = get(".ri-rpm"), updateRPM = tachometer(rev);
    rev.hidden = !rpm;
    const speed = get(".ri-speed strong"), arc = get(".ri-needle"), gear = get(".ri-gear strong");
    const [throttle, brake] = card.querySelectorAll(".ri-inputs b");
    const gas = get(".ri-inputs .ri-strip"), stop = get(".ri-stop");
    const tireLabel = get(".ri-tire"), gLabel = get(".ri-force");
    if (tire) {
      tireLabel.dataset.compound = tire.compound;
      tireLabel.textContent = tire.compound[0] + tire.compound.slice(1).toLowerCase() +
        " · stint lap " + tire.stintLap;
    } else tireLabel.textContent = "Unavailable";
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
    const motion = root.matchMedia?.("(prefers-reduced-motion: reduce)");
    const unit = get(".ri-speed span");
    let previous, lastSector = -1;
    return function update(sample, sector, state, g) {
      if (sector !== lastSector) {
        cells.forEach((el, i) => el.classList.toggle("ri-current", i === sector));
        lastSector = sector;
      }
      const labelUnit = root.RaceUnits?.speedLabel() || "km/h";
      const measuredG = sample && Number.isFinite(g)
        ? (g >= 0.05 ? "+" : "") + (Math.abs(g) < 0.05 ? 0 : g).toFixed(1) + " g" : "—";
      if(gLabel.textContent!==measuredG)gLabel.textContent=measuredG;
      if (sample === previous && previous != null && unit.textContent === labelUnit) return;
      previous = sample;
      const v = reading(sample, year);
      if (unit.textContent!==labelUnit) delete speed.dataset.value;
      unit.textContent = labelUnit;
      dialReading(speed,v.speed == null ? (state === "Finish" ? "FIN" : "—") :
        Math.round(root.RaceUnits?.speed(v.speed) ?? v.speed),rollSpeed && !motion?.matches);
      arc.setAttribute("stroke-dasharray", (v.speed || 0) / 4.5 + " 100");
      gear.textContent = v.gear === 0 ? "N" : v.gear ?? "—";
      if (rpm) updateRPM(v.rpm);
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
  // A local CSV is deliberately strict. Do not associate a file with a
  // different session, driver or lap, or silently substitute an estimate.
  function sensorTrace(text, session, cars) {
    const lines=text.trim().split(/\r?\n/);
    if(lines.shift()!=="session,driver,lap,t_s,longitudinal_g,lateral_g" || lines.length<2 || lines.length>60000)
      throw Error("Use the exact CSV header and between 2 and 60,000 samples.");
    const code=lines[0].split(",")[1];
    const car=cars.find(c=>c.code===code);
    if(!car)throw Error("Load the driver in this file first.");
    if (!Number.isFinite(car.duration) || car.duration <= 0)
      throw Error("Load a lap with a valid lap duration before importing sensor data.");
    let last=-1;
    const rows=lines.map(line=>{
      const [id,driver,lap,...fields]=line.split(",");
      if(id!==String(session)||driver!==code||lap!==String(car.single.n))
        throw Error("Each row must match one loaded driver, session and lap.");
      const [t,longG,latG]=fields.map(Number);
      if(fields.length!==3 || fields.some(s=>!/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(s)) ||
          t<0 || t<=last || t>car.duration || Math.abs(longG)>10 || Math.abs(latG)>10)
        throw Error("Expect increasing lap seconds and readings within ±10 g.");
      last=t;
      return {t,longG,latG};
    });
    let gaps = 0;
    for (let i = 1; i < rows.length; i++)
      if (rows[i].t - rows[i-1].t > 1) gaps++;
    return {car,rows,gaps};
  }

  // The chart breaks at gaps over one second. Never hold a value across a break.
  function sensorAt(rows, t) {
    if (!Number.isFinite(t)) return null;
    let lo = 0, hi = rows.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (rows[mid].t <= t) lo = mid + 1;
      else hi = mid;
    }
    const previous = rows[lo-1], next = rows[lo];
    if (!previous) return null;
    if (t === previous.t) return previous;
    return next && next.t - previous.t <= 1 ? previous : null;
  }
  const api = {tachometer, sensorAt,sensorTrace,longitudinalG, tireAt, create, reading, channelValue, drs};
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.RaceInstruments = api;
})(globalThis);
