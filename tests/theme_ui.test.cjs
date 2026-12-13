"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const theme=require("../site/assets/theme.js");
test("theme choices persist and system preference can resolve to dark or light",()=>{
 assert.deepEqual(theme.choose("dark",false),{value:"dark",resolved:"dark"});
 assert.deepEqual(theme.choose("light",true),{value:"light",resolved:"light"});
 assert.deepEqual(theme.choose("auto",true),{value:"auto",resolved:"dark"});
 assert.deepEqual(theme.choose("auto",false),{value:"auto",resolved:"light"});
 assert.deepEqual(theme.choose("unexpected",false),{value:"auto",resolved:"light"});
});
