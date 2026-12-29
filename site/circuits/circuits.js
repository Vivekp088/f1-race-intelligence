/* Circuit Passport: no hardcoded race metadata, no dynamic asset paths.
   All 24 reviewed SVGs are rendered by fixed .race-card CSS data-round rules. */
(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof document !== "undefined") api.init();
  if (root) root.F1Passport = api;
})(typeof window !== "undefined" ? window : null, function () {
  "use strict";
  const fixedSource = "https://www.formula1.com/en/racing/2027";
  const $ = id => document.getElementById(id);
  function selectRace(races, round) {
    const n = Number(round);
    return Array.isArray(races) && Number.isInteger(n) && n >= 1 && n <= 24
      ? races.find(item => item.round === n) || null : null;
  }
  function validateCalendar(data, season) {
    if (!data || data.season !== 2027 || !Array.isArray(data.races) ||
        data.races.length !== 24 || !season || !data.races.every(season.validRace) ||
        data.races.filter(x => x.sprint).length !== 10 ||
        new Set(data.races.map(x => x.round)).size !== 24) return null;
    return data.races.slice().sort((a,b) => a.round-b.round);
  }
  function sessionsFor(race) {
    return [{key:"sprint",label:"Sprint"}, {key:"qualifying",label:"Qualifying"},
      {key:"race",label:"Grand Prix"}]
      .filter(s => race && race[s.key + "_start_utc"] &&
        Number.isFinite(Date.parse(race[s.key + "_start_utc"])))
      .sort((a,b) => Date.parse(race[a.key + "_start_utc"]) -
                     Date.parse(race[b.key + "_start_utc"]));
  }
  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = String(text);
    return node;
  }
  let races = [], season = null, selected = null;
  function city() { return $("passport-city").value || season.DEFAULT_CITY; }
  function display(parts) {
    return parts ? parts.weekday + ", " + parts.month + " " + parts.day +
      " · " + parts.hour + ":" + parts.minute + " " + parts.period + " " +
      parts.abbreviation : "Not published";
  }
  function downloadReminder(race, kind) {
    try {
      const content = season.calendarEvent(race,kind);
      const link = document.createElement("a");
      const blob = new Blob([content],{type:"text/calendar;charset=utf-8"});
      const local = URL.createObjectURL(blob);
      link.href = local;
      link.download = "f1-2027-round-" + race.round + "-" + kind + ".ics";
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(local),1000);
    } catch (_) {
      $("passport-status").textContent = "Reminder download unavailable. Confirm times with the official Formula 1 calendar.";
    }
  }
  function updateIndex() {
    for (const link of $("passport-index").children) {
      const active = Number(link.dataset.round) === selected.round;
      link.classList.toggle("active",active);
      link.setAttribute("aria-current",active ? "page" : "false");
    }
  }
  function render(round, recordHistory) {
    const race = selectRace(races,round);
    if (!race) return false;
    selected = race;
    $("passport-detail").hidden = false;
    $("passport-race").value = String(race.round);
    $("passport-round").textContent = "ROUND " + String(race.round).padStart(2,"0");
    $("passport-sprint").textContent = race.sprint ? "SPRINT WEEKEND" : "GRAND PRIX";
    $("passport-track").setAttribute("data-round",String(race.round));
    if ($("profileLink")) $("profileLink").href = "../labs/?lab=SIM-04&round=" + Number(race.round);
    if ($("orbitLink")) $("orbitLink").href = "../studio.html?view=map&venue=" + (race.round-1);
    $("backToTour").href = "../explore.html?round=" + Number(race.round) + "#atlas";
    $("rideTrack").href = $("orbitLink").href;
    $("passport-track-zoom").setAttribute("data-round",String(race.round));
    $("passport-track").setAttribute("aria-label","Reviewed 2027 circuit outline for " + race.name);
    $("passport-title").textContent = race.name + " Grand Prix";
    $("passport-venue").textContent = race.venue;
    window.drawAtlasCard?.(race.round-1);
    $("passport-weekend").textContent = race.start_date + " to " + race.end_date;
    $("passport-zone").textContent = race.venue_timezone;
    $("passport-sprint-fact").textContent = race.sprint ? "Yes" : "No";
    $("passport-race-time").textContent = display(season.dateTimeParts(race,city()));
    const list = $("passport-sessions");
    list.replaceChildren();
    for (const kind of sessionsFor(race)) {
      const item = element("li","passport-session");
      item.append(element("strong","",kind.label));
      item.append(element("span","",display(season.sessionDateTimeParts(race,kind.key,city()))));
      const button = element("button","passport-reminder","Add to calendar ↓");
      button.type = "button";
      button.setAttribute("aria-label","Add to calendar ↓ " + race.name + " " + kind.label);
      button.addEventListener("click",() => downloadReminder(race,kind.key));
      item.append(button);
      list.append(item);
    }
    $("passport-status").textContent = "Round " + race.round +
      " of 24 · Published session times in " + season.selectionInfo(city(),race).label;
    updateIndex();
    if (recordHistory && window.history && window.history.replaceState) {
      const query = new URLSearchParams({round:String(race.round)});
      window.history.replaceState(null,"","?"+query.toString());
    }
    return true;
  }
  function init() {
    try {
      season = window.F1Season;
      const calendarElement = $("calendar-data");
      if (!calendarElement || !calendarElement.textContent.trim())
        throw Error("Verified calendar missing");
      const data = JSON.parse(calendarElement.textContent);
      races = validateCalendar(data,season)?.map(r=>r.track_id==="austin-1"?{...r,name:"Austin, Texas",venue:"Circuit of the Americas"}:r);
      if (!races) throw Error("Calendar validation failed");
      const cityPicker = $("passport-city");
      cityPicker.replaceChildren();
      const allCities = [{id:"venue",city:"Circuit local time"},
        ...season.CITIES.map(item => ({id:item.id,city:item.city}))];
      for (const choice of allCities) {
        const option = element("option","",choice.city);
        option.value = choice.id;
        cityPicker.append(option);
      }
      cityPicker.value = season.DEFAULT_CITY;
      const racePicker = $("passport-race");
      racePicker.replaceChildren();
      const index = $("passport-index");
      index.replaceChildren();
      for (const race of races) {
        const option = element("option","",String(race.round).padStart(2,"0") +
          " · " + race.name + (race.sprint ? " · Sprint":""));
        option.value = String(race.round);
        racePicker.append(option);
        const link = element("a","passport-index-item",String(race.round).padStart(2,"0") +
          " · " + race.name);
        // A fixed internal anchor keeps the link inert to untrusted DOM input;
        // the validated round is written to history in render().
        link.href = "#passport-detail";
        link.dataset.round = String(race.round);
        if(race.sprint)link.append(element("span","sprintTag","SPRINT"));
        link.addEventListener("click",event => {
          event.preventDefault();
          render(race.round,true);
        });
        index.append(link);
      }
      const params = new URLSearchParams(window.location.search);
      const initial = selectRace(races,params.get("round")) ||
        season.upcomingRace(races,Date.now()) || races[0];
      racePicker.addEventListener("change",() => render(Number(racePicker.value),true));
      cityPicker.addEventListener("change",() => {
        if (selected) render(selected.round,false);
      });
      $("passport-source").textContent = "Verified " + data.verified_on +
        " · Session starts are published and subject to change. Race duration estimates are not official.";
      $("passport-official").href = fixedSource;
      render(initial.round,false);
    } catch (_) {
      $("passport-status").textContent = "Circuit details are unavailable. Check the official calendar.";
      $("passport-detail").hidden = true;
    }
  }
  return {selectRace,validateCalendar,sessionsFor,init};
});
