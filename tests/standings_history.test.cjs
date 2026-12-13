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
test("2026 logos select current year SVGs, not 2025 constructor branding",()=>{
 for(const id of ["mercedes","mclaren","ferrari","haas","williams","alpine","audi","red-bull"]){
  const record=logos.get(id,2026);
  assert.ok(record,"Missing 2026 brand/constructor source "+id);
  assert.equal(record.format,"SVG",id+" must use actual SVG");
  assert.match(record.source,/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
 }
 assert.equal(logos.get("kick-sauber",2026),null,"Kick Sauber became Audi in 2026");
 assert.equal(logos.get("audi",2025),null,"Audi must not appear in 2025");
 assert.equal(logos.get("cadillac",2025),null);
 assert.equal(logos.get("racing-bulls",2026),null,
  "Do not invent an unsupported official team SVG");
 assert.equal(logos.get("red-bull",2026).scope.includes("not Oracle"),true);
});
test("season-specific logos handle Haas sponsors and Kick Sauber last used identity",()=>{
 assert.match(logos.get("haas",2021).file,/Uralkali/);
 assert.match(logos.get("haas",2022).file,/Haas_F1_Team_Logo/);
 assert.match(logos.get("haas",2024).file,/MoneyGram/);
 assert.match(logos.get("haas",2026).file,/TGR/);
 assert.match(logos.get("mclaren",2021).file,/2021/);
 assert.match(logos.get("mclaren",2026).file,/2026/);
 assert.match(logos.get("williams",2026).file,/2026/);
 assert.equal(logos.get("kick_sauber",2024).format,"PNG");
 assert.match(logos.get("kick-sauber",2025).file,/Stake_F1_Team_Kick_Sauber/);
 assert.equal(logos.get("kick-sauber",2025).license,"CC0");
 assert.equal(logos.get("racing-point",2020).format,"SVG");
 assert.equal(logos.get("audi",2023),null);
});
test("logo provenance is reviewable, correctly labeled and filtered by selected season",()=>{
 assert.equal(logos.normalize("red_bull"),"red-bull");
 assert.ok(logos.url(logos.get("haas",2023)).startsWith(
  "https://commons.wikimedia.org/wiki/Special:FilePath/"));
 const actual=logos.sources(2026);
 assert.ok(actual.length>=8);
 assert.ok(!actual.some(x=>x.team==="kick-sauber"));
 assert.ok(actual.some(x=>x.team==="audi"));
 const prior=logos.sources(2025);
 assert.ok(prior.some(x=>x.team==="kick-sauber"));
 assert.ok(!prior.some(x=>x.team==="audi"));
 for(const item of logos.sources()){
  assert.match(item.source,/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
  assert.ok(["SVG","PNG","JPG"].includes(item.format));
  assert.ok(["PD-textlogo","CC0"].includes(item.license));
  assert.equal(item.trademark,true);
 }
});
