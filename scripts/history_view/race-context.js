"use strict";
(() => {
  const schedule = JSON.parse("@@SCHEDULE@@");
  const $ = (id) => document.getElementById(id);
  function add(el, tag, label) {
    const child = document.createElement(tag);
    child.textContent = label;
    el.append(child);
    return child;
  }
  const text = (id, value) => {
    $(id).textContent = value;
  };
  const instant = (time, zone) =>
    new Intl.DateTimeFormat("en-GB", {
      timeZone: zone,
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .format(new Date(time))
      .replace(", ", "\n");
  const controllers = new Map();
  const key = "ri-weather-v1";
  const hour = 3600000,
    day = hour * 24;
  function cache() {
    try {
      const records = JSON.parse(localStorage.getItem(key));
      return Array.isArray(records) ? records.filter((r) => r && typeof r === "object").slice(0, 12) : [];
    } catch {
      return [];
    }
  }
  function valid(v, location) {
    return (
      Array.isArray(v) &&
      v.length === 5 &&
      v.every(Number.isFinite) &&
      Math.abs(v[0] - location[0]) < 0.4 &&
      Math.abs(v[1] - location[1]) < 0.4 &&
      v[2] >= -90 &&
      v[3] <= 65 &&
      v[2] <= v[3] &&
      v[4] >= 0 &&
      v[4] < 3000
    );
  }
  function readSeries(payload, date, location) {
    const data = payload.daily,
      units = payload.daily_units;
    if (
      payload.utc_offset_seconds !== 0 ||
      units.time !== "iso8601" ||
      units.temperature_2m_min !== "°C" ||
      units.temperature_2m_max !== "°C" ||
      units.precipitation_sum !== "mm" ||
      !Array.isArray(data.time) ||
      data.time.filter((d) => d === date).length !== 1
    )
      throw Error("weather metadata");
    const i = data.time.indexOf(date);
    const v = [
      payload.latitude,
      payload.longitude,
      data.temperature_2m_min[i],
      data.temperature_2m_max[i],
      data.precipitation_sum[i],
    ];
    if (!valid(v, location)) throw Error("weather range");
    return v;
  }
  function weather(id, date, location, place, saved) {
    controllers.get(id)?.abort();
    const ctrl = new AbortController();
    controllers.set(id, ctrl);
    const wrapper = $(id),
      status = wrapper.querySelector("p"),
      button = wrapper.querySelector("button");
    button.hidden = true;
    button.disabled = false;
    button.onclick = null;
    const future = id === "forecast",
      ttl = future ? hour : day * 30;
    const title = future ? "Forecast" : "Historical estimate";
    const info = place + " · " + date + " UTC";
    const inWindow = () => {
      const distance = Date.parse(date + "T00:00:00Z") - Math.floor(Date.now() / day) * day;
      return future ? distance >= 0 && distance < 16 * day : distance < 0;
    };
    if (!location) {
      status.textContent = "Weather unavailable. Circuit coordinates need review.";
      return;
    }
    if (!inWindow()) {
      status.textContent = future
        ? "Forecast unavailable for " + info + ". Check within 16 days of the race."
        : "No historical estimate for " + info + ".";
      return;
    }
    const token = [id, date, ...location].join("/");
    const recent = cache().find(
      (r) =>
        r.token === token && Number.isSafeInteger(r.time) && r.time <= Date.now() && valid(r.v, location),
    );
    const describe = (v, label) =>
      title +
      " · " +
      info +
      " · " +
      v[2] +
      "–" +
      v[3] +
      " °C · " +
      v[4] +
      " mm precipitation. Open-Meteo · " +
      label +
      ".";
    const stamp = (r) => new Date(r.time).toISOString().slice(0, 16).replace("T", " ") + " UTC";
    const old = () =>
      recent
        ? describe(recent.v, (Date.now() - recent.time >= ttl ? "stale, saved " : "saved ") + stamp(recent))
        : "";
    if (saved && valid(saved, location)) {
      status.textContent = describe(saved, "daily model, retrieved 29 Dec 2026");
      return;
    }
    status.textContent = old() || (future ? "Race-day forecast" : "Daily model") + " · " + info + ".";
    button.hidden = false;
    button.textContent =
      (recent ? "Refresh" : "Get") + " " + (future ? "forecast" : "estimate") + " via Open-Meteo";
    button.onclick = async () => {
      if (!inWindow()) {
        status.textContent = "Outside the available weather window.";
        button.hidden = true;
        return;
      }
      const req = new AbortController();
      const cancel = () => req.abort();
      ctrl.signal.addEventListener("abort", cancel, { once: true });
      const timeout = setTimeout(cancel, 8000);
      button.disabled = true;
      status.textContent = "Checking Open-Meteo…";
      try {
        const params = new URLSearchParams({
          latitude: location[0],
          longitude: location[1],
          ...(future ? { forecast_days: 16 } : { start_date: date, end_date: date }),
          daily: "temperature_2m_max,temperature_2m_min,precipitation_sum",
          timezone: "GMT",
        });
        const host = future ? "api.open-meteo.com/v1/forecast" : "archive-api.open-meteo.com/v1/archive";
        const response = await fetch("https://" + host + "?" + params, {
          signal: req.signal,
          credentials: "omit",
          referrerPolicy: "no-referrer",
          redirect: "error",
          cache: "no-store",
        });
        if (!response.ok) throw Error("weather unavailable");
        const v = readSeries(await response.json(), date, location);
        if (ctrl.signal.aborted) return;
        const record = { token, time: Date.now(), v };
        try {
          localStorage.setItem(
            key,
            JSON.stringify([record, ...cache().filter((r) => r.token !== token)].slice(0, 12)),
          );
        } catch {
          /* Storage is optional. */
        }
        status.textContent = describe(v, "checked " + stamp(record));
        button.hidden = true;
      } catch {
        if (!ctrl.signal.aborted)
          status.textContent = "Open-Meteo unavailable. " + (old() || "No estimate for " + info + ".");
      } finally {
        clearTimeout(timeout);
        ctrl.signal.removeEventListener("abort", cancel);
        if (!ctrl.signal.aborted) button.disabled = false;
      }
    };
  }
  function draw(race, c) {
    const sakhir = race.year === 2020 && [15, 16].includes(race.round);
    text("config", sakhir ? (race.round === 15 ? "Grand Prix layout" : "Outer layout") : race.place);
    text(
      "corners",
      race.turns +
        " turns" +
        (c.direction ? " · " + (c.direction === "CLOCKWISE" ? "Clockwise" : "Anti-clockwise") : ""),
    );
    const available = Boolean(c.outline && window.SVGSVGElement);
    $("circuit-svg").style.display = available ? "" : "none";
    const shared = ["silverstone-5", "silverstone-6", "silverstone-7"].includes(race.layout);
    text(
      "shape-title",
      shared
        ? "Silverstone · general circuit diagram"
        : race.name + " " + race.year + " · " + race.layout + " schematic",
    );
    text(
      "schematic",
      available
        ? shared
          ? "Shared 2D sketch. Exact variant unavailable."
          : "2D · " + race.layout
        : "Outline unverified or unavailable.",
    );
    $("geometry").setAttribute("d", available ? c.outline : "");
    $("other-track").hidden = !sakhir;
    if (sakhir) {
      const alt = race.round === 15 ? 16 : 15;
      $("other-track").href = "?year=2020&round=" + alt + "&type=race";
      text("other-track", alt === 16 ? "See Sakhir ’20" : "See Bahrain ’20");
    }
  }
  function garage(year, groups, firstDriver) {
    const entries = [];
    for (const [team, entrant, supplier, cars, engines, people] of groups || []) {
      for (const [driver, test] of people)
        entries.push({ driver, team, entrant, supplier, test, cars, engines });
    }
    entries.sort((a, b) => a.test - b.test || a.driver.localeCompare(b.driver, "en"));
    $("driver-chooser").hidden = !entries.length;
    const select = $("crew"),
      body = $("car-description");
    text("garage-heading", year + " garage");
    const labels = entries.map((e) => e.driver + " · " + e.team + (e.test ? " · Test" : ""));
    select.replaceChildren(
      ...entries.map((e, i) => {
        const base = labels[i];
        e.multiple = labels.indexOf(base) !== labels.lastIndexOf(base);
        return new Option(e.multiple ? base + " · " + e.entrant + " · " + e.supplier : base, i);
      }),
    );
    if (!entries.length) {
      body.textContent = "No season equipment listed.";
      return;
    }
    const start = entries.findIndex((e) => e.driver === firstDriver && !e.test);
    select.selectedIndex = Math.max(0, start);
    select.onchange = () => {
      const e = entries[select.selectedIndex];
      body.replaceChildren();
      add(body, "strong", e.team + (e.test ? " · Test driver" : " · Season entry"));
      if (e.multiple) add(body, "p", e.entrant + " · " + e.supplier);
      add(body, "p", "Chassis · " + (e.cars.join(" / ") || "Unavailable"));
      add(body, "p", "Engine · " + (e.engines.join(" / ") || "Unavailable"));
      add(body, "p", "Season options only. Race fitment unconfirmed.");
    };
    select.onchange();
  }
  function conditions(race, c) {
    const block = $("measured");
    block.replaceChildren();
    $("reading-link").hidden = !c.reading;
    if (c.reading) {
      const [air, track, rain, unix] = c.reading;
      add(block, "strong", air + " °C air · " + track + " °C track");
      add(
        block,
        "p",
        race.place + " · " + new Date(unix * 1000).toISOString().slice(0, 19).replace("T", " ") + " UTC",
      );
      add(block, "p", "OpenF1 session reading · " + (rain ? "Rain reported" : "No rain reported"));
    } else if (!c.estimate) add(block, "p", "No saved track reading.");
    weather("historic", race.date, c.point, race.place, c.estimate);
  }
  function calendar() {
    const select = $("future-race"),
      zone = $("clock-zone");
    const places = [
      ["New York", "America/New_York"],
      ["India", "Asia/Kolkata"],
      ["London", "Europe/London"],
      ["Sydney", "Australia/Sydney"],
      ["Tokyo", "Asia/Tokyo"],
      ["Los Angeles", "America/Los_Angeles"],
      ["Dubai", "Asia/Dubai"],
    ];
    select.replaceChildren(...schedule.map((r) => new Option("R" + r.round + " · " + r.name, r.round)));
    zone.replaceChildren(...places.map(([name, tz]) => new Option(name, tz)));
    function times() {
      const r = schedule[select.selectedIndex];
      text("venue-clock", r.venue);
      text("city-clock", zone.selectedOptions[0].text);
      text(
        "verification",
        "2027 · " + r.zone + " · Official times checked 29 Dec 2026. Schedules can change.",
      );
      $("official").href = "https://www.formula1.com/en/racing/2027/" + r.slug;
      $("utc-times").replaceChildren();
      for (const [name, utc] of r.starts) {
        const row = add($("utc-times"), "tr", "");
        add(row, "th", name).scope = "row";
        for (const tz of ["UTC", r.zone, zone.value]) {
          const t = add(add(row, "td", ""), "time", instant(utc, tz));
          t.dateTime = utc;
        }
      }
      const race = r.starts.find(([name]) => name === "Race")[1];
      weather("forecast", race.slice(0, 10), r.point, r.venue);
    }
    select.onchange = zone.onchange = times;
    times();
  }
  function clear() {
    for (const c of controllers.values()) c.abort();
    controllers.clear();
    $("weekend").hidden = true;
    $("geometry").removeAttribute("d");
    $("schedule-panel").open = false;
    $("context-notes").open = false;
  }
  function render(race, groups, firstDriver) {
    clear();
    const c = race.context || {};
    // Isolate optional panels, including a failure after a previous successful selection.
    const layer = (node, update) => {
      try {
        update();
        node.hidden = false;
      } catch {
        node.hidden = true;
      }
    };
    layer($("track-heading").parentElement, () => draw(race, c));
    layer($("garage-heading").parentElement, () => garage(race.year, groups, firstDriver));
    layer($("conditions-heading").parentElement, () => conditions(race, c));
    layer($("schedule-panel"), calendar);
    $("weekend").hidden = false;
  }
  window.RaceContext = { render, clear };
})();
