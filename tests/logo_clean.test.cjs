"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const logo=require("../site/standings/logo-clean.js");
function pixels(w,h,bg){
 const out=new Uint8ClampedArray(w*h*4);
 for(let i=0;i<w*h;i++){out.set(bg,i*4);}
 return out;
}
function draw(out,w,x,y,rgba){
 out.set(rgba,(y*w+x)*4);
}
test("uniform colored asset tile is cleared while authentic multicolor mark stays untouched",()=>{
 const w=20,h=20,p=pixels(w,h,[243,91,123,255]);
 for(let y=5;y<15;y++)for(let x=5;x<15;x++)
  draw(p,w,x,y,[10,32,44,255]);
 for(let y=7;y<13;y++)for(let x=7;x<13;x++)
  draw(p,w,x,y,[255,255,255,255]);
 const result=logo.cleanup(p,w,h);
 assert.equal(result.changed,true);
 assert.equal(p[3],0);
 assert.equal(p[((10*w+10)*4)+3],255);
 assert.equal(p[((10*w+10)*4)],255);
 assert.equal(p[((6*w+6)*4)+3],255);
});
test("truly transparent team SVG is never changed",()=>{
 const w=20,h=20,p=pixels(w,h,[0,0,0,0]);
 for(let y=6;y<14;y++)for(let x=6;x<14;x++)
  draw(p,w,x,y,[221,12,35,255]);
 assert.equal(logo.cleanup(p,w,h).changed,false);
 assert.equal(p[3],0);
 assert.equal(p[((8*w+8)*4)+3],255);
});
test("mixed corner colors and shallow borders do not remove genuine logo pixels",()=>{
 const w=20,h=20,p=pixels(w,h,[250,250,250,255]);
 draw(p,w,19,19,[5,5,5,255]);
 assert.equal(logo.cleanup(p,w,h).changed,false);
 const border=pixels(w,h,[10,10,10,255]);
 for(let y=2;y<h-2;y++)for(let x=2;x<w-2;x++)
  draw(border,w,x,y,[250,250,250,255]);
 assert.equal(logo.cleanup(border,w,h).changed,false);
});
test("invalid dimensions are ignored without touching image data",()=>{
 const p=pixels(20,20,[255,0,0,255]);
 const before=Buffer.from(p);
 assert.equal(logo.cleanup(p,300,20).changed,false);
 assert.equal(logo.cleanup(p,0,20).changed,false);
 assert.deepEqual(Buffer.from(p),before);
});
