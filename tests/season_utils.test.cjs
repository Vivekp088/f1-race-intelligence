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
