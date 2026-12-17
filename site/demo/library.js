/* Historical Race Library, OpenF1 meetings, 2023+.
   A meeting is a candidate race; a completed Race session is verified by demo.js.
   Pure normalization stays testable without network or browser dependencies. */
(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof document !== "undefined") api.init();
  if (root) root.F1RaceLibrary = api;
})(typeof window !== "undefined" ? window : null, function () {
  "use strict";
  const API = "https://api.openf1.org/v1/meetings";
  const CACHE_MS = 15 * 60 * 1000;
  const cache = new Map();
  const $ = id => document.getElementById(id);
  function validYear(value, currentYear) {
    const year = Number(value);
    return Number.isInteger(year) && year >= 2023 && year <= currentYear ? year : null;
  }
  function normalizeMeetings(rows, year, now = Date.now()) {
    if (!Array.isArray(rows)) return [];
    const seen = new Set(), result = [];
    for (const row of rows) {
      if (!row || typeof row !== "object") continue;
      const key = Number(row.meeting_key);
      const name = String(row.meeting_name || "").trim();
      const country = String(row.country_name || "").trim();
      const start = Date.parse(row.date_start || "");
      // Only public past Grand Prix meetings; never classify testing as a race.
      if (!Number.isSafeInteger(key) || key < 1 || key > 9999999 ||
          !/Grand Prix/i.test(name) || name.length > 110 || !country ||
          country.length > 75 || !Number.isFinite(start) || start >= now ||
          seen.has(key)) continue;
      seen.add(key);
      result.push({key,year,country,name,date_start:new Date(start).toISOString()});
    }
    return result.sort((a,b) => a.date_start.localeCompare(b.date_start));
  }
  function filterMeetings(rows, term) {
    const query = String(term || "").trim().toLocaleLowerCase();
    return !query ? rows.slice() : rows.filter(row =>
      (row.name + " " + row.country).toLocaleLowerCase().includes(query));
  }
  function selectedOption(meeting) {
    return String(meeting.year) + "|" + meeting.country + "|" + String(meeting.key);
  }
  function element(tag, text) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = String(text);
    return node;
  }
  let currentRows = [];
  let generation = 0;
  function status(text, mode) {
    $("library-status").textContent = text;
    $("library-status").dataset.state = mode || "idle";
  }
  function renderList() {
    const matches = filterMeetings(currentRows,$("library-search").value);
    const list = $("library-meeting");
    const previous = list.value;
    list.replaceChildren();
    const empty = element("option","Select a completed Grand Prix weekend");
    empty.value = "";
    list.append(empty);
    for (const meeting of matches) {
      const option = element("option",meeting.name + " · " +
        meeting.date_start.slice(0,10) + " · " + meeting.country);
      option.value = String(meeting.key);
      list.append(option);
    }
    if (matches.some(m => String(m.key) === previous)) list.value = previous;
    $("library-count").textContent = matches.length + " past Grand Prix meetings found" +
      (matches.length !== currentRows.length ? " · filtered from " + currentRows.length : "") + ".";
    $("library-use").disabled = !matches.length;
  }
  async function loadYear(year, preferred) {
    const allowed = validYear(year,new Date().getUTCFullYear());
    if (allowed === null) {
      status("Choose a valid historical season from 2023 onward.","error");
      return false;
    }
    const token = ++generation;
    $("library-find").disabled = true;
    $("library-use").disabled = true;
    status("Finding OpenF1 meetings for " + allowed + "…","loading");
    try {
      const cached = cache.get(allowed);
      let raw;
      if (window.Archive?.races.some(x=>x.year===allowed)){
        raw=window.Archive.races.filter(x=>x.year===allowed).map(x=>({meeting_key:x.meeting,meeting_name:x.city+" Grand Prix",country_name:x.country,date_start:x.start}));
      } else if (cached && Date.now()-cached.at < CACHE_MS) raw = cached.rows;
      else {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 15000);
        try {
          const url = new URL(API);
          url.searchParams.set("year",String(allowed));
          const response = await fetch(url.toString(),{
            signal:controller.signal,credentials:"omit",mode:"cors"
          });
          if (response.status === 429) throw Error("OpenF1 rate limit reached. Try again later.");
          if (!response.ok) throw Error("Historical meeting directory temporarily unavailable (HTTP " + response.status + ").");
          raw = await response.json();
          if (!Array.isArray(raw)) throw Error("Unexpected OpenF1 response.");
          cache.set(allowed,{at:Date.now(),rows:raw});
        } finally { clearTimeout(timer); }
      }
      if (token !== generation || Number($("library-year").value) !== allowed) return false;
      currentRows = normalizeMeetings(raw,allowed,Date.now());
      if (preferred?.country) $("library-search").value = preferred.country;
      renderList();
      if (preferred) {
        const matching = currentRows.filter(m =>
          (preferred.key !== null && m.key === preferred.key) ||
          (preferred.key === null && m.country.toLocaleLowerCase() === String(preferred.country || "").toLocaleLowerCase()));
        if (matching.length === 1) {
          $("library-search").value = "";
          renderList();
          $("library-meeting").value = String(matching[0].key);
        }
      }
      status(currentRows.length
        ? "Choose a meeting below, then open it in the existing historical analyzer."
        : "No eligible past Grand Prix meetings were published for this season.","success");
      return true;
    } catch (error) {
      if (token !== generation) return false;
      currentRows = [];
      renderList();
      status(error.name === "AbortError" ? "Request timed out. Try another season or retry." :
        error instanceof TypeError ? "Cannot reach OpenF1. Check your connection and browser permissions." :
        (error.message || "OpenF1 directory unavailable."),"error");
      return false;
    } finally {
      if (token === generation) $("library-find").disabled = false;
    }
  }
  function selectMeeting() {
    if ($("load-race").disabled) {
      status("Wait for the current race to finish loading, then open this meeting.","idle");
      return false;
    }
    const key = Number($("library-meeting").value);
    const meeting = currentRows.find(x => x.key === key);
    if (!meeting) {
      status("Choose a meeting from the list first.","error");
      return false;
    }
    const selector = $("race-select");
    const value = selectedOption(meeting);
    let option = [...selector.options].find(x => x.value === value);
    if (!option) {
      option = element("option",meeting.year + " · " + meeting.name);
      option.value = value;
      option.dataset.meetingKey = String(meeting.key);
      option.dataset.meetingName = meeting.name;
      selector.append(option);
    }
    selector.value = value;
    status(meeting.name + " selected. Loading the verified completed Race session…","success");
    $("load-race").click();
    return true;
  }
  function init() {
    const yearSelector = $("library-year");
    const current = new Date().getUTCFullYear();
    yearSelector.replaceChildren();
    for (let year=current;year>=2023;year--) {
      const option = element("option",String(year));
      option.value = String(year);
      yearSelector.append(option);
    }
    yearSelector.value = String(Math.min(current,window.Archive?.races.at(-1).year||2025));
    $("library-find").addEventListener("click",() => loadYear(yearSelector.value));
    yearSelector.addEventListener("change",() => {
      generation += 1;
      $("library-find").disabled = false;
      currentRows = [];
      $("library-search").value = "";
      renderList();
      status("Click Find races to load the selected season.","idle");
    });
    $("library-search").addEventListener("input",renderList);
    $("library-use").addEventListener("click",selectMeeting);
    renderList();
    const params = new URLSearchParams(window.location.search);
    const rawRace = params.get("race");
    const parts = rawRace ? rawRace.split("|") : [];
    const key = parts.length === 3 && /^\d+$/.test(parts[2]) ? Number(parts[2]) : null;
    const deepYear = validYear(params.get("year") || (key !== null ? parts[0] : null),current);
    const country = params.get("country") || (key !== null ? parts[1] : "");
    if (window.Archive && key && window.Archive.races.some(x=>x.meeting===key))return;
    if (deepYear !== null || key !== null) {
      const year = deepYear !== null ? deepYear : Math.min(current,window.Archive?.races.at(-1).year||2025);
      yearSelector.value = String(year);
      loadYear(year,{key,country}).then(loaded => {
        if (loaded && key !== null && params.get("open") === "1" &&
            Number($("library-meeting").value) === key) selectMeeting();
      });
    }
  }
  return {validYear,normalizeMeetings,filterMeetings,selectedOption,init};
});
