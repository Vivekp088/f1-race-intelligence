"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const path=require("node:path");

class Element {
  constructor(tag,doc) {
    this.tagName=tag;
    this.doc=doc;
    this.children=[];
    this.listeners={};
    this.attributes={};
    this.dataset={};
    this.style={};
    this.className="";
    this.textContent="";
    this.open=false;
    this.disabled=false;
    this.clientWidth=700;
    this.clientHeight=430;
    this.classList={toggle(){}};
  }
  append(...children){this.children.push(...children);}
  setAttribute(name,value){
    this.attributes[name]=String(value);
    if(name==="data-round")this.dataset.round=String(value);
  }
  removeAttribute(name){delete this.attributes[name];}
  getAttribute(name){return this.attributes[name]||null;}
  addEventListener(name,callback){this.listeners[name]=callback;}
  focus(){this.doc.activeElement=this;}
  showModal(){this.open=true;}
  close(){this.open=false;this.emit("close");}
  closest(selector){return selector===".track-zoom-launch"&&this.className.includes("track-zoom-launch")?this:null;}
  querySelector(){return null;}
  emit(name,properties={}){
    if(!this.listeners[name])return;
    return this.listeners[name]({target:this,preventDefault(){},
      pointerId:1,button:0,clientX:100,clientY:100,...properties});
  }
}
function find(element,test){
  if(test(element))return element;
  for(const child of element.children){const result=find(child,test);if(result)return result;}
  return null;
}
function setup(){
  const listeners={};
  const doc={readyState:"complete",activeElement:null,
    createElement(tag){return new Element(tag,doc);},
    addEventListener(name,callback){listeners[name]=callback;},
    getElementById(id){return find(doc.body,node=>node.id===id);}};
  doc.body=new Element("body",doc);
  const context={document:doc,window:{},Number,Math,String,JSON,
    setTimeout(){},console};
  const js=fs.readFileSync(path.resolve(__dirname,"../site/assets/track-zoom.js"),"utf8");
  vm.runInNewContext(js,context,{filename:"track-zoom.js",timeout:1000});
  const dialog=doc.getElementById("track-zoom-dialog");
  assert.ok(dialog,"Expected accessible circuit dialog");
  return {doc,dialog,listeners};
}
test("viewer opens reviewed race from an actual zoom button and restores focus on close",()=>{
  const {doc,dialog,listeners}=setup();
  const trigger=new Element("button",doc);
  trigger.className="track-zoom-launch";
  trigger.dataset.round="3";
  trigger.dataset.trackName="Australia Grand Prix";
  trigger.focus();
  listeners.click({target:trigger});
  assert.equal(dialog.open,true);
  const art=find(dialog,n=>n.className==="circuit-art");
  assert.equal(art.dataset.round,"3");
  const title=find(dialog,n=>n.id==="track-zoom-title");
  assert.equal(title.textContent,"Australia Grand Prix circuit");
  const buttons=dialog.children.find(n=>n.className==="track-zoom-toolbar").children;
  const plus=buttons[2],minus=buttons[0],reset=buttons[3];
  plus.emit("click");
  assert.match(art.style.transform,/scale\(1\.5\)/);
  const stage=find(dialog,n=>n.className==="track-zoom-stage race-card");
  stage.emit("keydown",{key:"ArrowRight"});
  assert.match(art.style.transform,/translate\(36px,0px\)/);
  reset.emit("click");
  assert.match(art.style.transform,/scale\(1\)/);
  assert.equal(minus.disabled,true);
  const close=find(dialog,n=>n.className==="track-zoom-close");
  close.emit("click");
  assert.equal(dialog.open,false);
  assert.equal(doc.activeElement,trigger);
});
test("invalid or unselected circuit buttons never open the viewer",()=>{
  const {doc,dialog,listeners}=setup();
  const trigger=new Element("button",doc);
  trigger.className="track-zoom-launch";
  trigger.dataset.round="0";
  listeners.click({target:trigger});
  assert.equal(dialog.open,false);
});
