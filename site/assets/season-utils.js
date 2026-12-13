/* Pure, dependency-free Formula 1 calendar utilities.
   Session instants are sourced from the verified 2027 JSON and displayed using
   IANA timezone identifiers. No location, account or browser permissions. */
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
    venue: {label:"Circuit local", tz:null, description:"At the Grand Prix"}
  });
  // Curated, explicit city list: no geolocation or personal data.
  const CITIES = Object.freeze([
    {id:"new-york",city:"New York / New Jersey",region:"United States",tz:"America/New_York"},
    {id:"chicago",city:"Chicago",region:"United States",tz:"America/Chicago"},
    {id:"denver",city:"Denver",region:"United States",tz:"America/Denver"},
    {id:"los-angeles",city:"Los Angeles",region:"United States",tz:"America/Los_Angeles"},
    {id:"phoenix",city:"Phoenix",region:"United States",tz:"America/Phoenix"},
    {id:"miami",city:"Miami",region:"United States",tz:"America/New_York"},
    {id:"toronto",city:"Toronto",region:"Canada",tz:"America/Toronto"},
    {id:"vancouver",city:"Vancouver",region:"Canada",tz:"America/Vancouver"},
    {id:"ahmedabad",city:"Ahmedabad",region:"India",tz:"Asia/Kolkata"},
    {id:"mumbai",city:"Mumbai",region:"India",tz:"Asia/Kolkata"},
    {id:"new-delhi",city:"New Delhi",region:"India",tz:"Asia/Kolkata"},
    {id:"bengaluru",city:"Bengaluru",region:"India",tz:"Asia/Kolkata"},
    {id:"hyderabad",city:"Hyderabad",region:"India",tz:"Asia/Kolkata"},
    {id:"kolkata",city:"Kolkata",region:"India",tz:"Asia/Kolkata"},
    {id:"sydney",city:"Sydney",region:"Australia",tz:"Australia/Sydney"},
    {id:"melbourne",city:"Melbourne",region:"Australia",tz:"Australia/Melbourne"},
    {id:"brisbane",city:"Brisbane",region:"Australia",tz:"Australia/Brisbane"},
    {id:"adelaide",city:"Adelaide",region:"Australia",tz:"Australia/Adelaide"},
    {id:"perth",city:"Perth",region:"Australia",tz:"Australia/Perth"},
    {id:"london",city:"London",region:"Europe",tz:"Europe/London"},
    {id:"paris",city:"Paris",region:"Europe",tz:"Europe/Paris"},
    {id:"madrid",city:"Madrid",region:"Europe",tz:"Europe/Madrid"},
    {id:"berlin",city:"Berlin",region:"Europe",tz:"Europe/Berlin"},
    {id:"singapore",city:"Singapore",region:"Asia & Middle East",tz:"Asia/Singapore"},
    {id:"tokyo",city:"Tokyo",region:"Asia & Middle East",tz:"Asia/Tokyo"},
    {id:"dubai",city:"Dubai",region:"Asia & Middle East",tz:"Asia/Dubai"},
    {id:"abu-dhabi",city:"Abu Dhabi",region:"Asia & Middle East",tz:"Asia/Dubai"},
    {id:"auckland",city:"Auckland",region:"Pacific",tz:"Pacific/Auckland"},
    {id:"sao-paulo",city:"São Paulo",region:"Americas",tz:"America/Sao_Paulo"},
    {id:"mexico-city",city:"Mexico City",region:"Americas",tz:"America/Mexico_City"}
  ]);
  const DEFAULT_CITY = "new-york";
  const CITY_BY_ID = new Map(CITIES.map(city => [city.id, city]));
  const TRACK_ID = /^[a-z][a-z0-9-]*-[0-9]+$/;
  const SESSION_KEYS = Object.freeze({race:"race_start_utc",qualifying:"qualifying_start_utc",sprint:"sprint_start_utc"});

  function validRace(race) {
    return !!race && Number.isInteger(race.round) && race.round >= 1 && race.round <= 24 &&
      typeof race.race_start_utc === "string" &&
      /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00Z$/.test(race.race_start_utc) &&
      Number.isFinite(Date.parse(race.race_start_utc)) &&
      typeof race.venue_timezone === "string" &&
      typeof race.track_id === "string" && TRACK_ID.test(race.track_id);
  }

  function selectionInfo(code, race) {
    if (!validRace(race)) throw new TypeError("Race data is incomplete");
    if (code === "venue") return {label:"Circuit local · " + race.venue, tz:race.venue_timezone};
    if (Object.prototype.hasOwnProperty.call(ZONES, code)) return ZONES[code];
    const found = CITY_BY_ID.get(code);
    if (!found) throw new RangeError("Unsupported time zone or city");
    return {label:found.city, tz:found.tz, description:found.region};
  }
  function zoneFor(code, race) { return selectionInfo(code, race).tz; }

  function formatInstant(iso, race, code, locale = "en-US") {
    if (typeof iso !== "string" || !Number.isFinite(Date.parse(iso))) {
      throw new TypeError("Session time is not available");
    }
    const tz = zoneFor(code, race);
    const fmt = new Intl.DateTimeFormat(locale, {
      timeZone:tz, weekday:"short", month:"short", day:"numeric", year:"numeric",
      hour:"numeric", minute:"2-digit", hour12:true, timeZoneName:"short"
    });
    const pieces = fmt.formatToParts(new Date(iso));
    const parts = Object.fromEntries(pieces.filter(x => x.type !== "literal").map(x => [x.type, x.value]));
    return {
      weekday:parts.weekday, month:parts.month, day:parts.day, year:parts.year,
      hour:parts.hour, minute:parts.minute, period:parts.dayPeriod,
      abbreviation:parts.timeZoneName || "", formatted:fmt.format(new Date(iso)), tz
    };
  }
  function dateTimeParts(race, code, locale = "en-US") {
    if (!validRace(race)) throw new TypeError("Race data is incomplete");
    return formatInstant(race.race_start_utc, race, code, locale);
  }
  function sessionDateTimeParts(race, session, code) {
    if (!Object.prototype.hasOwnProperty.call(SESSION_KEYS,session)) throw new RangeError("Unknown session type");
    const iso = race[SESSION_KEYS[session]];
    return iso ? formatInstant(iso, race, code) : null;
  }
  function shortTime(race, code) {
    const p = dateTimeParts(race,code);
    return p.hour + ":" + p.minute + " " + p.period + (p.abbreviation ? " " + p.abbreviation : "");
  }
  function dateAndTime(race,code) { return dateTimeParts(race,code).formatted; }

  function upcomingRace(races, now = Date.now()) {
    const t = now instanceof Date ? now.getTime() : Number(now);
    if (!Number.isFinite(t) || !Array.isArray(races)) return null;
    return races.filter(validRace).find(race => Date.parse(race.race_start_utc) > t) || null;
  }
  function countdown(race, now = Date.now()) {
    if (!validRace(race)) throw new TypeError("Race data is incomplete");
    const t = now instanceof Date ? now.getTime() : Number(now);
    if (!Number.isFinite(t)) throw new TypeError("Invalid clock");
    const milliseconds = Math.max(0, Date.parse(race.race_start_utc) - t);
    const seconds = Math.floor(milliseconds/1000);
    return {completed:milliseconds === 0, days:Math.floor(seconds/86400),
      hours:Math.floor(seconds%86400/3600), minutes:Math.floor(seconds%3600/60),
      seconds:seconds%60};
  }
  function calendarAsset(race) {
    return validRace(race) ? "assets/tracks/" + race.track_id + ".svg" : null;
  }
  function icsEscape(s) {
    return String(s).replace(/\\/g,"\\\\").replace(/\n/g,"\\n").replace(/,/g,"\\,").replace(/;/g,"\\;");
  }
  function calendarEvent(race, session = "race") {
    if (!validRace(race) || !Object.prototype.hasOwnProperty.call(SESSION_KEYS,session)) {
      throw new TypeError("Invalid calendar event");
    }
    const iso = race[SESSION_KEYS[session]];
    if (!iso) throw new TypeError("This session is not scheduled");
    const start = new Date(iso);
    const end = new Date(start.getTime() + (session === "race" ? 2 : 1)*3600000);
    const stamp = d => d.toISOString().replace(/[-:]/g,"").replace(/\.\d{3}Z$/,"Z");
    const label = session === "race" ? "Grand Prix" : session === "sprint" ? "Sprint" : "Qualifying";
    const eventId = "2027-f1-" + race.round + "-" + session + "@f1-race-intelligence";
    const lines = [
      "BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//F1 Race Intelligence//Race start reminders//EN",
      "CALSCALE:GREGORIAN","METHOD:PUBLISH","BEGIN:VEVENT",
      "UID:"+eventId,"DTSTAMP:"+stamp(start),"DTSTART:"+stamp(start),"DTEND:"+stamp(end),
      "SUMMARY:"+icsEscape("F1 " + race.name + " " + label),
      "DESCRIPTION:"+icsEscape("Official published start time. Calendar end is an estimated block, not a scheduled finish. Verify any changes with formula1.com."),
      "BEGIN:VALARM","TRIGGER:-PT30M","ACTION:DISPLAY",
      "DESCRIPTION:"+icsEscape("F1 " + race.name + " " + label + " in 30 minutes"),
      "END:VALARM","END:VEVENT","END:VCALENDAR"
    ];
    // RFC 5545 requires CRLF and a maximum of 75 UTF-8 octets per physical line.
    const folded = [];
    for (const line of lines) {
      let current = "";
      for (const character of line) {
        if (new TextEncoder().encode(current + character).length > 75) {
          folded.push(current);
          current = " ";
        }
        current += character;
      }
      folded.push(current);
    }
    return folded.join("\r\n") + "\r\n";
  }
  return {ZONES,CITIES,DEFAULT_CITY,validRace,selectionInfo,zoneFor,formatInstant,
    dateTimeParts,sessionDateTimeParts,shortTime,dateAndTime,upcomingRace,countdown,
    calendarAsset,calendarEvent};
});
