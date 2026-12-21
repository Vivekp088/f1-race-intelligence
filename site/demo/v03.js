/* v0.3 historical showcase. Pure computations plus progressive browser enhancements.
   No external scripts, account identifiers, synthetic laps, or inferred GPS. */
(function (root) {
  "use strict";
  const STORAGE_PREFIX = "f1ri-demo-v03-";
  const number = x => x === null || x === undefined || x === "" || typeof x === "boolean"
    ? null : (Number.isFinite(Number(x)) ? Number(x) : null);
  const median = values => {
    const sorted = values.filter(Number.isFinite).slice().sort((a, b) => a - b);
    if (!sorted.length) return null;
    const m = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[m] : (sorted[m - 1] + sorted[m]) / 2;
  };
  const stdev = values => {
    const a = values.filter(Number.isFinite);
    if (a.length < 2) return null;
    const mean = a.reduce((x, y) => x + y, 0) / a.length;
    return Math.sqrt(a.reduce((x, y) => x + (y - mean) ** 2, 0) / (a.length - 1));
  };
  const fmt = n => Number.isFinite(n) ? n.toFixed(3) + " s" : "Unavailable";
  const clock = n => Number.isFinite(n) ? Math.floor(n / 60) + ":" + (n % 60).toFixed(3).padStart(6, "0") : "—";
  const flagged = event => /YELLOW|RED FLAG|SAFETY CAR|VSC|SC DEPLOYED/i.test(String(event.message || ""));
  function cleanLaps(laps, events) {
    const groups = new Map();
    for (const lap of laps) {
      if (!groups.has(lap.driver)) groups.set(lap.driver, []);
      groups.get(lap.driver).push(lap.seconds);
    }
    const medians = new Map([...groups].map(([driver, vals]) => [driver, median(vals)]));
    const flaggedLaps = new Set((events || []).filter(flagged)
      .map(x => number(x.lap_number)).filter(x => Number.isInteger(x) && x > 0));
    return laps.map(lap => {
      const reason = lap.pitOut ? "Pit-out lap"
        : lap.seconds > medians.get(lap.driver) * 1.15 ? "Long lap (>115% of driver median)"
        : flaggedLaps.has(lap.lap) ? "Flagged lap (published race-control lap)" : "";
      return Object.assign({}, lap, {clean: !reason, excluded: reason});
    });
  }
  function paceSummary(laps, events, codes) {
    const clean = cleanLaps(laps, events).filter(x => x.clean && (!codes || codes.includes(x.driver)));
    return [...new Set(clean.map(x => x.driver))].sort().map(driver => {
      const lapsFor = clean.filter(x => x.driver === driver);
      return {driver, count: lapsFor.length,
        median: median(lapsFor.map(x => x.seconds)),
        fastest: Math.min(...lapsFor.map(x => x.seconds)),
        sd: stdev(lapsFor.map(x => x.seconds))};
    }).sort((a, b) => a.median - b.median);
  }
  function sectorSummary(laps, events, codes) {
    const clean = cleanLaps(laps, events).filter(x => x.clean && (!codes || codes.includes(x.driver)));
    return [...new Set(clean.map(x => x.driver))].sort().map(driver => {
      const rows = clean.filter(x => x.driver === driver);
      return {driver, s1: median(rows.map(x => x.s1)), s2: median(rows.map(x => x.s2)),
        s3: median(rows.map(x => x.s3)), trap: median(rows.map(x => x.trap))};
    });
  }
  function normalizedStints(raw, drivers) {
    const lookup = new Map(drivers.map(d => [d.number, d.code]));
    return raw.map(item => {
      const driver = lookup.get(number(item.driver_number));
      const start = number(item.lap_start), end = number(item.lap_end);
      if (!driver || !Number.isInteger(start) || start < 1 || start > 200) return null;
      return {driver, start, end: Number.isInteger(end) && end >= start && end <= 200 ? end : null,
        compound: /^[A-Z_]{2,20}$/.test(String(item.compound || "").toUpperCase())
          ? String(item.compound).toUpperCase() : "UNKNOWN"};
    }).filter(Boolean).sort((a, b) => a.start - b.start);
  }
  function stintPace(laps, events, stints, codes) {
    const clean = cleanLaps(laps, events).filter(x => x.clean);
    return stints.filter(s => !codes || codes.includes(s.driver)).map(s => {
      const rows = clean.filter(x => x.driver === s.driver && x.lap >= s.start
        && x.lap <= (s.end || 200)).map(x => ({age: x.lap - s.start + 1, seconds: x.seconds}));
      const xs = rows.map(x => x.age), ys = rows.map(x => x.seconds);
      let slope = null;
      if (rows.length >= 5 && new Set(xs).size >= 3) {
        const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
        const my = ys.reduce((a, b) => a + b, 0) / ys.length;
        const denom = xs.reduce((a, b) => a + (b - mx) ** 2, 0);
        if (denom > 0) slope = rows.reduce((a, b) => a + (b.age - mx) * (b.seconds - my), 0) / denom;
      }
      return {driver: s.driver, compound: s.compound, start: s.start, end: s.end,
        count: rows.length, median: median(ys), slope, rows};
    });
  }
  function storyRows(state) {
    const lookup = new Map(state.drivers.map(d => [d.number, d.code]));
    const rows = [];
    for (const event of (state.events || [])) {
      if (!event.message || !Number.isFinite(Date.parse(event.date || ""))) continue;
      const lap = number(event.lap_number);
      rows.push({lap: Number.isInteger(lap) && lap > 0 && lap <= 200 ? lap : null,
        date: event.date, type: /PENALT|INVESTIGAT/i.test(event.message) ? "Investigation / penalty" :
          flagged(event) ? "Flags / control" : "Race control",
        description: String(event.message).slice(0, 350), source: "OpenF1 race-control message"});
    }
    for (const pit of (state.pits || [])) {
      const driver = lookup.get(number(pit.driver_number));
      const lap = number(pit.lap_number);
      const duration = number(pit.pit_duration);
      if (!driver || !Number.isInteger(lap) || lap < 1 || lap > 200) continue;
      const date = pit.date && Number.isFinite(Date.parse(pit.date)) ? pit.date : null;
      rows.push({lap, date, type: "Pit entry",
        description: driver + " pit entry" + (duration !== null && duration > 0 ? " · published pit duration " + duration.toFixed(2) + " s" : ""),
        source: "OpenF1 pit record"});
    }
    const stints = normalizedStints(state.stints || [], state.drivers);
    for (const s of stints.filter(x => x.start > 1)) {
      rows.push({lap: s.start, date: null, type: "Stint transition",
        description: s.driver + " began a " + s.compound + " stint",
        source: "Inferred from stint boundary; not a timed pit stop"});
    }
    return rows.sort((a, b) => (a.lap ?? 999) - (b.lap ?? 999)
      || String(a.date || "").localeCompare(String(b.date || "")));
  }
  function csv(rows, headers) {
    const safe = value => {
      let str = value === null || value === undefined ? "" : String(value);
      if (/^[\s]*[=+\-@]/.test(str)) str = "'" + str;
      return '"' + str.replace(/"/g, '""') + '"';
    };
    return [headers.map(safe).join(","), ...rows.map(row => headers.map(k => safe(row[k])).join(","))].join("\r\n") + "\r\n";
  }
  // A successful empty response is different from a failed or deferred request.
  function coverage(state) {
    const pending = state.detailsLoaded === false;
    const feed = (label, rows) => state.warnings.includes(label + " unavailable")
      ? "Unavailable" : pending && !rows.length ? "Not loaded" : String(rows.length);
    const control = feed("Race control", state.events);
    const pits = feed("Pit records", state.pits);
    const stints = feed("Stints", state.stints);
    const provisional = !(Number(control) > 0);
    const reason = control === "0" ? "no messages returned" : control.toLowerCase();
    const screening = provisional ? "Provisional · Race control: " + reason
      : "Screened against published lap flags";
    const eventCount = pending ? "Not loaded"
      : [control,pits].every(n => Number.isFinite(Number(n))) ? String(+control + +pits)
      : control === pits ? "Unavailable" : "Partial";
    return {screening, provisional, control, pits, stints, eventCount};
  }
  function provenance(state) {
    const c = coverage(state);
    return {
      sessionKey: state.session.session_key,
      lapSource: state.lapSource || "OpenF1",
      screening: c.screening,
      raceControl: c.control, pitRecords: c.pits, stintRecords: c.stints,
      stintSource: state.stintSource || c.stints,
      transitions: "Inferred from stint boundaries"
    };
  }
  // The pure transformations are tested under Node without DOM or network.
  const api = {coverage, provenance, median, stdev, cleanLaps, paceSummary, sectorSummary, normalizedStints, stintPace, storyRows, csv};
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof document === "undefined") return;
  const $ = id => document.getElementById(id);
  const dom = (tag, value) => {
    const n = document.createElement(tag);
    n.textContent = value === null || value === undefined ? "—" : String(value);
    return n;
  };
  const formatTime = iso => iso && Number.isFinite(Date.parse(iso))
    ? new Date(iso).toLocaleString() : "No event timestamp";
  function table(id, rows, columns) {
    const body = $(id);
    if (!body) return;
    body.replaceChildren();
    for (const item of rows) {
      const tr = document.createElement("tr");
      for (const col of columns) tr.append(dom("td", col(item)));
      body.append(tr);
    }
  }
  function read(key, fallback) {
    try { const v = JSON.parse(localStorage.getItem(STORAGE_PREFIX + key)); return v ?? fallback; }
    catch (_) { return fallback; }
  }
  function write(key, value) {
    try { localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(value)); return true; }
    catch (_) { return false; }
  }
  function recordRace(value) {
    const recent = read("recent", []);
    const safe = Array.isArray(recent) ? recent.filter(x => typeof x === "string") : [];
    write("recent", [value, ...safe.filter(x => x !== value)].slice(0, 5));
    renderRecent();
  }
  function renderRecent() {
    const recent = read("recent", []);
    const labels = new Map([...$("race-select").options].map(x => [x.value, x.textContent]));
    const select = $("recent-select");
    select.replaceChildren(dom("option", "Recent races (this device)"));
    select.firstChild.value = "";
    if (Array.isArray(recent)) for (const race of [...new Set(recent)].filter(x => labels.has(x)).slice(0, 5)) {
      const option = dom("option", labels.get(race));
      option.value = race;
      select.append(option);
    }
  }
  function renderFavorites(codes) {
    const saved = read("favorites", []);
    const favorites = Array.isArray(saved) ? saved.filter(x => codes.includes(x)) : [];
    const first = $("driver-first").value;
    const favorite = favorites.includes(first);
    $("favorite-driver").textContent = (favorite ? "★ " : "☆ ") + (favorite ? "Remove " : "Save ") + first + " favorite";
    $("favorite-status").textContent = favorites.length
      ? "Saved on this device: " + favorites.join(", ")
      : "No favorites yet. Favorites are stored on this device only.";
  }
  function shareUrl() {
    const url = new URL(location.href);
    url.searchParams.delete("year");
    url.searchParams.delete("country");
    url.searchParams.set("race", current?.raceValue || $("race-select").value);
    url.searchParams.set("open", "1");
    const lap = number($("moment-lap")?.value);
    if (Number.isInteger(lap) && lap >= 1 && lap <= 200) url.searchParams.set("lap", String(lap));
    else url.searchParams.delete("lap");
    url.hash = "";
    if ($("driver-first").value && $("driver-second").value) {
      url.searchParams.set("drivers", $("driver-first").value + "," + $("driver-second").value);
    } else url.searchParams.delete("drivers");
    $("share-url").value = url.toString();
    return url.toString();
  }
  function download(text, filename, type) {
    const blob = new Blob([text], {type});
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.append(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }
  function tyreChart(stints) {
    const chart = $("tyre-chart");
    chart.replaceChildren();
    const lines = stints.filter(s => s.rows.length >= 2).slice(0, 4);
    const ns = "http://www.w3.org/2000/svg";
    const make = (name, attrs, label) => {
      const node = document.createElementNS(ns, name);
      for (const [key, value] of Object.entries(attrs || {})) node.setAttribute(key, String(value));
      if (label) node.textContent = label;
      chart.append(node);
      return node;
    };
    if (!lines.length) {
      make("text", {x:290,y:90,fill:"#aab9c9","text-anchor":"middle","font-size":13},
        "No comparable multi-lap stint data available");
      chart.setAttribute("aria-label", "No multi-lap tyre stint data is available");
      return;
    }
    const all = lines.flatMap(s => s.rows);
    const minAge = Math.min(...all.map(x => x.age)), maxAge = Math.max(...all.map(x => x.age));
    const minSec = Math.min(...all.map(x => x.seconds)), maxSec = Math.max(...all.map(x => x.seconds));
    const range = Math.max(0.5, maxSec - minSec);
    const x = age => 45 + (age - minAge) / Math.max(1, maxAge - minAge) * 510;
    const y = sec => 136 - (sec - (minSec - range * .10)) / (range * 1.2) * 110;
    for (let i = 0; i <= 3; i++) {
      const sec = minSec + range * i / 3;
      const yy = y(sec);
      make("line",{x1:45,y1:yy,x2:556,y2:yy,stroke:"#405166","stroke-width":1});
      make("text",{x:39,y:yy+4,fill:"#a6b9c9","text-anchor":"end","font-size":10},sec.toFixed(1));
    }
    make("text",{x:290,y:169,fill:"#b6c4d0","text-anchor":"middle","font-size":11},"Lap within recorded stint");
    const colors = ["#f07567","#86c4c1","#e9c46a","#ad9fd9"];
    lines.forEach((stint,i) => {
      const path = stint.rows.map((point,j) => (j ? "L" : "M") +
        x(point.age).toFixed(1) + "," + y(point.seconds).toFixed(1)).join(" ");
      const node = make("path",{d:path,fill:"none",stroke:colors[i],"stroke-width":2.3,
        "stroke-dasharray":i%2?"5 3":"none"});
      const title = document.createElementNS(ns,"title");
      title.textContent = stint.driver+" "+stint.compound+" stint from lap "+stint.start;
      node.append(title);
    });
    chart.setAttribute("aria-label", "Measured lap seconds by recorded stint lap for " +
      lines.map(s => s.driver+" "+s.compound).join(", ") + ". All plotted points are published laps.");
  }
  let current = null;
  function render(state, first, second) {
    current = state;
    const codes = [first, second].filter((code, i, all) => code && all.indexOf(code) === i);
    const rows = paceSummary(state.laps, state.events, codes);
    const sector = sectorSummary(state.laps, state.events, codes);
    const stint = stintPace(state.laps, state.events,
      normalizedStints(state.stints, state.drivers), codes);
    const story = storyRows(state);
    table("pace-body", rows, [x => x.driver, x => x.count, x => fmt(x.median),
      x => fmt(x.fastest), x => fmt(x.sd)]);
    table("sector-body", sector, [x => x.driver, x => fmt(x.s1), x => fmt(x.s2),
      x => fmt(x.s3), x => x.trap === null ? "Not published" : x.trap.toFixed(1) + " km/h"]);
    table("tyre-body", stint, [x => x.driver, x => x.compound, x => x.start + "–" + (x.end ?? "—"),
      x => x.count, x => fmt(x.median),
      x => x.slope === null ? "Insufficient data" : (x.slope > 0 ? "+" : "") + x.slope.toFixed(3) + " s/lap"]);
    tyreChart(stint);
    if (root.F1DemoMoments) {
      root.F1DemoMoments.render(state, first, second, cleanLaps(state.laps, state.events));
    }
    const c = coverage(state);
    $("metric-events").textContent = c.eventCount;
    for (const id of ["pace","sector","tyre","insights","quality"]) {
      const note = $(id + "-screening");
      note.textContent = c.screening + (id === "tyre" ? " · Stint transitions inferred" : "");
      note.dataset.provisional = String(c.provisional);
    }
    const cautionNote = c.provisional ? "Flagged laps may be included. " : "";
    $("pace-note").textContent = cautionNote + "Clean laps: excludes published pit-out laps, laps >115% of that driver's median, " +
      "and explicitly lap-numbered flagged events. Still affected by traffic, fuel and other missing conditions.";
    $("tyre-note").textContent = "Estimated stint trend is a simple line fit to recorded clean laps (minimum five). " +
      "Stint lap ≠ absolute tyre age. Fuel, track evolution and traffic are not corrected.";
    $("circuit-body").replaceChildren(
      dom("span", "Grand Prix: " + String(state.session.country_name || "Unknown")),
      dom("span", " · Circuit: " + String(state.session.circuit_short_name || "Not provided")),
      dom("span", " · Venue: " + String(state.session.location || "Not provided")),
      dom("span", " · Session date: " + String(state.session.date_start || "Unknown").slice(0, 10)));
    if(window.Archive && window.venues){
      const race=window.Archive.races.find(r=>r.id===+state.session.session_key);
      const round=[63,149,10,46,49,151,23,22,75,2,19,7,4,39,153,144,5,61,9,65,14,152,150,70].indexOf(race?.key)+1;
      if(race){
        const root=$("circuit-body")
        root.replaceChildren(dom("strong",race.city+" · "+race.year+" R"+race.round))
        if(race.sprint){const badge=dom("span","SPRINT");badge.className="sprintTag";root.append(badge)}
        root.append(dom("span",race.date+" · "+race.laps+" laps"))
        if(round){
          const v=window.venues[round-1],a=dom("a","Circuit passport ↗"),b=dom("button","Explore track ↗")
          a.href="../circuits/?round="+round
          b.className="track-zoom-launch mini";b.type="button";b.dataset.round=String(round);b.dataset.trackName=race.city;b.dataset.sprint=String(race.sprint)
          root.append(dom("span",v[2].toFixed(3)+" km · "+v[3]+" turns"),b,a)
        }
      }
    }
    const completeSectors = state.laps.filter(x => [x.s1,x.s2,x.s3].every(Number.isFinite)).length;
    const trapSpeeds = state.laps.filter(x => Number.isFinite(x.trap)).length;
    $("quality-summary").textContent = (state.lapSource || "OpenF1") + " · " + state.laps.length
      + " valid recorded laps · " + completeSectors + " with all sectors · " + trapSpeeds
      + " with speed traps · Stints: " + c.stints + (state.stintSource ? " (" + state.stintSource + ")" : "")
      + " · Race control: " + c.control + " · Pit records: " + c.pits;
    $("quality-warning").textContent = state.detailsLoaded === false
      ? "Race control and pit records are unloaded. Load events to check for flagged laps."
      : state.warnings.length
      ? "Provider warnings: " + state.warnings.join("; ")
      : "Optional resources requested successfully; individual fields may still be missing.";
    const filter = $("story-filter");
    const type = filter.value;
    const categories = [...new Set(story.map(x => x.type))].sort();
    const currentSelection = categories.includes(type) ? type : "all";
    filter.replaceChildren();
    const allOption = dom("option", "All events"); allOption.value = "all"; filter.append(allOption);
    for (const category of categories) {
      const option = dom("option", category); option.value = category; filter.append(option);
    }
    filter.value = currentSelection;
    const filtered = story.filter(x => filter.value === "all" || x.type === filter.value);
    const cap = 60;
    const list = $("story-list");
    list.replaceChildren();
    for (const event of filtered.slice(0, cap)) {
      const li = document.createElement("li");
      const heading = dom("strong", (event.lap ? "Lap " + event.lap : "Lap unknown")
        + " · " + event.type + " · " + formatTime(event.date));
      li.append(heading, dom("span", event.description), dom("small", event.source));
      if (root.F1DemoMoments && [...$("moment-lap").options].some(option => Number(option.value) === event.lap)) {
        const jump = dom("a", "Inspect lap " + event.lap);
        jump.href = "#moment-heading";
        jump.addEventListener("click", () => {
          if (root.F1DemoMoments.selectLap(event.lap)) shareUrl();
        });
        li.append(jump);
      }
      list.append(li);
    }
    $("story-note").textContent = filtered.length
      ? filtered.length + " matching events" + (filtered.length > cap ? " · first " + cap + " shown" : "")
      + ". Ordered by recorded lap where available; undated stint changes are estimates."
      : state.detailsLoaded === false ? "Load race control and pit records to see more events."
      : state.warnings.length ? "Some feeds are unavailable. Retry missing race data."
      : "No events returned for this category.";
    renderFavorites(state.drivers.map(d => d.code));
    shareUrl();
    $("export-download").disabled = false;
  }
  function applyPreferredDrivers(drivers) {
    const params = new URLSearchParams(location.search);
    const preferred = (params.get("drivers") || "").split(",");
    const allowed = drivers.map(x => x.code);
    const fav = read("favorites", []);
    const candidate = preferred.filter(x => allowed.includes(x));
    if (candidate.length < 2 && Array.isArray(fav)) for (const item of fav) {
      if (allowed.includes(item) && !candidate.includes(item)) candidate.push(item);
    }
    if (candidate.length && candidate[0]) $("driver-first").value = candidate[0];
    if (candidate.length > 1 && candidate[0] !== candidate[1]) $("driver-second").value = candidate[1];
    if ($("driver-first").value === $("driver-second").value && allowed.length > 1) {
      $("driver-second").value = allowed.find(x => x !== $("driver-first").value);
    }
  }
  function init() {
    const params = new URLSearchParams(location.search);
    const race = params.get("race");
    if ([...$("race-select").options].some(x => x.value === race)) $("race-select").value = race;
    renderRecent();
    $("recent-select").addEventListener("change", () => {
      if ([...$("race-select").options].some(x => x.value === $("recent-select").value)) {
        $("race-select").value = $("recent-select").value;
      }
    });
    $("story-filter").addEventListener("change", () => {
      if (current) render(current, $("driver-first").value, $("driver-second").value);
    });
    $("favorite-driver").addEventListener("click", () => {
      if (!current) return;
      const code = $("driver-first").value;
      const saved = read("favorites", []);
      const arr = Array.isArray(saved) ? saved.filter(x => current.drivers.some(d => d.code === x)) : [];
      const updated = arr.includes(code) ? arr.filter(x => x !== code) : [code, ...arr].slice(0, 8);
      if (!write("favorites", updated)) $("favorite-status").textContent = "Local storage unavailable in this browser.";
      else renderFavorites(current.drivers.map(d => d.code));
    });
    $("share-copy").addEventListener("click", () => {
      const input = $("share-url");
      input.value = shareUrl();
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(input.value).then(
          () => $("share-note").textContent = "Link copied.",
          () => { input.focus(); input.select(); $("share-note").textContent = "Select the link and copy manually."; });
      } else {
        input.focus(); input.select(); $("share-note").textContent = "Select the link and copy manually.";
      }
    });
    $("export-download").addEventListener("click", () => {
      if (!current) return;
      const mode = $("export-kind").value;
      const first = $("driver-first").value, second = $("driver-second").value;
      const codes = [first, second];
      if (mode === "chart") {
        const chart = $("lap-chart");
        const copy = chart.cloneNode(true);
        const desc = document.createElementNS("http://www.w3.org/2000/svg", "desc");
        desc.textContent = JSON.stringify(provenance(current));
        copy.append(desc);
        const xml = new XMLSerializer().serializeToString(copy);
        download(xml, "f1-lap-comparison.svg", "image/svg+xml;charset=utf-8");
        return;
      }
      const data = mode === "pace" ? paceSummary(current.laps, current.events, codes)
        : mode === "tyres" ? stintPace(current.laps, current.events, normalizedStints(current.stints, current.drivers), codes)
          .map(({rows, ...rest}) => rest)
        : mode === "story" ? storyRows(current)
        : cleanLaps(current.laps, current.events).filter(x => codes.includes(x.driver));
      const meta = provenance(current);
      const rows = data.length ? data.map(row => ({...row, ...meta})) : [{status: "No rows", ...meta}];
      download(csv(rows, Object.keys(rows[0])), "f1-" + mode + ".csv", "text/csv;charset=utf-8");
    });
  }
  Object.assign(api, {init, render, recordRace, applyPreferredDrivers, shareUrl});
  root.F1DemoV03 = api;
}(typeof window !== "undefined" ? window : {}));
