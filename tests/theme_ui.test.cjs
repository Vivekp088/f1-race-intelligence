"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs");
const theme=require("../site/assets/theme.js");
test("a single Dark/Light switch resolves and migrates the old System preference",()=>{
 assert.deepEqual(theme.choose("dark",false),{value:"dark",resolved:"dark"});
 assert.deepEqual(theme.choose("light",true),{value:"light",resolved:"light"});
 assert.deepEqual(theme.choose("auto",true),{value:"dark",resolved:"dark"});
 assert.deepEqual(theme.choose("auto",false),{value:"light",resolved:"light"});
 assert.deepEqual(theme.choose("unexpected",false),{value:"dark",resolved:"dark"});
 assert.deepEqual(theme.choose(null,false),{value:"dark",resolved:"dark"});
});
test("theme uses one accessible switch, not a three-option select",()=>{
 const js=fs.readFileSync("site/assets/theme.js","utf8");
 const css=fs.readFileSync("site/assets/theme.css","utf8");
 assert.match(js,/input\.type\s*=\s*"checkbox"/);
 assert.match(js,/setAttribute\("role", "switch"\)/);
 assert.match(js,/input\.addEventListener\("change"/);
 assert.match(js,/localStorage\.setItem/);
 assert.doesNotMatch(js,/createElement\("select"\)/);
 assert.match(css,/\.f1-theme-input:focus-visible\+\.f1-theme-track/);
 assert.match(css,/prefers-reduced-motion/);
});
function light(hex){
 const rgb=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);
 return rgb.map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4)
  .reduce((sum,x,i)=>sum+x*[.2126,.7152,.0722][i],0);
}
function contrast(a,b){
 const x=light(a),y=light(b);
 return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);
}
test("both color systems provide WCAG AA contrast for normal body and secondary text",()=>{
 const css=fs.readFileSync("site/assets/theme.css","utf8");
 const parts=css.split(":root[data-theme=light]");
 assert.equal(parts.length,2);
 const get=(segment,name)=>{
  const match=segment.match(new RegExp(name.replace(/[-/\\^$*+?.()|[\]{}]/g,"\\$&")+"\\s*:\\s*(#[0-9a-fA-F]{6})"));
  assert.ok(match,"Missing token "+name);
  return match[1];
 };
 for(const part of parts){
  for(const token of ["--ui-ink","--ui-body","--ui-muted","--ui-link","--ui-accent-strong"]){
   const color=get(part,token),background=get(part,"--ui-surface");
   assert.ok(contrast(color,background)>=4.5,
    token+" against "+background+" contrast ratio "+contrast(color,background));
  }
 }
});
test("light mode overrides all reported problem sections, including session rows and readable terminal",()=>{
 const css=fs.readFileSync("site/assets/polish.css","utf8");
 for(const section of [
  ".feature-card",".world-session-row",".rc-main",".rc-timing",
  ".world-featured",".world-countdown",".world-time-card",".passport-visual",
  ".standings-table-wrap",".standings-credits",".history-chart-panel",
  ".demo-main",".historical-library",".section-start",".terminal",
  ".code-container pre",".platform-tab",".footer"
 ]) assert.ok(css.includes(section),"Missing palette coverage "+section);
 assert.match(css,/\.terminal\s*\{[\s\S]*?background:var\(--ui-code-bg\)/);
 assert.match(css,/\.code-container pre[\s\S]*?color:var\(--ui-code-ink\)/);
});
