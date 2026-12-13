"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const hero=require("../site/assets/hero-v041.js");
const calendar=require("../data/calendar_2027.json");
test("real calendar picks next published round without fictitious schedule",()=>{
 assert.equal(hero.nextRace(calendar,Date.parse("2027-01-01T00:00:00Z")).round,1);
 assert.equal(hero.nextRace(calendar,Date.parse("2027-03-14T15:00:00Z")).round,2);
 assert.equal(hero.nextRace(calendar,Date.parse("2027-12-31T00:00:00Z")),null);
 assert.equal(hero.nextRace({...calendar,races:calendar.races.slice(1)},Date.now()),null);
});
test("reliable median handles sparse, even and invalid values",()=>{
 assert.equal(hero.median([7,2,4]),4);
 assert.equal(hero.median([3,7,1,5]),4);
 assert.equal(hero.median([null,NaN,Infinity]),null);
 assert.equal(hero.lapClock(90.123),"1:30.123");
 assert.equal(hero.lapClock(NaN),"—");
});
test("pace comparator is built only from recorded, usable OpenF1 laps",()=>{
 const drivers=[{driver_number:1,name_acronym:"AAA"},{driver_number:2,name_acronym:"BBB"}];
 const laps=[];
 for(let i=1;i<=15;i++){
  laps.push({driver_number:1,lap_number:i,lap_duration:90+i%3,is_pit_out_lap:false});
  laps.push({driver_number:2,lap_number:i,lap_duration:92+i%3,is_pit_out_lap:false});
 }
 laps.push({driver_number:1,lap_duration:150,is_pit_out_lap:true});
 laps.push({driver_number:1,lap_duration:250,is_pit_out_lap:false});
 laps.push({driver_number:9,lap_duration:90,is_pit_out_lap:false});
 const result=hero.paceRows(laps,drivers);
 assert.equal(result.length,2);
 assert.equal(result[0].code,"AAA");
 assert.equal(result[0].laps,15);
 assert.equal(result[0].median,91);
 assert.equal(result[1].median,93);
});
test("incomplete or test sessions never become verified Race previews",()=>{
 const rows=[{year:2025,country_name:"Bahrain",session_name:"Race",session_key:123,date_start:"2025-04-13"},
  {year:2025,country_name:"Bahrain",session_name:"Practice",session_key:124,date_start:"2025-04-12"},
  {year:2024,country_name:"Bahrain",session_name:"Race",session_key:125,date_start:"2024-01-01"}];
 assert.equal(hero.trustedSession(rows).session_key,123);
 assert.equal(hero.trustedSession(rows.slice(1)),null);
});
test("standings tab displays source-backed points in classification order",()=>{
 const sample={seasons:{"2025":{drivers:{round:24,rows:[
  {name:"Max Verstappen",position:2,points:350},
  {name:"Lando Norris",position:1,points:400}
 ]}}}};
 const result=hero.standingsRows(sample);
 assert.equal(result.year,2025);
 assert.equal(result.rows[0].name,"Lando Norris");
 assert.equal(result.rows[0].points,400);
 assert.equal(result.rows[1].points,350);
 assert.equal(hero.standingsRows({seasons:{}}),null);
});
test("three keyboard-accessible hero modes have genuine sources and no synthetic stats",()=>{
 const html=fs.readFileSync("site/index.html","utf8");
 const css=fs.readFileSync("site/assets/hero-v041.css","utf8");
 const js=fs.readFileSync("site/assets/hero-v041.js","utf8");
 for(const id of ["hero-tab-circuit","hero-tab-pace","hero-tab-standings",
  "hero-panel-circuit","hero-panel-pace","hero-panel-standings",
  "hero-circuit-art","hero-circuit-zoom"]){
  assert.ok(html.includes('id="'+id+'"'),"Missing "+id);
 }
 assert.match(html,/role="tablist"/);
 assert.match(js,/ArrowRight/);
 assert.match(js,/getJson\(OPENF1\+"\/laps\?session_key="/);
 assert.match(js,/getJson\(SNAPSHOT\)/);
 assert.match(js,/F1Season/);
 assert.match(css,/\.hero-intel-panel\[hidden\]/);
 assert.ok(!html.includes("Stylized, fictional track"));
 assert.ok(!html.includes("FIG 01 — CONCEPTUAL CIRCUIT"));
 assert.match(js,/String\(Number\(race\.round\)\)/,
  "Circuit deep links must use only validated numeric race rounds");
});
