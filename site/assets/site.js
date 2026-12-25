/* F1 Race Intelligence public project site.
   No analytics, cookies, credentials or external JavaScript dependencies. */
(function () {
  "use strict";

  const query = (selector, root = document) => root.querySelector(selector);
  const queryAll = (selector, root = document) => Array.from(root.querySelectorAll(selector));

  const navToggle = query("#nav-toggle");
  const nav = query("#site-nav");

  function closeMenu() {
    nav.classList.remove("is-open");
    navToggle.setAttribute("aria-expanded", "false");
    navToggle.setAttribute("aria-label", "Open navigation menu");
  }

  navToggle.addEventListener("click", function () {
    const opened = nav.classList.toggle("is-open");
    navToggle.setAttribute("aria-expanded", String(opened));
    navToggle.setAttribute("aria-label", opened ? "Close navigation menu" : "Open navigation menu");
  });
  queryAll('a[href^="#"]', nav).forEach(function (link) {
    link.addEventListener("click", closeMenu);
  });
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") closeMenu();
  });

  const platformCommands = {
    mac: [
      "git clone https://github.com/Vivekp088/f1-race-intelligence.git",
      "cd f1-race-intelligence",
      "bash scripts/setup/setup_mac.sh",
      ".venv/bin/python -m streamlit run app.py"
    ].join("\n"),
    win: [
      "git clone https://github.com/Vivekp088/f1-race-intelligence.git",
      "cd f1-race-intelligence",
      "powershell -ExecutionPolicy Bypass -File .\\scripts\\setup\\setup_windows.ps1",
      ".\\.venv\\Scripts\\python.exe -m streamlit run app.py"
    ].join("\n"),
    linux: [
      "git clone https://github.com/Vivekp088/f1-race-intelligence.git",
      "cd f1-race-intelligence",
      "bash scripts/setup/setup_linux.sh",
      ".venv/bin/python -m streamlit run app.py"
    ].join("\n"),
    docker: [
      "git clone https://github.com/Vivekp088/f1-race-intelligence.git",
      "cd f1-race-intelligence",
      "docker compose up --build -d",
      "# Open http://localhost:8501"
    ].join("\n")
  };

  const code = query("#install-code");
  const codePanel = query("#code-output");
  const copyButton = query("#copy-code");
  const tabs = queryAll(".platform-tab");

  function activateTab(tab) {
    tabs.forEach(function (item) {
      const active = item === tab;
      item.classList.toggle("active", active);
      item.setAttribute("aria-selected", String(active));
      item.tabIndex = active ? 0 : -1;
    });
    codePanel.setAttribute("aria-labelledby", tab.id);
    code.textContent = platformCommands[tab.dataset.platform];
    copyButton.textContent = "COPY";
    copyButton.setAttribute("aria-label", "Copy installation commands");
  }

  tabs.forEach(function (tab, index) {
    tab.addEventListener("click", function () { activateTab(tab); });
    tab.addEventListener("keydown", function (event) {
      let next = -1;
      if (event.key === "ArrowRight") next = (index + 1) % tabs.length;
      if (event.key === "ArrowLeft") next = (index - 1 + tabs.length) % tabs.length;
      if (event.key === "Home") next = 0;
      if (event.key === "End") next = tabs.length - 1;
      if (next !== -1) {
        event.preventDefault();
        activateTab(tabs[next]);
        tabs[next].focus();
      }
    });
  });

  copyButton?.addEventListener("click", async function () {
    if (!navigator.clipboard || !navigator.clipboard.writeText) {
      copyButton.textContent = "SELECT TEXT";
      copyButton.setAttribute("aria-label", "Select commands above to copy");
      return;
    }
    try {
      await navigator.clipboard.writeText(code.textContent);
      copyButton.textContent = "COPIED ✓";
      copyButton.setAttribute("aria-label", "Installation commands copied");
    } catch (_) {
      copyButton.textContent = "SELECT TEXT";
      copyButton.setAttribute("aria-label", "Select commands above to copy");
    }
  });

  const grid = query("#race-grid");
  if (!grid) return;
  const status = query("#calendar-status");
  const search = query("#race-search");
  const month = query("#month-filter");
  const sprint = query("#sprint-filter");
  const verified = query("#calendar-verified");
  const zoneSelect = query("#race-zone");
  const worldTitle = query("#world-times-title");
  const worldSubtitle = query("#world-times-subtitle");
  const worldGrid = query("#world-times-grid");
  const season = window.F1Season;
  let selectedRound = 1;
  const dateFormat = new Intl.DateTimeFormat("en-US", {month:"short", day:"numeric", timeZone:"UTC"});
  const longFormat = new Intl.DateTimeFormat("en-US", {day:"numeric",month:"long",year:"numeric", timeZone:"UTC"});
  let allRaces = [];

  function parseISO(value) {
    // UTC midday avoids local date shift for date-only weekend boundaries.
    return new Date(value + "T12:00:00Z");
  }

  function weekendLabel(race) {
    const start = parseISO(race.start_date);
    const end = parseISO(race.end_date);
    return dateFormat.format(start) + " – " + dateFormat.format(end) + ", 2027";
  }

  function nextRound() {
    const upcoming = season.upcomingRace(allRaces,Date.now());
    return upcoming ? upcoming.round : null;
  }

  function makeNode(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }

  function setUpCityPicker() {
    // Use native <optgroup> labels: keyboard-friendly, small-screen-friendly.
    if (!season || !Array.isArray(season.CITIES)) return;
    zoneSelect.replaceChildren();
    const venue = makeNode("option", "", "At the circuit · local time");
    venue.value = "venue";
    zoneSelect.append(venue);
    const groups = new Map();
    for (const city of season.CITIES) {
      if (!groups.has(city.region)) {
        const group = makeNode("optgroup");
        group.label = city.region;
        groups.set(city.region,group);
        zoneSelect.append(group);
      }
      const item = makeNode("option", "", city.city);
      item.value = city.id;
      groups.get(city.region).append(item);
    }
    zoneSelect.value = season.DEFAULT_CITY;
  }

  function downloadCalendar(race, sessionKind) {
    try {
      const content = season.calendarEvent(race,sessionKind);
      const blob = new Blob([content],{type:"text/calendar;charset=utf-8"});
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "f1-2027-round-" + race.round + "-" + sessionKind + ".ics";
      document.body.append(link);
      link.click();
      link.remove();
      // Revoke on a subsequent task so browsers have read the Blob.
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    } catch (_) {
      status.textContent = "A calendar reminder could not be generated for that session.";
    }
  }

  function renderCountdown() {
    if (document.hidden) return;
    if (!allRaces.length || !season) return;
    const race = season.upcomingRace(allRaces,Date.now());
    const output = query("#world-countdown");
    const label = query("#world-countdown-target");
    if (!race) {
      output.textContent = "Season complete";
      label.textContent = "No further 2027 Grands Prix are scheduled.";
      return;
    }
    const clock = season.countdown(race,Date.now());
    const num = n => String(n).padStart(2,"0");
    output.textContent = clock.days + "d " + num(clock.hours) + "h " +
      num(clock.minutes) + "m " + num(clock.seconds) + "s";
    label.textContent = "Round " + String(race.round).padStart(2,"0") +
      " · " + race.name + " Grand Prix";
  }

  function renderWorldTimes() {
    if (!allRaces.length || !season) return;
    const race = allRaces.find(row => row.round === selectedRound) || allRaces[0];
    const code = zoneSelect.value;
    const city = season.selectionInfo(code,race);
    const detail = season.dateTimeParts(race,code);
    worldTitle.textContent = race.name + " Grand Prix · Round " +
      String(race.round).padStart(2,"0");
    worldSubtitle.textContent = race.venue + " · " + weekendLabel(race) +
      " · Official published session starts";
    query("#world-city-label").textContent = city.label + " · RACE START";
    query("#world-primary-time").textContent = detail.hour + ":" + detail.minute +
      " " + detail.period;
    query("#world-primary-date").textContent = detail.weekday + ", " + detail.month +
      " " + detail.day + ", " + detail.year + " · " + detail.abbreviation;
    query("#world-primary-location").textContent = code === "venue" ?
      "Circuit local time" : city.tz.replaceAll("_"," ");

    const list = query("#world-session-list");
    list.replaceChildren();
    const sessions = [
      {key:"sprint",label:"Sprint"},
      {key:"qualifying",label:"Qualifying"},
      {key:"race",label:"Grand Prix"}
    ].filter(row => race[row.key + "_start_utc"])
     .sort((a,b) => Date.parse(race[a.key + "_start_utc"]) -
       Date.parse(race[b.key + "_start_utc"]));
    for (const session of sessions) {
      const parts = season.sessionDateTimeParts(race,session.key,code);
      const row = makeNode("div","world-session-row");
      const title = makeNode("span","world-session-name",session.label);
      const when = makeNode("strong","world-session-date",
        parts.weekday + ", " + parts.month + " " + parts.day +
        " · " + parts.hour + ":" + parts.minute + " " + parts.period +
        " " + parts.abbreviation);
      const button = makeNode("button","world-calendar-button","Add to calendar ↧");
      button.type = "button";
      button.setAttribute("aria-label","Add to calendar ↧ " + race.name + " " +
        session.label + " start reminder");
      button.addEventListener("click",function(){ downloadCalendar(race,session.key); });
      row.append(title,when,button);
      list.append(row);
    }
    worldGrid.replaceChildren();
    const featured = Array.from(new Set([code,"new-york","ahmedabad","sydney","venue"]));
    for (const location of featured) {
      const config = season.selectionInfo(location,race);
      const time = season.dateTimeParts(race,location);
      const card = makeNode("div","world-time-card" +
        (location === code ? " is-highlighted" : ""));
      card.append(makeNode("span","world-time-label",config.label));
      card.append(makeNode("strong","world-time-value",time.hour +
        ":" + time.minute + " " + time.period));
      card.append(makeNode("span","world-time-date",time.weekday +
        ", " + time.month + " " + time.day + " · " + time.abbreviation));
      worldGrid.append(card);
    }
    renderCountdown();
  }

  function makeCard(race, next) {
    const isSelected = race.round === selectedRound;
    const card = makeNode("article", "race-card" + (race.sprint ? " is-sprint" : "") +
      (race.round === next ? " is-next" : "") + (isSelected ? " is-selected" : ""));
    const top = makeNode("div", "race-top");
    top.append(makeNode("span", "round", "ROUND " + String(race.round).padStart(2, "0")));
    if (race.sprint) top.append(makeNode("span", "race-badge", "SPRINT"));
    card.append(top);

    // The artwork is selected by fixed CSS rules, not a URL from the
    // embedded JSON document. No DOM-derived text enters an image URL sink.
    const art = makeNode("div", "circuit-art");
    art.setAttribute("role", "img");
    art.setAttribute("aria-label", "Circuit outline for " + race.name);
    art.setAttribute("data-round", String(race.round));
    card.append(art);

    card.append(makeNode("h3", "", race.name));
    card.append(makeNode("div", "circuit-city", race.venue));
    const date = makeNode("div", "race-date");
    date.append(document.createTextNode(weekendLabel(race)));
    if (race.round === next) date.append(makeNode("span", "race-next", "NEXT UP"));
    card.append(date);

    const detail = season.dateTimeParts(race, zoneSelect.value);
    const start = makeNode("div", "race-start");
    start.append(makeNode("span", "race-start-label",
      season.selectionInfo(zoneSelect.value,race).label + " · RACE START"));
    start.append(makeNode("strong", "race-start-time",
      detail.weekday + ", " + detail.month + " " + detail.day +
      " · " + detail.hour + ":" + detail.minute + " " + detail.period + " " + detail.abbreviation));
    card.append(start);

    const expand = makeNode("button", "race-expand", "View sessions");
    expand.type = "button";
    expand.setAttribute("aria-label", "View sessions for " + race.name);
    expand.addEventListener("click", function () {
      selectedRound = race.round;
      renderWorldTimes();
      renderCalendar();
      query("#world-times").scrollIntoView({behavior:"smooth",block:"start"});
    });
    const zoom = makeNode("button", "track-zoom-launch race-zoom-button", "Enlarge circuit");
    zoom.type = "button";
    zoom.setAttribute("data-round",String(race.round));
    zoom.setAttribute("aria-label","Enlarge circuit for " + race.name + " Grand Prix");
    const actions = makeNode("div","race-card-actions");
    actions.append(expand,zoom);
    card.append(actions);
    return card;
  }

  const more = query("#calendar-more");
  const compact = window.matchMedia?.("(max-width: 700px)");
  let expanded = false;
  more.addEventListener("click", function () {
    expanded = !expanded;
    renderCalendar();
  });
  compact?.addEventListener?.("change", function () {
    if (allRaces.length) renderCalendar();
  });

  function renderCalendar() {
    const term = search.value.trim().toLocaleLowerCase();
    const monthValue = month.value;
    const onlySprint = sprint.checked;
    const races = allRaces.filter(function (race) {
      return (!term || race.country?.toLowerCase().includes(term) || race.name.toLocaleLowerCase().includes(term) || race.venue.toLocaleLowerCase().includes(term) || String(race.round) === term) &&
        (!monthValue || race.start_date.slice(5,7) === monthValue) &&
        (!onlySprint || race.sprint);
    });
    // Only create visible cards, so phones skip fetching offscreen SVGs.
    const preview = compact?.matches && !term && !monthValue && !onlySprint && races.length > 4;
    more.hidden = !preview;
    more.setAttribute("aria-expanded", String(expanded));
    more.textContent = expanded ? "Show fewer weekends" : "Show all " + races.length + " weekends";
    const next = nextRound();
    const nextIndex = races.findIndex(race => race.round === next);
    const start = nextIndex < 0 ? 0 : Math.min(nextIndex, Math.max(0, races.length - 4));
    const visible = preview && !expanded ? races.slice(start, start + 4) : races;
    grid.replaceChildren();
    if (!races.length) {
      grid.append(makeNode("p","calendar-fallback","No weekends match those filters. Try another search or month."));
    } else {
      const fragment = document.createDocumentFragment();
      visible.forEach(function (race) { fragment.append(makeCard(race, next)); });
      grid.append(fragment);
    }
    status.textContent = visible.length + " of " + allRaces.length + " published weekends shown" +
      (onlySprint ? " · Sprint weekends only" : "");
  }

  zoneSelect.addEventListener("change", function () {
    if (allRaces.length) {
      renderCalendar();
      renderWorldTimes();
    }
  });

  [search, month, sprint].forEach(function (control) {
    control.addEventListener(control === search ? "input" : "change", function () {
      if (allRaces.length) renderCalendar();
    });
  });

  async function loadCalendar() {
    let data;
    try {
      const embedded = query("#calendar-data");
      if (embedded && embedded.textContent.trim()) {
        // Same-build data, script and track assets. No HTTP race or stale JSON.
        data = JSON.parse(embedded.textContent);
      } else {
        // Fallback for developers serving site/ directly without build_site.py.
        const response = await fetch("data/calendar_2027.json", {cache:"no-store"});
        if (!response.ok) throw new Error("Calendar response: " + response.status);
        data = await response.json();
      }
      if (!season || typeof season.selectionInfo !== "function" ||
          typeof season.upcomingRace !== "function" ||
          data.season !== 2027 || !Array.isArray(data.races) ||
          data.races.length !== 24 ||
          data.races.filter(function (race) { return race.sprint; }).length !== 10 ||
          !data.races.every(season.validRace)) {
        throw new Error("Calendar or JavaScript version mismatch.");
      }
      allRaces = data.races.map(r=>r.track_id==="austin-1"?{...r,name:"Austin, Texas",country:r.name}:r);
      if (data.verified_on) verified.textContent = longFormat.format(parseISO(data.verified_on));
      // Preserve the circuit cards even if a future session-time field or
      // selected-city formatter becomes temporarily unavailable.
      renderCalendar();
      try {
        renderWorldTimes();
      } catch (timingError) {
        query("#world-primary-date").textContent =
          "Some session times are unavailable. The circuit calendar remains accessible.";
        query("#world-countdown-target").textContent = "Timing information unavailable";
        console.warn("Optional race timing could not be displayed:", timingError);
      }
    } catch (error) {
      // Never render unverified dates, but don't leave unexplained blank space.
      grid.replaceChildren();
      const fallback = makeNode("p","calendar-fallback");
      fallback.append(document.createTextNode("The calendar could not load. Please "));
      const link = makeNode("a","","check the official Formula 1 schedule");
      link.href = "https://www.formula1.com/en/racing/2027";
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      fallback.append(link, document.createTextNode("."));
      grid.append(fallback);
      status.textContent = "The calendar is temporarily unavailable.";
      console.warn("Calendar could not be loaded:", error);
    }
  }

  setUpCityPicker();
  if (typeof location !== "undefined") {
    const values = new URLSearchParams(location.search);
    const zone = values.get("city") || values.get("zone");
    if (zone === "venue" || season?.CITIES?.some(c=>c.id===zone)) zoneSelect.value=zone;
    selectedRound = Math.min(24,Math.max(1,parseInt(values.get("round"),10)||1));
    if(values.has("month")) month.value = values.get("month").padStart(2,"0");
    if(values.has("sprint")) sprint.checked = ["1","true"].includes(values.get("sprint"));
    if(values.has("q")) search.value=values.get("q").slice(0,100);
  }
  // Compact countdown changes automatically without rebuilding the race cards.
  setInterval(renderCountdown,1000);
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden) renderCountdown();
  });

  const year = query("#year");
  year.textContent = String(new Date().getFullYear());
  loadCalendar();
}());
