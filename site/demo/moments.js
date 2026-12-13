/* Race Moment Explorer, explainable insights. Recorded events only; no AI or inferred track positions. */
(function (root) {
  "use strict";
  const n = value => {
    if (value === null || value === undefined || value === "" || typeof value === "boolean") return null;
    const converted = Number(value);
    return Number.isFinite(converted) ? converted : null;
  };
  const lapClock = seconds => Number.isFinite(seconds)
    ? Math.floor(seconds / 60) + ":" + (seconds % 60).toFixed(3).padStart(6, "0") : "Unavailable";
  const median = values => {
    const v = values.filter(Number.isFinite).slice().sort((a, b) => a - b);
    if (!v.length) return null;
    const i = Math.floor(v.length / 2);
    return v.length % 2 ? v[i] : (v[i - 1] + v[i]) / 2;
  };

  function raceLapNumbers(laps, drivers) {
    return [...new Set(laps.filter(row => drivers.includes(row.driver))
      .map(row => row.lap)
      .filter(value => Number.isInteger(value) && value >= 1 && value <= 200))].sort((a, b) => a - b);
  }

  function momentRows(state, lap, drivers) {
    if (!Number.isInteger(lap) || lap < 1 || lap > 200) return {timing: [], events: []};
    const byNumber = new Map((state.drivers || []).map(row => [row.number, row.code]));
    const timing = (state.laps || []).filter(row => row.lap === lap && drivers.includes(row.driver))
      .map(row => {
        const stint = (state.stints || []).find(item => {
          const start = n(item.lap_start), end = n(item.lap_end);
          return byNumber.get(n(item.driver_number)) === row.driver
            && Number.isInteger(start) && start <= lap
            && (end === null || end >= lap);
        });
        const compound = stint && /^[A-Z_]{2,20}$/.test(String(stint.compound || "").toUpperCase())
          ? String(stint.compound).toUpperCase() : "Unavailable";
        return {driver: row.driver, lap, duration: row.seconds, formatted: lapClock(row.seconds),
          compound, pitOut: !!row.pitOut, sector1: row.s1, sector2: row.s2, sector3: row.s3,
          trap: row.trap};
      }).sort((a, b) => drivers.indexOf(a.driver) - drivers.indexOf(b.driver));
    const events = [];
    for (const item of state.events || []) {
      if (n(item.lap_number) !== lap || !item.message) continue;
      events.push({source: "OpenF1 race control", description: String(item.message).slice(0, 350)});
    }
    for (const item of state.pits || []) {
      if (n(item.lap_number) !== lap) continue;
      const driver = byNumber.get(n(item.driver_number));
      if (!driver) continue;
      const duration = n(item.pit_duration);
      events.push({source: "OpenF1 pit record",
        description: driver + " pit record" +
        (duration !== null && duration > 0 ? " · published pit duration " + duration.toFixed(2) + " s" : "")});
    }
    for (const item of state.stints || []) {
      if (n(item.lap_start) !== lap || lap <= 1) continue;
      const driver = byNumber.get(n(item.driver_number));
      if (!driver) continue;
      events.push({source: "Inferred stint transition (not a timed pit stop)",
        description: driver + " started a " + String(item.compound || "unknown") + " stint"});
    }
    return {timing, events};
  }

  function automaticInsights(cleanLaps, selectedDrivers) {
    const selected = cleanLaps.filter(row => selectedDrivers.includes(row.driver) && row.clean);
    const stats = [...new Set(selected.map(row => row.driver))].map(driver => {
      const seconds = selected.filter(row => row.driver === driver).map(row => row.seconds);
      const m = median(seconds);
      const avg = seconds.reduce((a, b) => a + b, 0) / seconds.length;
      const variance = seconds.length > 1
        ? seconds.reduce((a, b) => a + (b - avg) ** 2, 0) / (seconds.length - 1) : null;
      return {driver, count: seconds.length, median: m, sd: variance === null ? null : Math.sqrt(variance),
        fastest: Math.min(...seconds)};
    });
    const insights = [];
    const adequate = stats.filter(row => row.count >= 5);
    if (adequate.length > 1) {
      const fastestMedian = adequate.slice().sort((a, b) => a.median - b.median)[0];
      insights.push({label: "Lowest median clean-lap time",
        value: fastestMedian.driver + " · " + lapClock(fastestMedian.median),
        source: fastestMedian.count + " analyzed clean laps; among selected drivers with at least five laps"});
      const mostConsistent = adequate.slice().sort((a, b) => a.sd - b.sd)[0];
      insights.push({label: "Lowest measured lap-time variation",
        value: mostConsistent.driver + " · " + mostConsistent.sd.toFixed(3) + " s SD",
        source: mostConsistent.count + " analyzed clean laps; descriptive only, not a driver ability ranking"});
    }
    if (selected.length) {
      const fastest = selected.slice().sort((a, b) => a.seconds - b.seconds)[0];
      insights.push({label: "Fastest selected clean lap",
        value: fastest.driver + " · Lap " + fastest.lap + " · " + lapClock(fastest.seconds),
        source: "Recorded OpenF1 lap time; qualifying pace and track position are not inferred"});
    }
    return insights;
  }

  const api = {raceLapNumbers, momentRows, automaticInsights, lapClock};
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof document === "undefined") return;

  const $ = id => document.getElementById(id);
  function dom(tag, value, className) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    el.textContent = String(value);
    return el;
  }
  let loadedRace = null;
  let context = null;

  function renderMoment() {
    if (!context) return;
    const {state, first, second} = context;
    const lap = n($("moment-lap").value);
    const moment = momentRows(state, lap, [first, second]);
    const timing = $("moment-body");
    timing.replaceChildren();
    for (const row of moment.timing) {
      const tr = document.createElement("tr");
      for (const value of [row.driver, row.formatted, row.compound,
        row.pitOut ? "Pit-out" : "Recorded", lapClock(row.sector1),
        lapClock(row.sector2), lapClock(row.sector3)]) {
        tr.append(dom("td", value));
      }
      timing.append(tr);
    }
    $("moment-status").textContent = moment.timing.length
      ? "Recorded lap durations and published sectors. Same-numbered laps are not synchronized car positions."
      : "No published laps for this selection.";
    const events = $("moment-activity");
    events.replaceChildren();
    for (const row of moment.events) {
      const item = dom("li", row.description);
      item.append(dom("small", "Source: " + row.source));
      events.append(item);
    }
    $("moment-events-note").textContent = moment.events.length
      ? moment.events.length + " event records around this numbered lap. Timestamps are not synchronized to telemetry."
      : "No published race-control, pit or stint-transition records for this lap.";
  }

  function render(state, first, second, normalizedCleanLaps) {
    const identity = String(state.session.session_key || "") + ":" + String(state.session.date_start || "");
    context = {state, first, second};
    const picker = $("moment-lap");
    const valid = raceLapNumbers(state.laps, [first, second]);
    const shared = new URLSearchParams(location.search);
    const requested = state.raceValue === shared.get("race") ? n(shared.get("lap")) : null;
    const previous = loadedRace === identity ? n(picker.value) : requested;
    picker.replaceChildren();
    for (const lap of valid) {
      const option = dom("option", "Lap " + lap);
      option.value = String(lap);
      picker.append(option);
    }
    picker.disabled = !valid.length;
    if (valid.length) picker.value = String(valid.includes(previous) ? previous : valid[0]);
    loadedRace = identity;
    renderMoment();

    const insightList = $("insights-list");
    insightList.replaceChildren();
    const insights = automaticInsights(normalizedCleanLaps, [first, second]);
    for (const insight of insights) {
      const li = document.createElement("li");
      li.append(dom("strong", insight.label), dom("span", insight.value), dom("small", insight.source));
      insightList.append(li);
    }
    $("insights-note").textContent = insights.length
      ? "All insights are deterministic summaries of selected published data, with explicit sample limits."
      : "Insufficient clean laps to produce selected-driver insights. No results were estimated.";
  }

  function selectLap(lap) {
    const picker = $("moment-lap");
    if (![...picker.options].some(option => option.value === String(lap))) return false;
    picker.value = String(lap);
    renderMoment();
    return true;
  }

  function init() {
    $("moment-lap").addEventListener("change", () => {
      renderMoment();
      root.F1DemoV03?.shareUrl();
    });
  }
  Object.assign(api, {render, init, selectLap});
  root.F1DemoMoments = api;
}(typeof window !== "undefined" ? window : {}));
