"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const root=path.resolve(__dirname,"..");
const standings=require("../site/standings/standings.js");

const fixture={
  schema_version:1,start_season:2016,current_season:2017,fetched_at:"2017-12-01T14:00:00Z",
  data_source:"https://github.com/f1db/f1db",
  data_license:"https://creativecommons.org/licenses/by/4.0/",
  seasons:{}
};
for(const year of [2016,2017]) fixture.seasons[String(year)]={
  drivers:{round:20,rows:[
    {position:1,id:"driver_one",name:"First Driver",code:"FIR",points:385.5,wins:7,
      teams:[{id:"mercedes",name:"Mercedes"}]},
    {position:2,id:"driver_two",name:"Second Driver",code:"SEC",points:385,wins:6,
      teams:[{id:"ferrari",name:"Ferrari"}]},
    {position:3,id:"driver_three",name:"Third Driver",code:"THI",points:370,wins:2,
      teams:[{id:"red_bull",name:"Red Bull"}]},
  ]},
  constructors:{round:20,rows:[
    {position:1,id:"mercedes",name:"Mercedes",points:700.5,wins:12},
    {position:2,id:"ferrari",name:"Ferrari",points:650,wins:7},
  ]}
};

test("correct points-to-leader and points-to-entrant-ahead for fractional and tied totals",()=>{
  const rows=standings.gaps([
    {position:1,points:385.5},
    {position:2,points:385.5},
    {position:3,points:380},
  ]);
  assert.equal(rows[0].behind,0);
  assert.equal(rows[0].ahead,null);
  assert.equal(rows[1].behind,0);
  assert.equal(rows[1].ahead,0);
  assert.equal(rows[2].behind,5.5);
  assert.equal(rows[2].ahead,5.5);
  assert.deepEqual(standings.gaps([]),[]);
});

test("2016-present snapshot guard and deep-link allowlist",()=>{
  assert.equal(standings.validateSnapshot(fixture),true);
  assert.equal(standings.validateSnapshot({...fixture,start_season:2020}),false);
  assert.equal(standings.validateSnapshot({...fixture,seasons:{2016:fixture.seasons["2016"]}}),false);
  assert.deepEqual(standings.findQuery("?year=2016&view=constructors",[2017,2016]),
    {year:2016,view:"constructors"});
  assert.deepEqual(standings.findQuery("?year=2004&view=other",[2017,2016]),
    {year:2017,view:"drivers"});
  assert.equal(standings.teamColor("ferrari"),"#E8002D");
  assert.equal(standings.teamColor("red-bull"),"#3671C6");
  assert.equal(standings.teamColor("aston-martin"),"#269F80");
  assert.equal(standings.teamColor("kick-sauber"),"#52A3B0");
  assert.equal(standings.teamColor("racing-bulls"),"#4C83EC");

  assert.equal(standings.teamColor("not_listed"),"#7E96A9");
  assert.equal(standings.badgeLetters("Scuderia Ferrari"),"SF");
});

class Element {
  constructor(tag="div"){
    this.tagName=tag.toLowerCase();this.children=[];this.listeners=new Map();
    this.attributes={};this.dataset={};this._text="";this._value="";
    this.disabled=false;this.style={setProperty(){}};
    this.classList={toggle(){},add(){},remove(){}};
  }
  get options(){return this.children;}
  get value(){return this._value||this.children[0]?.value||"";}
  set value(v){this._value=String(v);}
  set textContent(v){this._text=String(v);this.children=[];}
  get textContent(){return this._text+this.children.map(x=>x.textContent||"").join("");}
  append(...list){this.children.push(...list);}
  replaceChildren(...list){this.children=[];this._text="";this._value="";this.append(...list);}
  setAttribute(k,v){this.attributes[k]=String(v);}
  addEventListener(k,fn){this.listeners.set(k,fn);}
  trigger(k){assert.ok(this.listeners.has(k));return this.listeners.get(k)();}
}
function simulate(){
  const html=fs.readFileSync(path.join(root,"site/standings/index.html"),"utf8");
  const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(x=>x[1]);
  const nodes=new Map(ids.map(id=>[id,new Element("div")]));
  const requests=[],history=[],chartRenders=[];
  const window={location:{search:"?year=2016&view=constructors"},
    F1StandingHistory:{render(_data,year,kind){chartRenders.push({year,kind});}},
    history:{replaceState(_a,_b,v){history.push(v);}}};
  const document={getElementById:id=>nodes.get(id)||null,createElement:t=>new Element(t)};
  const context={window,document,URLSearchParams,Date,Intl,Number,String,JSON,Array,Map,Set,Object,Math,
    fetch:async(url,opts)=>{
      requests.push({url,cache:opts.cache});
      return {ok:true,json:async()=>fixture};
    }};
  vm.runInNewContext(fs.readFileSync(path.join(root,"site/standings/standings.js"),"utf8"),
    context,{filename:"standings.js",timeout:3000});
  return {nodes,requests,history,chartRenders};
}
async function tick(){await new Promise(resolve=>setImmediate(resolve));}

test("browser UI respects historical year, constructors switch, gap display and refresh",async()=>{
  const env=simulate(),get=id=>env.nodes.get(id);
  await tick();
  assert.equal(get("standings-status").dataset.status,"success");
  assert.equal(get("standings-body").children.length,2);
  assert.equal(get("standings-leader").textContent,"Mercedes");
  assert.equal(get("standings-lead-gap").textContent,"+50.5");
  assert.equal(get("standings-year").value,"2016");
  assert.ok(env.history.at(-1).includes("view=constructors"));
  get("standings-drivers").trigger("click");
  assert.equal(get("standings-body").children.length,3);
  assert.equal(get("standings-lead-gap").textContent,"+0.5");
  get("standings-search").value="Ferrari";
  const beforeSearchChartRenders=env.chartRenders.length;
  get("standings-search").trigger("input");
  assert.equal(get("standings-body").children.length,1);
  assert.equal(env.chartRenders.length,beforeSearchChartRenders,
    "Typing a table filter must not reset the race-history chart and its selected drivers");
  get("standings-refresh").trigger("click");
  await tick();
  assert.equal(env.requests.length,2);
  assert.equal(env.requests[1].cache,"no-store");
});

test("built standings HTML references cache-safe files and generated snapshots cover current season",()=>{
  const html=fs.readFileSync(path.join(root,"dist/pages/standings/index.html"),"utf8");
  assert.match(html,/standings\.js\?v=[a-f0-9]{12}/);
  assert.match(html,/standings\.css\?v=[a-f0-9]{12}/);
  const json=JSON.parse(fs.readFileSync(path.join(root,"dist/pages/data/standings.json"),"utf8"));
  assert.equal(standings.validateSnapshot(json),true);
  assert.ok(json.current_season>=2016);
  assert.ok(json.seasons["2016"].drivers.rows.length>0);
  assert.ok(json.seasons[String(json.current_season)].drivers.round===null ||
    Number.isInteger(json.seasons[String(json.current_season)].drivers.round));
  assert.equal(json.data_license,"https://creativecommons.org/licenses/by/4.0/");
  assert.ok(json.seasons["2021"].drivers.history.length>0);
  assert.ok(json.seasons["2021"].constructors.history.length>0);
  assert.ok(!/F1 TV|apiKey|Bearer/.test(JSON.stringify(json)));
});
