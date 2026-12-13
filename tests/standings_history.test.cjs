"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const graph=require("../site/standings/history.js");
const logos=require("../site/standings/team-logos.js");
const season={schema_version:1,start_season:2016,current_season:2021,
  fetched_at:"2021-12-01T00:00:00Z",seasons:{
    2021:{
      drivers:{round:3,rows:[
        {id:"alpha",name:"Alpha Driver",position:1,points:75,teams:[{id:"mercedes",name:"Mercedes"}]},
        {id:"beta",name:"Beta Driver",position:2,points:67,teams:[{id:"ferrari",name:"Ferrari"}]}],
        history:[
          {round:1,rows:[{id:"alpha",points:25,position:1},{id:"beta",points:18,position:2}]},
          {round:2,rows:[{id:"beta",points:43,position:1},{id:"alpha",points:40,position:2}]},
          {round:3,rows:[{id:"alpha",points:75,position:1},{id:"beta",points:67,position:2}]}]},
      constructors:{round:3,rows:[
        {id:"mercedes",name:"Mercedes",position:1,points:100},
        {id:"ferrari",name:"Ferrari",position:2,points:80}],
        history:[
          {round:1,rows:[{id:"mercedes",points:35,position:1},{id:"ferrari",points:20,position:2}]},
          {round:2,rows:[{id:"mercedes",points:60,position:1},{id:"ferrari",points:53,position:2}]},
          {round:3,rows:[{id:"mercedes",points:100,position:1},{id:"ferrari",points:80,position:2}]}]}
    }
  }};
test("chart preserves real per-round points and changing lead, not a synthetic straight line",()=>{
 const result=graph.historyData(season,2021,"drivers");
 assert.deepEqual(result.rounds,[1,2,3]);
 assert.equal(result.series[0].values[1].points,40);
 assert.equal(result.series[1].values[1].position,1);
 const leader=graph.leaderAtRound(result.snapshots,2);
 assert.equal(leader.id,"beta");
 assert.equal(leader.points,43);
 assert.equal(leader.gap,3);
 assert.equal(graph.leaderAtRound(result.snapshots,10),null);
});
test("constructors use their own recorded points, CSV export contains every selected round",()=>{
 const data=graph.historyData(season,2021,"constructors");
 assert.equal(data.series[0].values[2].points,100);
 const csv=graph.csvForSelected(data,["mercedes"]);
 assert.equal(csv.split("\r\n").filter(x=>x.includes('"mercedes"')).length,3);
 assert.ok(!csv.includes('"ferrari"'));
 assert.deepEqual(graph.historyData(season,2017,"drivers").rounds,[]);
});
test("Every 2026 team gets Formula1.com official SVG, including Racing Bulls and Red Bull Racing",()=>{
 const all=["mercedes","mclaren","red-bull","ferrari","williams",
  "racing-bulls","aston-martin","haas","audi","alpine","cadillac"];
 for(const id of all){
  const entry=logos.get(id,2026);
  assert.ok(entry,"Missing 2026 mark "+id);
  assert.equal(entry.format,"SVG",id+" must have the authentic F1 vector");
  assert.equal(entry.scope,"official Formula1.com constructor mark");
  assert.ok(entry.archive_url.endsWith(".svg"));
  assert.ok(entry.source.startsWith("https://media.formula1.com/image/upload/common/f1/2026/"));
  assert.ok(entry.variants.dark.endsWith(".svg"));
  assert.ok(entry.variants.light.endsWith(".svg"));
  assert.match(entry.archive_source,/sportsdataverse\/sdv-assets/);
 }
 assert.equal(logos.get("kick-sauber",2026),null);
 assert.equal(logos.get("audi",2025),null);
 assert.equal(logos.get("cadillac",2025),null);
});
test("Archived official images cover every real constructor on grids 2016–2026",()=>{
 assert.deepEqual(logos.coverage(),{
  2016:11,2017:10,2018:10,2019:10,2020:10,
  2021:10,2022:10,2023:10,2024:10,2025:10,2026:11
 });
 for(let year=2016;year<=2026;year++){
  assert.equal(logos.sources(year).length,logos.coverage()[year]);
  for(const entry of logos.sources(year)){
   assert.equal(entry.year,year);
   assert.ok(entry.source.startsWith("https://"));
   assert.ok(entry.archive_url.startsWith(
    "https://sdv.nyc3.cdn.digitaloceanspaces.com/assets/public/sha256/"));
   assert.equal(entry.trademark,true);
  }
 }
 assert.equal(logos.get("red_bull",2016).year,2016);
 assert.equal(logos.get("red-bull",2026).year,2026);
 assert.equal(logos.get("alpha-tauri",2022).year,2022);
 assert.equal(logos.get("racing-bulls",2024).year,2024);
 assert.equal(logos.get("kick-sauber",2024).year,2024);
 assert.equal(logos.get("kick-sauber",2025).year,2025);
 assert.equal(logos.get("racing-point",2020).year,2020);
});
test("Pre-2024 authentic Formula1.com files remain their original bitmaps (not false SVGs)",()=>{
 assert.equal(logos.get("haas",2023).format,"PNG");
 assert.equal(logos.get("sauber",2017).year,2017);
 assert.equal(logos.get("force-india",2016).year,2016);
 assert.equal(logos.get("racing-point-force-india",2018).year,2018);
 const official=logos.get("force-india",2018);
 assert.equal(logos.get("racing-point-force-india",2018).archive_url,official.archive_url);
 assert.equal(logos.get("alfa-romeo",2023).format,"PNG");
 assert.equal(logos.get("mclaren",2025).format,"SVG");
 assert.equal(logos.get("haas",2026).format,"SVG");
});
test("Current archives have real source variations and country-independent team names",()=>{
 assert.equal(logos.get("red-bull",2026).source.includes("2026redbullracinglogo"),true);
 assert.equal(logos.get("racing-bulls",2026).source.includes("2026racingbullslogo"),true);
 assert.equal(logos.get("audi",2026).source.includes("2026audilogo"),true);
 const logo=logos.get("mercedes",2026);
 assert.notEqual(logos.url(logo,"light"),logos.url(logo,"dark"));
 assert.equal(logos.url(logo,"light"),logo.variants.light);
 assert.equal(logos.url(logo,"dark"),logo.variants.dark);
 assert.equal(logos.url(logo),logo.variants.default);
 assert.equal(logos.url(null),null);
 assert.equal(logos.get("not-a-team",2025),null);
});
