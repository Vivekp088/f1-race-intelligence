"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const season = require("../site/assets/season-utils.js");
const weekend = require("../site/assets/v04.js");
const passport = require("../site/circuits/circuits.js");
const calendar = require("../data/calendar_2027.json");

test("v0.4 only accepts the reviewed 24-round 2027 calendar", () => {
  const validated = weekend.trustedCalendar(calendar,season.validRace);
  assert.equal(validated.length,24);
  assert.equal(passport.validateCalendar(calendar,season).length,24);
  const withoutRound = {...calendar,races:calendar.races.slice(1)};
  assert.equal(weekend.trustedCalendar(withoutRound,season.validRace),null);
  const spoofed = {...calendar,races:calendar.races.map(x=>({...x,round:1}))};
  assert.equal(passport.validateCalendar(spoofed,season),null);
});

test("upcoming weekend and calendar sessions are date-based, not guessed", () => {
  const races=weekend.trustedCalendar(calendar,season.validRace);
  const before=Date.parse("2027-01-01T00:00:00Z");
  assert.equal(weekend.pickNext(races,before).round,1);
  assert.equal(weekend.pickNext(races,Date.parse("2027-12-31T00:00:00Z")),null);
  const first=weekend.sessionList(races[0]);
  assert.deepEqual(first.map(x=>x.kind),["sprint","qualifying","race"]);
  const nonSprint=races.find(x=>!x.sprint);
  assert.ok(nonSprint);
  assert.ok(!weekend.sessionList(nonSprint).some(x=>x.kind==="sprint"));
});

test("passport selects only known race rounds and carries published session times", () => {
  const races=passport.validateCalendar(calendar,season);
  assert.equal(passport.selectRace(races,1).name,calendar.races[0].name);
  assert.equal(passport.selectRace(races,"24").round,24);
  assert.equal(passport.selectRace(races,0),null);
  assert.equal(passport.selectRace(races,25),null);
  assert.equal(passport.selectRace(races,"1%20javascript:"),null);
  assert.deepEqual(passport.sessionsFor(races[0]).map(x=>x.key),["sprint","qualifying","race"]);
  assert.ok(passport.sessionsFor(races[0]).every(x=>races[0][x.key+"_start_utc"]));
  for(const item of races) {
    assert.ok(item.venue_timezone);
    assert.ok(item.track_id);
  }
});
