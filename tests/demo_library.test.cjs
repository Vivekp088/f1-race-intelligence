"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const lib = require("../site/demo/library.js");

test("meeting normalization keeps past Grand Prix only, deduplicates unique meeting keys", () => {
  const past=Date.parse("2026-12-13T12:00:00Z");
  const raw=[
    {meeting_key:1001,meeting_name:"Miami Grand Prix",country_name:"United States",date_start:"2025-05-03T14:00:00Z"},
    {meeting_key:1002,meeting_name:"United States Grand Prix",country_name:"United States",date_start:"2025-10-17T14:00:00Z"},
    {meeting_key:1002,meeting_name:"United States Grand Prix",country_name:"United States",date_start:"2025-10-17T14:00:00Z"},
    {meeting_key:1003,meeting_name:"Pre-season Testing",country_name:"Bahrain",date_start:"2025-02-01T14:00:00Z"},
    {meeting_key:1004,meeting_name:"Abu Dhabi Grand Prix",country_name:"Abu Dhabi",date_start:"2027-12-10T14:00:00Z"},
    {meeting_key:null,meeting_name:"Invalid Grand Prix",country_name:"Nowhere",date_start:"2025-03-01T14:00:00Z"},
    {meeting_key:1005,meeting_name:"No date Grand Prix",country_name:"Nowhere"},
  ];
  const normalized=lib.normalizeMeetings(raw,2025,past);
  assert.deepEqual(normalized.map(x=>x.key),[1001,1002]);
  assert.equal(lib.filterMeetings(normalized,"united states").length,2);
  assert.equal(lib.filterMeetings(normalized,"Miami").length,1);
  assert.equal(lib.filterMeetings(normalized,"Qatar").length,0);
  assert.notEqual(lib.selectedOption(normalized[0]),lib.selectedOption(normalized[1]),
    "Two GP weekends in one country must not map to same selectable session");
});

test("strictly rejects future and invalid seasons", () => {
  assert.equal(lib.validYear(2023,2026),2023);
  assert.equal(lib.validYear("2026",2026),2026);
  assert.equal(lib.validYear("2027",2026),null);
  assert.equal(lib.validYear("a",2026),null);
  assert.equal(lib.validYear(2022,2026),null);
  assert.equal(lib.normalizeMeetings({},2025).length,0);
});

test("meeting identifiers and names never have to be inserted as raw markup", () => {
  const raw=[
    {meeting_key:123,meeting_name:"<script>alert(1)</script> Grand Prix",
      country_name:"Test",date_start:"2025-03-01T00:00:00Z"}
  ];
  // Name is retained as display-only text; the browser renderer uses textContent.
  const normalized=lib.normalizeMeetings(raw,2025,Date.parse("2026-01-01T00:00:00Z"));
  assert.equal(normalized.length,1);
  assert.match(normalized[0].name,/script/);
  assert.match(lib.selectedOption(normalized[0]),/^2025\|Test\|123$/);
});
