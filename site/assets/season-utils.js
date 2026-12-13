/* Pure race-time helpers for the 2027 Circuit Explorer.
   The verified UTC instant is sourced from data/calendar_2027.json,
   NOT calculated from browser/visitor timezone assumptions. */
(function (root, factory) {
  const helpers = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = helpers;
  if (root) root.F1Season = helpers;
})(typeof window !== "undefined" ? window : null, function () {
  "use strict";
  const ZONES = Object.freeze({
    us: {label:"US Eastern", tz:"America/New_York", description:"New York / New Jersey"},
    india: {label:"India", tz:"Asia/Kolkata", description:"IST"},
    aus: {label:"Australia", tz:"Australia/Sydney", description:"Sydney time"},
    venue: {label:"Circuit local", tz:null, description:"At the Grand Prix"},
  });
  const TRACK_ID = /^[a-z][a-z0-9-]*-[0-9]+$/;
  function validRace(race) {
    return race && Number.isInteger(race.round) && race.round >= 1 && race.round <= 24 &&
      typeof race.race_start_utc === "string" &&
      /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00Z$/.test(race.race_start_utc) &&
      Number.isFinite(Date.parse(race.race_start_utc)) &&
      typeof race.venue_timezone === "string" &&
      typeof race.track_id === "string" && TRACK_ID.test(race.track_id);
  }
  function zoneFor(code, race) {
    if (!Object.hasOwn(ZONES, code)) throw new RangeError("Unsupported time zone");
    if (!validRace(race)) throw new TypeError("Race data is incomplete");
    return code === "venue" ? race.venue_timezone : ZONES[code].tz;
  }
  function dateTimeParts(race, code, locale = "en-US") {
    const tz = zoneFor(code, race);
    const date = new Date(race.race_start_utc);
    const fmt = new Intl.DateTimeFormat(locale, {
      timeZone: tz, weekday: "short", month:"short", day:"numeric", hour:"numeric",
      minute:"2-digit", hour12:true, timeZoneName:"short"
    });
    const parts = fmt.formatToParts(date);
    const obj = Object.fromEntries(parts.filter(x => x.type !== "literal").map(x => [x.type, x.value]));
    return {
      weekday: obj.weekday, month: obj.month, day: obj.day,
      hour: obj.hour, minute: obj.minute, period: obj.dayPeriod,
      abbreviation: obj.timeZoneName || "", formatted:fmt.format(date), tz
    };
  }
  function shortTime(race, code) {
    const x = dateTimeParts(race, code);
    return x.hour + ":" + x.minute + " " + x.period + (x.abbreviation ? " " + x.abbreviation : "");
  }
  function dateAndTime(race, code) {
    return dateTimeParts(race, code).formatted;
  }
  function calendarAsset(race) {
    if (!validRace(race)) return null;
    return "assets/tracks/" + race.track_id + ".svg";
  }
  return {ZONES, validRace, zoneFor, dateTimeParts, shortTime, dateAndTime, calendarAsset};
});
