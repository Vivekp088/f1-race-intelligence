"use strict";
/* Online pre-release quality gate: prove the official 2026 constructor
   logos are real SVG bytes, not dead URLs or synthetic graphics.
   The SportsDataverse archive uses SHA256 content-addressed URLs.
   Logo copyrights/trademarks stay with the owners. */
const assert=require("node:assert/strict");
const {createHash}=require("node:crypto");
const logos=require("../../site/standings/team-logos.js");
const TEAMS=["red-bull","racing-bulls","mclaren","mercedes","ferrari",
 "haas","alpine","williams","aston-martin","audi","cadillac"];
const LIMIT=3;
async function verify(id){
 const entry=logos.get(id,2026);
 assert.ok(entry,id+" is missing official 2026 image");
 assert.equal(entry.format,"SVG",id+" should use original vector image");
 assert.equal(entry.scope,"official Formula1.com constructor mark");
 const url=entry.variants.default;
 const expected=url.match(/\/([a-f0-9]{64})\.svg$/)?.[1];
 assert.ok(expected,id+" is missing a content-addressed SVG image");
 let last;
 for(let attempt=1;attempt<=2;attempt++){
  try{
   const response=await fetch(url,{signal:AbortSignal.timeout(16000),
    headers:{"User-Agent":"F1RaceIntelligence/0.4 logo-quality-review"}});
   if(!response.ok)throw new Error("HTTP "+response.status);
   const body=Buffer.from(await response.arrayBuffer());
   assert.ok(body.length>100 && body.length<200_000,
    id+" unexpected original SVG length");
   assert.match(body.toString("utf8").slice(0,1000),/<svg\b/i,
    id+" response is not actual SVG markup");
   assert.equal(createHash("sha256").update(body).digest("hex"),expected,
    id+" CDN asset hash differs from archive manifest");
   const cors=response.headers.get("access-control-allow-origin")||"not-advertised";
   process.stdout.write("Verified "+id+" · "+body.length+" bytes · SHA256 matches · CORS "+cors+"\n");
   return;
  }catch(error){
   last=error;
   if(attempt===2)break;
  }
 }
 throw new Error("Could not verify official "+id+" vector: "+last.message);
}
async function main(){
 const pending=TEAMS.slice();
 const workers=Array.from({length:LIMIT},async()=>{
  while(pending.length)await verify(pending.shift());
 });
 await Promise.all(workers);
 console.log("Validated all 11 original Formula1.com 2026 SVGs.");
}
main().catch(error=>{console.error(error);process.exitCode=1;});
