/* Historical race explorer. All numbers come from OpenF1 historical API.
   No account credentials, cookies, analytics, or external JS dependencies. */
(function () {
  "use strict";
  const API = "https://api.openf1.org/v1";
  const MAX_LAPS = 200;
  const responseCache = new Map();
  const CACHE_MS = 10 * 60 * 1000; // only in-memory; no account/cookie storage

  function validNumber(value, min = 0, max = 1e6) {
    if (value === null || value === undefined || value === "" || typeof value === "boolean") return null;
    const number = Number(value);
    return Number.isFinite(number) && number >= min && number <= max ? number : null;
  }

  function driversFrom(rows) {
    const unique = new Map();
    for (const row of rows) {
      const id = validNumber(row.driver_number, 1, 999);
      const code = String(row.name_acronym || "").trim().toUpperCase();
      if (id === null || !Number.isInteger(id) || !/^[A-Z0-9]{2,5}$/.test(code)) continue;
      unique.set(id, {number: id, code, name: String(row.full_name || code).slice(0, 80), team: String(row.team_name || "").slice(0, 80)});
    }
    return [...unique.values()].sort((a, b) => a.code.localeCompare(b.code));
  }

  function lapsFrom(rows, drivers) {
    const lookup = new Map(drivers.map(d => [d.number, d.code]));
    const laps = new Map();
    for (const row of rows) {
      const id = validNumber(row.driver_number, 1, 999);
      const lap = validNumber(row.lap_number, 1, MAX_LAPS);
      const seconds = validNumber(row.lap_duration, 30, 1000);
      if (!lookup.has(id) || !Number.isInteger(lap) || seconds === null) continue;
      const code = lookup.get(id);
      laps.set(code + ":" + lap, {
        driver: code, lap, seconds, pitOut: row.is_pit_out_lap === true,
        s1: validNumber(row.duration_sector_1, 0, 300),
        s2: validNumber(row.duration_sector_2, 0, 300),
        s3: validNumber(row.duration_sector_3, 0, 300),
        trap: validNumber(row.st_speed, 0, 500)
      });
    }
    return [...laps.values()].sort((a, b) => a.lap - b.lap || a.driver.localeCompare(b.driver));
  }

  function lapPairs(laps, first, second) {
    if (first === second) return [];
    const reference = new Map(laps.filter(x => x.driver === first && !x.pitOut).map(x => [x.lap, x.seconds]));
    return laps.filter(x => x.driver === second && !x.pitOut && reference.has(x.lap))
      .map(x => ({lap: x.lap, first: reference.get(x.lap), second: x.seconds, delta: x.seconds - reference.get(x.lap)}))
      .sort((a, b) => a.lap - b.lap);
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {validNumber, driversFrom, lapsFrom, lapPairs};
  }
  if (typeof document === "undefined") return;

  const $ = id => document.getElementById(id);
  const status = $("load-status");
  const svg = $("lap-chart");
  let state = null;

  function element(tag, className, text) {
    const item = document.createElement(tag);
    if (className) item.className = className;
    if (text !== undefined) item.textContent = text;
    return item;
  }

  function svgEl(tag, attrs, text) {
    const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [key, value] of Object.entries(attrs || {})) node.setAttribute(key, String(value));
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function setStatus(message, kind = "idle") {
    status.textContent = message;
    status.dataset.state = kind;
  }

  async function request(endpoint, params) {
    const url = new URL(API + "/" + endpoint);
    for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
    const cached = responseCache.get(url.toString());
    if (!$("force-refresh")?.checked && cached && Date.now() - cached.savedAt < CACHE_MS) return cached.data;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    try {
      const response = await fetch(url.toString(), {signal: controller.signal, mode: "cors", credentials: "omit"});
      if (response.status === 429) throw new Error("OpenF1 is limiting requests. Please retry after a short interval.");
      if (!response.ok) throw new Error("OpenF1 returned HTTP " + response.status + ". Choose another race or try again.");
      const payload = await response.json();
      if (!Array.isArray(payload)) throw new Error("OpenF1 returned an unexpected response format.");
      const cacheKey = url.toString();
      responseCache.delete(cacheKey);
      responseCache.set(cacheKey, {data: payload, savedAt: Date.now()});
      if (responseCache.size > 96) responseCache.delete(responseCache.keys().next().value);
      return payload;
    } catch (error) {
      if (error.name === "AbortError") throw new Error("The provider request timed out. Try again.");
      if (error instanceof TypeError) throw new Error("Cannot reach OpenF1 from this browser. Check your connection or try again later.");
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  function timeValue(s) {
    if (!Number.isFinite(s)) return "—";
    return Math.floor(s / 60) + ":" + (s % 60).toFixed(3).padStart(6, "0");
  }

  function resetSelectors(drivers) {
    for (const id of ["driver-first", "driver-second"]) {
      const select = $(id);
      select.replaceChildren();
      for (const driver of drivers) {
        const option = document.createElement("option");
        option.value = driver.code;
        option.textContent = driver.code + " · " + driver.name;
        select.append(option);
      }
    }
    if (drivers.length > 1) $("driver-second").selectedIndex = 1;
    if (window.F1DemoV03) window.F1DemoV03.applyPreferredDrivers(drivers);
  }

  function renderGraph(pairs, first, second) {
    svg.replaceChildren();
    $("legend-first").textContent = first;
    $("legend-second").textContent = second;
    if (!pairs.length) {
      svg.append(svgEl("text", {x: 500, y: 165, fill: "#a8b7c4", "text-anchor": "middle", "font-size": 17}, "No matching completed lap numbers."));
      return;
    }
    const x0 = 65, x1 = 975, y0 = 28, y1 = 290;
    const laps = pairs.map(x => x.lap);
    const times = pairs.flatMap(x => [x.first, x.second]);
    const minLap = Math.min(...laps);
    const maxLap = Math.max(...laps);
    const minTime = Math.min(...times);
    const maxTime = Math.max(...times);
    const spread = Math.max(1.5, maxTime - minTime);
    const lower = Math.max(0, minTime - spread * 0.1);
    const upper = maxTime + spread * 0.1;
    const projectX = lap => x0 + (lap - minLap) / Math.max(1, maxLap - minLap) * (x1 - x0);
    const projectY = time => y1 - (time - lower) / (upper - lower) * (y1 - y0);
    for (let i = 0; i <= 4; i++) {
      const t = lower + (upper - lower) * i / 4;
      const y = projectY(t);
      svg.append(svgEl("line", {x1:x0,y1:y,x2:x1,y2:y,stroke:"#334453","stroke-width":1}));
      svg.append(svgEl("text", {x:56,y:y+4,fill:"#a9b8c5","font-size":12,"text-anchor":"end"}, timeValue(t)));
    }
    const steps = Math.min(7, Math.max(1, maxLap - minLap));
    for (let i = 0; i <= steps; i++) {
      const lap = Math.round(minLap + (maxLap - minLap) * i / steps);
      svg.append(svgEl("text", {x:projectX(lap),y:312,fill:"#a9b8c5","font-size":12,"text-anchor":"middle"},String(lap)));
    }
    for (const [field, color] of [["first","#f07567"],["second","#86c4c1"]]) {
      const points = pairs.map(row => projectX(row.lap) + "," + projectY(row[field])).join(" ");
      svg.append(svgEl("polyline", {points, fill:"none",stroke:color,"stroke-width":2.5,"stroke-linecap":"round","stroke-linejoin":"round"}));
      pairs.forEach(row => {
        const circle = svgEl("circle",{cx:projectX(row.lap),cy:projectY(row[field]),r:3,fill:color});
        circle.append(svgEl("title", {}, "Lap " + row.lap + " · " + (field === "first" ? first : second) + " " + timeValue(row[field])));
        svg.append(circle);
      });
    }
    svg.setAttribute("aria-label", "Lap durations in seconds for " + first + " and " + second + ", laps " + minLap + " to " + maxLap);
  }

  function renderComparison() {
    if (!state) return;
    const first = $("driver-first").value;
    const second = $("driver-second").value;
    const pairs = lapPairs(state.laps, first, second);
    if (first === second) {
      $("comparison-status").textContent = "Choose two different drivers.";
    } else if (!pairs.length) {
      $("comparison-status").textContent = "No same-numbered non-pit-out laps are available for these drivers.";
    } else {
      const slower = pairs.filter(x => x.delta > 0).length;
      $("comparison-status").textContent = pairs.length + " comparable laps · " + second + " slower than " +
        first + " on " + slower + " laps · median difference " +
        (() => {
          const values = pairs.map(x => x.delta).sort((a,b) => a-b);
          const m = Math.floor(values.length / 2);
          return (values.length % 2 ? values[m] : (values[m - 1] + values[m]) / 2).toFixed(3);
        })() + " s";
    }
    renderGraph(pairs, first, second);
    renderStints(first, second);
    if (window.F1DemoV03) window.F1DemoV03.render(state, first, second);
  }

  function renderStints(first, second) {
    const tbody = $("stint-body");
    tbody.replaceChildren();
    let count = 0;
    for (const row of state.stints) {
      const driver = state.drivers.find(x => x.number === validNumber(row.driver_number, 1, 999));
      if (!driver || ![first, second].includes(driver.code)) continue;
      const start = validNumber(row.lap_start, 1, 200);
      if (!Number.isInteger(start)) continue;
      const end = validNumber(row.lap_end, start, 200);
      const tr = document.createElement("tr");
      [driver.code, String(start), Number.isInteger(end) ? String(end) : "—",
        String(row.compound || "UNKNOWN").slice(0, 20).toUpperCase()].forEach(value => tr.append(element("td", "", value)));
      tbody.append(tr);
      count += 1;
    }
    $("stint-empty").textContent = count ? "" : "Stint data is unavailable for the selected drivers.";
  }

  function renderEvents() {
    const list = $("events-list");
    list.replaceChildren();
    const events = state.events.filter(x => x.message && !Number.isNaN(Date.parse(x.date || "")))
      .sort((a,b) => String(b.date).localeCompare(String(a.date))).slice(0, 15);
    for (const item of events) {
      const li = document.createElement("li");
      const date = element("time", "", new Date(item.date).toLocaleString());
      date.dateTime = item.date;
      li.append(date, element("span", "", String(item.message).slice(0, 350)));
      list.append(li);
    }
    $("events-empty").textContent = events.length ? "" : "Race-control messages were not published for this session.";
  }

  async function fetchDetails(sessionKey) {
    const details = {stints: [], events: [], pits: [], warnings: []};
    const feeds = [
      ["stints", "stints", "Stints"],
      ["race_control", "events", "Race control"],
      ["pit", "pits", "Pit records"]
    ];
    for (const [endpoint, field, label] of feeds) {
      try {
        details[field] = await request(endpoint, {session_key: sessionKey});
      } catch (_) {
        details.warnings.push(label + " unavailable");
      }
    }
    return details;
  }

  const detailsButton = $("load-details");
  async function loadDetails() {
    if (!state || detailsButton.disabled || $("load-race").disabled) return;
    const snapshot = state;
    detailsButton.disabled = true;
    $("load-race").disabled = true;
    $("details-status").textContent = "Loading race control, pit stops and tyre stints…";
    try {
      const details = await fetchDetails(snapshot.session.session_key);
      Object.assign(snapshot, details, {detailsLoaded: true});
      $("metric-events").textContent = String(details.events.length + details.pits.length);
      $("details-status").textContent = details.warnings.length
        ? details.warnings.join(" · ") + ". Retry to check for missing records."
        : "Optional race data loaded. Coverage varies by session.";
      detailsButton.textContent = details.warnings.length ? "Retry missing race data" : "Race events and stints loaded";
      renderComparison();
      renderEvents();
    } finally {
      detailsButton.disabled = snapshot.detailsLoaded && !snapshot.warnings.length;
      $("load-race").disabled = false;
    }
  }

  let requestId=0;
  async function radio(key,id) {
    const clips=$("clips"),audio=$("audio"),info=$("radio-info");
    $("radio-panel").hidden=false;
    clips.hidden=audio.hidden=true;
    info.textContent="Checking OpenF1 for published recordings…";
    try {
      const rows=await request("team_radio",{session_key:key});
      if(id!==requestId)return;
      clips.replaceChildren();
      for(const row of rows){
        if(!/^https:\/\/(?:[a-z0-9-]+\.)*formula1\.com\//i.test(row.recording_url))continue;
        clips.add(new Option("Car "+row.driver_number+" · "+String(row.date).slice(11,19)+" UTC",row.recording_url));
      }
      if(!clips.length)throw new Error();
      clips.onchange=()=>{audio.src=clips.value};
      clips.onchange();
      clips.hidden=audio.hidden=false;
      info.textContent="Choose a clip and press play. Recordings via OpenF1.";
      audio.onerror=()=>{info.textContent="This recording is unavailable. Try another clip."};
    }catch{if(id===requestId)info.textContent="No accessible recordings for this session. Try another race."}
  }
  async function focusPanel(key,id) {
    const target=(location.hash||"").slice(1);
    if(!["tyre-heading","story-heading","radio-heading"].includes(target))return;
    if(target==="radio-heading")radio(key,id);
    else if(detailsButton && !state.detailsLoaded){
      $("load-race").disabled=false;
      await loadDetails();
    }
    if(id===requestId)$(target)?.scrollIntoView({block:"center"});
  }
  window.addEventListener?.("hashchange",()=>{
    if(state&&!$("load-race").disabled)focusPanel(state.session.session_key,requestId);
  });
  async function loadRace() {
    const id=++requestId;
    if($("radio-panel")){
      $("audio").pause?.();
      $("radio-panel").hidden=true;
    }
    if ($("load-race").disabled) return;
    const chosenValue = $("race-select").value;
    const [year, country] = chosenValue.split("|");
    const selectedOption = [...$("race-select").options].find(option => option.value === chosenValue);
    const rawKey = selectedOption && selectedOption.dataset ? selectedOption.dataset.meetingKey : null;
    const meetingKey = rawKey && /^\d+$/.test(rawKey) ? Number(rawKey) : null;
    const button = $("load-race");
    button.disabled = true;
    button.textContent = "Loading published data…";
    $("demo-results").hidden = true;
    $("demo-results").setAttribute("aria-busy", "true");
    setStatus("Finding the completed Grand Prix session…", "loading");
    const previousState = state;
    const previousRace = $("session-name").textContent;
    try {
      // Meeting keys identify unique weekends, including multiple Grands Prix in one country.
      const params = meetingKey && Number.isSafeInteger(meetingKey)
        ? {meeting_key:meetingKey,session_name:"Race"}
        : {year,country_name:country,session_name:"Race"};
      const sessions = await request("sessions", params);
      const session = sessions.filter(row => row.session_name === "Race" &&
        (!meetingKey || Number(row.meeting_key) === meetingKey) &&
        Number.isInteger(Number(row.session_key)) &&
        row.date_end && Date.parse(row.date_end) < Date.now())
        .sort((a,b) => String(a.date_start).localeCompare(String(b.date_start))).at(-1);
      if (!session) throw new Error("No completed race is available for this selection.");
      const key = session.session_key;
      setStatus("Loading driver identities…", "loading");
      const drivers = driversFrom(await request("drivers", {session_key:key}));
      if (!drivers.length) throw new Error("The provider did not return usable driver data.");
      setStatus("Loading recorded lap timing…", "loading");
      const laps = lapsFrom(await request("laps", {session_key:key}), drivers);
      if (!laps.length) throw new Error("The provider did not return usable lap timing.");
      const details = detailsButton
        ? {stints: [], events: [], pits: [], warnings: []}
        : await fetchDetails(key);
      state = {raceValue: chosenValue, session, drivers, laps, ...details, detailsLoaded: !detailsButton};
      if (detailsButton) {
        detailsButton.disabled = false;
        detailsButton.textContent = "Load race events and stints";
        $("details-status").textContent = "Load optional data to see race control, pit stops and tyre stints.";
      }
      const meetingName = selectedOption && selectedOption.dataset &&
        selectedOption.dataset.meetingName ? selectedOption.dataset.meetingName : country + " Grand Prix";
      $("session-name").textContent = year + " " + meetingName;
      $("session-date").textContent = "Race session started " + (session.date_start || "Unknown") + " · Published historical timing";
      $("metric-drivers").textContent = String(drivers.length);
      $("metric-laps").textContent = String(laps.length);
      $("metric-fastest").textContent = timeValue(Math.min(...laps.map(x=>x.seconds)));
      $("metric-events").textContent = state.detailsLoaded ? String(details.events.length + details.pits.length) : "—";
      resetSelectors(drivers);
      renderComparison();
      renderEvents();
      if (window.F1DemoV03) window.F1DemoV03.recordRace(chosenValue);
      $("last-loaded").textContent = "Retrieved " + new Date().toLocaleString() + " · " +
        (details.warnings.length ? details.warnings.join(" · ") : "Recorded lap timing loaded") + " · Data source: OpenF1";
      $("demo-results").hidden = false;
      setStatus("Historical race loaded successfully. Scroll down to explore.", "success");
      await focusPanel(key,id);
      const bookmark = new URLSearchParams(location.search);
      if (bookmark.get("open") === "1" && bookmark.get("race") === chosenValue &&
          location.hash === "#moment-heading") {
        $("moment-heading")?.scrollIntoView();
      }
    } catch (error) {
      state = previousState || null;
      if (state) {
        $("demo-results").hidden = false;
        setStatus((error.message || "Data unavailable.") + " Previously loaded " + previousRace + " retained; try again.", "error");
      } else {
        setStatus(error.message || "Data unavailable. Please retry later.", "error");
      }
    } finally {
      button.disabled = false;
      button.textContent = "Load historical race ↗";
      $("demo-results").setAttribute("aria-busy", "false");
    }
  }

  $("load-race").addEventListener("click", loadRace);
  if (detailsButton) detailsButton.addEventListener("click", loadDetails);
  $("driver-first").addEventListener("change", renderComparison);
  $("driver-second").addEventListener("change", renderComparison);
  if (window.F1DemoV03) window.F1DemoV03.init();
  if (window.F1DemoMoments) window.F1DemoMoments.init();
  const shared = new URLSearchParams(location.search);
  if (shared.get("open") === "1" &&
      [...$("race-select").options].some(option => option.value === shared.get("race"))) {
    loadRace();
  }
}());
