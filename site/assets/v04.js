/* v0.4 Race Weekend Control Center.
   Reuses the verified in-page 2027 calendar and F1Season timezone utilities.
   The banner shows scheduled sessions, never a live race-feed claim. */
(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof document !== "undefined") api.init();
  if (root) root.F1WeekendCenter = api;
})(typeof window !== "undefined" ? window : null, function () {
  "use strict";
  function pickNext(races, now) {
    if (!Array.isArray(races)) return null;
    return races.find(race => Number.isFinite(Date.parse(race.race_start_utc)) &&
      Date.parse(race.race_start_utc) > now) || null;
  }
  function sessionList(race) {
    if (!race) return [];
    return [{kind:"sprint",label:"Sprint"}, {kind:"qualifying",label:"Qualifying"},
      {kind:"race",label:"Grand Prix"}]
      .filter(item => typeof race[item.kind + "_start_utc"] === "string"
        && Number.isFinite(Date.parse(race[item.kind + "_start_utc"])))
      .sort((a,b) => Date.parse(race[a.kind + "_start_utc"]) -
                     Date.parse(race[b.kind + "_start_utc"]));
  }
  function trustedCalendar(data, validator) {
    if (!data || data.season !== 2027 || !Array.isArray(data.races) ||
        data.races.length !== 24 || data.races.filter(r => r.sprint).length !== 10 ||
        typeof validator !== "function" || !data.races.every(validator)) return null;
    const rounds = new Set(data.races.map(r => r.round));
    return rounds.size === 24 ? data.races.slice().sort((a,b)=>a.round-b.round) : null;
  }
  const $ = id => document.getElementById(id);
  function el(tag, className, value) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (value !== undefined) node.textContent = value;
    return node;
  }
  let races = [], season = null, current = null;
  function cityCode() {
    const picker = $("race-zone");
    return picker && picker.value ? picker.value : season.DEFAULT_CITY;
  }
  function dateString(race, kind, city) {
    const parts = season.sessionDateTimeParts(race,kind,city);
    if (!parts) return "Not published";
    return parts.weekday + ", " + parts.month + " " + parts.day +
      " · " + parts.hour + ":" + parts.minute + " " + parts.period +
      " " + parts.abbreviation;
  }
  function renderCountdown() {
    if (document.hidden) return;
    if (!current || !season) return;
    const race = pickNext(races,Date.now());
    if (!race) {
      $("rc-countdown").textContent = "Season completed";
      return;
    }
    if (race.round !== current.round) {
      render();
      return;
    }
    const left = season.countdown(race,Date.now());
    const pad = x=>String(x).padStart(2,"0");
    $("rc-countdown").textContent = left.days + "d " + pad(left.hours) + "h " +
      pad(left.minutes) + "m";
  }
  function render() {
    if (!races.length || !season) return;
    const race = pickNext(races,Date.now());
    current = race;
    const intro = $("rc-intro");
    const times = $("rc-sessions");
    times.replaceChildren();
    if (!race) {
      $("rc-name").textContent = "2027 season complete";
      intro.textContent = "All scheduled 2027 Grands Prix are now in the past. Explore the season archive and historical race analysis.";
      $("rc-countdown").textContent = "Season completed";
      $("rc-track").setAttribute("data-round","0");
      $("rc-zoom").disabled=true;
      $("rc-track").setAttribute("aria-label","No upcoming 2027 circuit");
      $("rc-venue").textContent = "No next scheduled race";
      $("rc-sprint").textContent = "2027 ARCHIVE";
      $("rc-passport").href = "circuits/";
      $("rc-analysis").href = "demo/";
      return;
    }
    const zone = cityCode();
    const selectedCity = season.selectionInfo(zone,race);
    const raceTime = season.dateTimeParts(race,zone);
    $("rc-name").textContent = race.name + " Grand Prix";
    intro.textContent = "Round " + String(race.round).padStart(2,"0") +
      " · " + race.venue + " · " + race.start_date + " to " + race.end_date +
      " · scheduled 2027 weekend";
    $("rc-venue").textContent = race.venue;
    $("rc-sprint").textContent = race.sprint ? "SPRINT WEEKEND" : "GRAND PRIX WEEKEND";
    // The drawing uses fixed reviewed stylesheet selectors by numeric round.
    // Track IDs never enter a dynamic image/source URL.
    $("rc-track").setAttribute("data-round",String(race.round));
    $("rc-zoom").setAttribute("data-round",String(race.round));
    $("rc-zoom").disabled=false;
    $("rc-track").setAttribute("aria-label","Reviewed circuit outline for " + race.name);
    $("rc-city").textContent = selectedCity.label + " · Race start";
    $("rc-time").textContent = raceTime.weekday + ", " + raceTime.month + " " + raceTime.day +
      " · " + raceTime.hour + ":" + raceTime.minute + " " + raceTime.period +
      " " + raceTime.abbreviation;
    $("rc-passport").href = "circuits/?round=" + String(Number(race.round));
    // A future Grand Prix may have no 2025 counterpart (e.g. new venues).
    // Always open the actual historical race directory, not an invented
    // country/year pairing that silently yields no races.
    $("rc-analysis").href = "demo/#historical-library";
    for (const session of sessionList(race)) {
      const row = el("li","rc-session");
      row.append(el("span","rc-session-name",session.label));
      row.append(el("strong","rc-session-time",dateString(race,session.kind,zone)));
      times.append(row);
    }
    renderCountdown();
  }
  function init() {
    try {
      season = window.F1Season;
      const node = $("calendar-data");
      if (!season || !node || !node.textContent.trim()) throw Error("No verified calendar available");
      const data = JSON.parse(node.textContent);
      races = trustedCalendar(data,season.validRace);
      if (!races) throw Error("The 2027 calendar did not pass validation");
      $("rc-source").textContent = "Calendar verified " + data.verified_on +
        " · Times are published starts, subject to revision";
      render();
      const picker = $("race-zone");
      if (picker) picker.addEventListener("change",render);
      setInterval(renderCountdown,60000);
      document.addEventListener("visibilitychange",() => {
        if (!document.hidden) render();
      });
    } catch (_) {
      $("rc-intro").textContent = "Next-race details are unavailable. The full calendar remains accessible below.";
      $("rc-name").textContent = "2027 Race Calendar";
      $("rc-source").textContent = "Check the official Formula 1 schedule for current starts.";
    }
  }
  return {pickNext,sessionList,trustedCalendar,init};
});
