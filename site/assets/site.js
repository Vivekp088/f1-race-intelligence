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
    navToggle.setAttribute("aria-label", "Open navigation");
  }

  navToggle.addEventListener("click", function () {
    const opened = nav.classList.toggle("is-open");
    navToggle.setAttribute("aria-expanded", String(opened));
    navToggle.setAttribute("aria-label", opened ? "Close navigation" : "Open navigation");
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

  copyButton.addEventListener("click", async function () {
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
  const now = new Date();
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
    const nowMidday = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 12);
    const upcoming = allRaces.find(function (race) {
      return parseISO(race.end_date).getTime() >= nowMidday;
    });
    return upcoming ? upcoming.round : null;
  }

  function makeNode(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }

  function renderWorldTimes() {
    if (!allRaces.length || !season) return;
    const race = allRaces.find(row => row.round === selectedRound) || allRaces[0];
    worldTitle.textContent = race.name + " Grand Prix · Round " + String(race.round).padStart(2, "0");
    worldSubtitle.textContent = race.venue + " · Official Grand Prix start · " +
      weekendLabel(race) + " race weekend";
    worldGrid.replaceChildren();
    const fragment = document.createDocumentFragment();
    for (const code of ["venue", "us", "india", "aus"]) {
      const detail = season.dateTimeParts(race, code);
      const config = season.ZONES[code];
      const card = makeNode("div", "world-time-card" + (zoneSelect.value === code ? " is-highlighted" : ""));
      card.append(makeNode("span", "world-time-label", config.label));
      card.append(makeNode("strong", "world-time-value", detail.hour + ":" + detail.minute + " " + detail.period));
      card.append(makeNode("span", "world-time-date",
        detail.weekday + ", " + detail.month + " " + detail.day + " · " + detail.abbreviation));
      card.append(makeNode("span", "world-time-location",
        code === "venue" ? race.venue : config.description));
      fragment.append(card);
    }
    worldGrid.append(fragment);
  }

  function makeCard(race, next) {
    const isSelected = race.round === selectedRound;
    const card = makeNode("article", "race-card" + (race.sprint ? " is-sprint" : "") +
      (race.round === next ? " is-next" : "") + (isSelected ? " is-selected" : ""));
    const top = makeNode("div", "race-top");
    top.append(makeNode("span", "round", "ROUND " + String(race.round).padStart(2, "0")));
    if (race.sprint) top.append(makeNode("span", "race-badge", "SPRINT"));
    card.append(top);

    const art = makeNode("img", "circuit-art");
    art.src = season.calendarAsset(race);
    art.alt = "Static reference circuit outline for " + race.venue;
    art.loading = "lazy";
    art.decoding = "async";
    art.width = 500;
    art.height = 500;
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
      (season.ZONES[zoneSelect.value].label || "Race") + " · RACE START"));
    start.append(makeNode("strong", "race-start-time",
      detail.weekday + ", " + detail.month + " " + detail.day +
      " · " + detail.hour + ":" + detail.minute + " " + detail.period + " " + detail.abbreviation));
    card.append(start);

    const expand = makeNode("button", "race-expand", "Compare world times ↗");
    expand.type = "button";
    expand.setAttribute("aria-label", "See official start time for " + race.name + " in four time zones");
    expand.addEventListener("click", function () {
      selectedRound = race.round;
      renderWorldTimes();
      renderCalendar();
      query("#world-times").scrollIntoView({behavior:"smooth",block:"start"});
    });
    card.append(expand);
    return card;
  }

  function renderCalendar() {
    const term = search.value.trim().toLocaleLowerCase();
    const monthValue = month.value;
    const onlySprint = sprint.checked;
    const races = allRaces.filter(function (race) {
      return (!term || race.name.toLocaleLowerCase().includes(term) || String(race.round) === term) &&
        (!monthValue || race.start_date.slice(5,7) === monthValue) &&
        (!onlySprint || race.sprint);
    });
    grid.replaceChildren();
    if (!races.length) {
      grid.append(makeNode("p","calendar-fallback","No weekends match those filters. Try another search or month."));
    } else {
      const next = nextRound();
      const fragment = document.createDocumentFragment();
      races.forEach(function (race) { fragment.append(makeCard(race, next)); });
      grid.append(fragment);
    }
    status.textContent = races.length + " of " + allRaces.length + " published weekends shown" +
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
    try {
      const response = await fetch("data/calendar_2027.json", {cache:"no-cache"});
      if (!response.ok) throw new Error("Calendar response: " + response.status);
      const data = await response.json();
      if (!season || data.season !== 2027 || !Array.isArray(data.races) || data.races.length !== 24 ||
          data.races.filter(function (race) { return race.sprint; }).length !== 10 ||
          !data.races.every(season.validRace)) {
        throw new Error("Unexpected calendar format");
      }
      allRaces = data.races;
      if (data.verified_on) verified.textContent = longFormat.format(parseISO(data.verified_on));
      renderCalendar();
      renderWorldTimes();
    } catch (error) {
      // Fail visibly instead of showing invented or possibly outdated race dates.
      grid.replaceChildren();
      const fallback = makeNode("p","calendar-fallback");
      fallback.append(document.createTextNode("The calendar is unavailable right now. Please "));
      const link = makeNode("a","","check the official Formula 1 schedule");
      link.href = "https://www.formula1.com/en/racing/2027";
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      fallback.append(link, document.createTextNode("."));
      grid.append(fallback);
      status.textContent = "Unable to load the published calendar data.";
      console.warn("Calendar could not be loaded:", error.message);
    }
  }

  const year = query("#year");
  year.textContent = String(new Date().getFullYear());
  loadCalendar();
}());
