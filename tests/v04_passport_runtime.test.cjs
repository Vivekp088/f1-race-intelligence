"use strict";
const test=require("node:test"), assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const root=path.resolve(__dirname,"..");
const season=require("../site/assets/season-utils.js");
const calendar=require("../data/calendar_2027.json");

class Element {
  constructor(tag="div"){
    this.tagName=tag;this.children=[];this.listeners=new Map();this.dataset={};
    this.attributes={};this._value="";this._text="";this.hidden=false;
    this.className="";this.classList={toggle:()=>{}};
  }
  get value(){return this._value||this.children[0]?.value||"";}
  set value(v){this._value=String(v);}
  get options(){return this.children;}
  get textContent(){return this._text+this.children.map(c=>c.textContent||"").join("");}
  set textContent(v){this._text=String(v);this.children=[];}
  append(...children){this.children.push(...children);}
  replaceChildren(...children){this.children=[];this._text="";this._value="";this.append(...children);}
  setAttribute(k,v){this.attributes[k]=String(v);}
  addEventListener(k,fn){this.listeners.set(k,fn);}
  trigger(k){assert.ok(this.listeners.has(k),"missing "+k);return this.listeners.get(k)({preventDefault(){}});}
  click(){}
  remove(){}
}
function runPassport(url="?round=24"){
  const html=fs.readFileSync(path.join(root,"site/circuits/index.html"),"utf8");
  const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(x=>x[1]);
  const nodes=new Map(ids.map(id=>[id,new Element(id.includes("race")||id.includes("city")?"select":"div")]));
  nodes.set("calendar-data",new Element("script"));
  nodes.get("calendar-data").textContent=JSON.stringify(calendar);
  const history=[];
  const window={F1Season:season,location:{search:url},history:{replaceState(_a,_b,next){history.push(next);}}};
  const document={getElementById:id=>nodes.get(id)||null,createElement:tag=>new Element(tag),body:new Element("body")};
  const context={window,document,Date,Intl,URL,URLSearchParams,JSON,Number,Set,Array,Object,
    Blob,setTimeout(){return 1;},console:{warn(){},error(){}}};
  vm.runInNewContext(fs.readFileSync(path.join(root,"site/circuits/circuits.js"),"utf8"),
    context,{filename:"circuits.js",timeout:2000});
  return {nodes,history};
}
test("Circuit Passport renders all 24 choices and direct links to the selected round",()=>{
  const {nodes,history}=runPassport("?round=24");
  const get=id=>nodes.get(id);
  assert.equal(get("passport-index").children.length,24);
  assert.equal(get("passport-race").children.length,24);
  assert.equal(get("passport-detail").hidden,false);
  assert.equal(get("passport-track").attributes["data-round"],"24");
  assert.match(get("passport-title").textContent,/Abu Dhabi Grand Prix/);
  assert.equal(get("passport-sessions").children.length,3);
  assert.ok(get("passport-index").children.some(x=>x.attributes.src===undefined));
  assert.deepEqual(history,[]);
});
test("Race and city changes update official session times without rebuilding track URLs",()=>{
  const {nodes,history}=runPassport("?round=1");
  const get=id=>nodes.get(id);
  const before=get("passport-race-time").textContent;
  get("passport-city").value="ahmedabad";
  get("passport-city").trigger("change");
  assert.notEqual(get("passport-race-time").textContent,before);
  assert.match(get("passport-status").textContent,/Ahmedabad/);
  get("passport-race").value="3";
  get("passport-race").trigger("change");
  assert.equal(get("passport-track").attributes["data-round"],"3");
  assert.equal(get("backToTour").href,"../explore.html?round=3#atlas");
  assert.equal(get("rideTrack").href,"../studio.html?view=map&venue=2");
  assert.equal(history.at(-1),"?round=3");
  assert.equal(get("passport-round").textContent,"ROUND 03");
});
test("Invalid rounds do not introduce images or crash the page",()=>{
  const {nodes}=runPassport("?round=999999");
  assert.equal(nodes.get("passport-track").attributes["data-round"],"1");
});
