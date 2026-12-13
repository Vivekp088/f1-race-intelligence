"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const viewer=require("../site/assets/track-zoom.js");
const root=path.resolve(__dirname,"..");

test("circuit zoom viewer only accepts reviewed 2027 rounds",()=>{
  assert.equal(viewer.validRound("1"),1);
  assert.equal(viewer.validRound(24),24);
  for(const wrong of ["",0,-1,25,"1.5","8<script>","foo","https://example.com"]){
    assert.equal(viewer.validRound(wrong),null,String(wrong));
  }
});
test("zoom is clamped to accessible 100%–350%, rejecting excessive transforms",()=>{
  assert.equal(viewer.scaleTo(1),1);
  assert.equal(viewer.scaleTo(1.5),1.5);
  assert.equal(viewer.scaleTo(3.5),3.5);
  assert.equal(viewer.scaleTo(6),3.5);
  assert.equal(viewer.scaleTo(-5),1);
  assert.equal(viewer.scaleTo(0),1);
});
test("viewer uses built-in dialog, accessible controls and fixed reviewed CSS images",()=>{
  const js=fs.readFileSync(path.join(root,"site/assets/track-zoom.js"),"utf8");
  const css=fs.readFileSync(path.join(root,"site/assets/site.css"),"utf8");
  const polish=fs.readFileSync(path.join(root,"site/assets/polish.css"),"utf8");
  assert.match(js,/dialog\.showModal/);
  assert.match(js,/role","img/);
  assert.match(js,/keydown/);
  assert.match(js,/pointermove/);
  assert.match(js,/previousFocus\.focus/);
  assert.doesNotMatch(js,/(?:fetch|XMLHttpRequest|new Image|\.src\s*=)/);
  assert.match(polish,/\.track-zoom-stage/);
  assert.match(polish,/:root\[data-theme=light\]/);
  for(let i=1;i<=24;i++){
    assert.ok(css.includes('.circuit-art[data-round="'+i+'"]'),"Missing fixed track "+i);
  }
});
