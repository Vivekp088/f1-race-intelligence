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
test("logo assets are drawn only from verified, year-specific Commons manifest",()=>{
 assert.ok(logos.get("mercedes",2026));
 assert.ok(logos.get("mclaren",2026));
 assert.ok(logos.get("ferrari",2026));
 assert.ok(logos.get("alpine",2022));
 assert.ok(logos.get("aston-martin",2023));
 assert.ok(logos.get("audi",2026));
 assert.ok(logos.get("cadillac",2026));
 assert.ok(logos.get("kick-sauber",2024));
 assert.equal(logos.get("audi",2025),null);
 assert.equal(logos.get("red-bull",2026),null);

 assert.ok(logos.get("haas",2023));
 assert.equal(logos.get("haas",2016),null);
 assert.equal(logos.get("williams",2021),null);
 assert.equal(logos.get("red_bull",2025),null);
 assert.ok(logos.url(logos.get("haas",2023)).startsWith(
  "https://commons.wikimedia.org/wiki/Special:FilePath/"));
 for(const item of logos.sources()){
  assert.match(item.source,/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
  assert.equal(item.license,"PD-textlogo");
  assert.equal(item.trademark,true);
 }
});
