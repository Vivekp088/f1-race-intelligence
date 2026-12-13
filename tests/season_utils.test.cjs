"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const {ZONES, validRace, dateTimeParts, calendarAsset, dateAndTime} = require("../site/assets/season-utils.js");

const bahrain = {
  round:1, name:"Bahrain", venue:"Sakhir", track_id:"bahrain-1",
  venue_timezone:"Asia/Bahrain",race_start_utc:"2027-03-14T15:00:00Z",
};
const melbourne = {
  round:3, name:"Australia",venue:"Melbourne",track_id:"melbourne-2",
  venue_timezone:"Australia/Melbourne",race_start_utc:"2027-04-04T05:00:00Z",
};
const vegas = {
  round:22, name:"Las Vegas",venue:"Las Vegas",track_id:"las-vegas-1",
  venue_timezone:"America/Los_Angeles",race_start_utc:"2027-11-21T04:00:00Z",
};

test("race start is valid and track filenames are allowlisted", () => {
  assert.equal(validRace(bahrain), true);
  assert.equal(calendarAsset(bahrain), "assets/tracks/bahrain-1.svg");
  assert.equal(validRace({...bahrain,track_id:"../evil"}), false);
  assert.equal(calendarAsset({...bahrain,track_id:"../evil"}), null);
});

test("Bahrain starts at 11am US Eastern and 8:30pm IST", () => {
  const us = dateTimeParts(bahrain, "us");
  const india = dateTimeParts(bahrain, "india");
  assert.equal(us.hour, "11");
  assert.equal(us.minute, "00");
  assert.equal(us.period, "AM");
  assert.equal(india.hour, "8");
  assert.equal(india.minute, "30");
  assert.equal(india.period, "PM");
  assert.equal(ZONES.venue.label, "Circuit local");
});

test("Australia DST switches to standard time before the April race", () => {
  const aus = dateTimeParts(melbourne,"aus");
  assert.equal(aus.day, "4");
  assert.equal(aus.hour, "3");
  assert.equal(aus.period, "PM");
  assert.ok(dateAndTime(melbourne,"venue").includes("Apr"));
});

test("Las Vegas converts correctly across midnight to India", () => {
  const us = dateTimeParts(vegas,"us");
  const india = dateTimeParts(vegas,"india");
  const aus = dateTimeParts(vegas,"aus");
  assert.equal(us.day,"20");
  assert.equal(us.hour,"11");
  assert.equal(us.period,"PM");
  assert.equal(india.day,"21");
  assert.equal(india.hour,"9");
  assert.equal(india.minute,"30");
  assert.equal(aus.day,"21");
});

test("reject invalid timezone selection and incomplete data", () => {
  assert.throws(() => dateTimeParts(bahrain,"invalid"), /Unsupported/);
  assert.throws(() => dateTimeParts({name:"no time"},"us"), /incomplete/);
});


test("city dropdown includes major US, India, Australia, Europe and Asian cities", () => {
  const {CITIES,DEFAULT_CITY,selectionInfo} = require("../site/assets/season-utils.js");
  assert.equal(DEFAULT_CITY,"new-york");
  for(const id of ["new-york","los-angeles","phoenix","ahmedabad","mumbai",
       "new-delhi","sydney","melbourne","brisbane","perth","london","singapore","dubai"]) {
    assert.ok(CITIES.some(c => c.id === id),"Missing "+id);
    assert.ok(selectionInfo(id,bahrain).tz.includes("/"));
  }
  assert.equal(selectionInfo("ahmedabad",bahrain).tz,selectionInfo("mumbai",bahrain).tz);
  assert.notEqual(selectionInfo("sydney",bahrain).tz,selectionInfo("brisbane",bahrain).tz);
});

test("city conversions handle DST and dates without assuming fixed US or Australian offsets", () => {
  const {dateTimeParts,sessionDateTimeParts} = require("../site/assets/season-utils.js");
  const ny = dateTimeParts(bahrain,"new-york");
  const la = dateTimeParts(bahrain,"los-angeles");
  const india = dateTimeParts(bahrain,"ahmedabad");
  assert.equal(ny.hour,"11");
  assert.equal(ny.period,"AM");
  assert.equal(la.hour,"8");
  assert.equal(la.period,"AM");
  assert.equal(india.hour,"8");
  assert.equal(india.minute,"30");
  assert.equal(india.period,"PM");
  const melbourneQual = {...melbourne,qualifying_start_utc:"2027-04-03T05:00:00Z"};
  assert.equal(sessionDateTimeParts(melbourneQual,"qualifying","melbourne").hour,"4");
  assert.equal(sessionDateTimeParts(melbourneQual,"qualifying","melbourne").period,"PM");
  assert.equal(dateTimeParts(melbourneQual,"melbourne").hour,"3");
  assert.equal(dateTimeParts(melbourneQual,"brisbane").hour,"3");
  assert.equal(sessionDateTimeParts(melbourneQual,"sprint","sydney"),null);
});

test("race selection and countdown select the next official start", () => {
  const {upcomingRace,countdown} = require("../site/assets/season-utils.js");
  const races=[bahrain,melbourne,vegas];
  const before=Date.parse("2027-03-14T14:00:00Z");
  assert.equal(upcomingRace(races,before).name,"Bahrain");
  assert.deepEqual(countdown(bahrain,before),{
    completed:false,days:0,hours:1,minutes:0,seconds:0
  });
  assert.equal(upcomingRace(races,Date.parse(bahrain.race_start_utc)).name,"Australia");
  assert.equal(upcomingRace(races,Date.parse(vegas.race_start_utc)),null);
  assert.equal(countdown(bahrain,Date.parse("2027-03-15T00:00:00Z")).completed,true);
});

test("qualifying and Sprint times remain independent of the Grand Prix start", () => {
  const {sessionDateTimeParts} = require("../site/assets/season-utils.js");
  const mock = {...bahrain,
    qualifying_start_utc:"2027-03-13T16:00:00Z",
    sprint_start_utc:"2027-03-13T12:00:00Z"
  };
  // US Eastern DST begins on race Sunday. Saturday qualifying and Sprint are EST.
  assert.equal(sessionDateTimeParts(mock,"qualifying","new-york").hour,"11");
  assert.equal(sessionDateTimeParts(mock,"sprint","new-york").hour,"7");
  assert.equal(sessionDateTimeParts(mock,"race","new-york").hour,"11");
  assert.throws(()=>sessionDateTimeParts(mock,"practice","new-york"),/Unknown/);
});

test("downloaded .ics uses exact UTC start, not browser timezone, and includes a reminder", () => {
  const {calendarEvent} = require("../site/assets/season-utils.js");
  const ics = calendarEvent(vegas,"race");
  assert.ok(ics.includes("DTSTART:20271121T040000Z"));
  assert.ok(ics.includes("DTEND:20271121T060000Z"));
  assert.ok(ics.includes("SUMMARY:F1 Las Vegas Grand Prix"));
  assert.ok(ics.includes("TRIGGER:-PT30M"));
  assert.ok(ics.includes("END:VCALENDAR\r\n"));
  assert.ok(ics.split("\r\n").every(line=>new TextEncoder().encode(line).length<=75));
  assert.throws(()=>calendarEvent(vegas,"sprint"),/not scheduled/);
});
