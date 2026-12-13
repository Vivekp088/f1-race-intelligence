"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const logos=require("../site/standings/team-logos.js");

test("Every published F1DB constructor on the 2016–present standings has a genuine year-matched logo",()=>{
 const data=JSON.parse(fs.readFileSync("dist/pages/data/standings.json","utf8"));
 const missing=[];
 const verified=[];
 for(const [yearText,season] of Object.entries(data.seasons||{})){
  const year=Number(yearText);
  if(year<2016||year>2026)continue;
  for(const row of season.constructors.rows){
   const mark=logos.get(row.id,year);
   if(!mark)missing.push({year,id:row.id,name:row.name});
   else verified.push({year,id:row.id,mark});
  }
  for(const row of season.drivers.rows){
   for(const team of row.teams||[]){
    if(!logos.get(team.id,year))missing.push({year,id:team.id,name:team.name});
   }
  }
 }
 assert.deepEqual(missing,[],"Unresolved authentic constructor logos: "+JSON.stringify(missing));
 assert.ok(verified.length>=100,"Expected the full 2016–2026 constructor grids");
 const current=verified.filter(x=>x.year===2026);
 assert.ok(current.length>=11);
 for(const item of current){
  assert.equal(item.mark.format,"SVG",item.id+" should be original vector for 2026");
  const url=new URL(item.mark.source);
  assert.equal(url.protocol,"https:");
  assert.ok(["media.formula1.com","web.archive.org"].includes(url.hostname));
  if(url.hostname==="web.archive.org")
   assert.match(url.pathname,/^\/web\/\d{14}id_\/https:\/\/www\.formula1\.com\//);
 }
});
test("No generic corporation or fake team logo substitutes are used",()=>{
 const js=fs.readFileSync("site/standings/team-logos.js","utf8");
 assert.ok(js.includes("SportsDataverse"));
 assert.ok(js.includes("Formula1.com"));
 assert.ok(!js.includes("Ferrari_wordmark.svg"));
 assert.ok(!js.includes("Logo_of_Red_bull.svg"));
 assert.ok(!js.includes("Aston_Martin_wordmark.svg"));
 assert.ok(!js.includes("PD-textlogo"));
});
