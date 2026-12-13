"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const season = require("../site/assets/season-utils.js");
const passport = require("../site/circuits/circuits.js");
const calendar = require("../data/calendar_2027.json");

test("Circuit Passport rejects incomplete and repeated calendar rounds", () => {
  assert.equal(passport.validateCalendar(calendar,season).length,24);
  const withoutRound = {...calendar,races:calendar.races.slice(1)};
  assert.equal(passport.validateCalendar(withoutRound,season),null);
  const spoofed = {...calendar,races:calendar.races.map(x=>({...x,round:1}))};
  assert.equal(passport.validateCalendar(spoofed,season),null);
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
