// Exercise the same private static files with a virtual clock for consistent timing.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const route = require("./staged_files.cjs");
const origin = "https://private-staging.test/";
const engine = process.env.TEST_ENGINE || "chromium";
assert(process.env.STAGED_FILES);
(async () => {
  const browser = await require("playwright")[engine].launch(
    engine === "chromium" ? {executablePath:process.env.LOCAL_CHROME} : {}
  );
  const errors=[], requests=[];
  try {
    const p = await browser.newPage({
      reducedMotion:"reduce", hasTouch:true,viewport:{width:390,height:844}
    });
    p.setDefaultTimeout(25000);
    await p.route("**/*", r => {requests.push(r.request().url());return route(r,origin);});
    p.on("pageerror", err => errors.push(err.message));
    p.on("response",res => {if(res.status()>=400) errors.push(res.url());});
    const q = s => p.locator(s);
    const current = () => q("[data-feature][aria-current=true]").getAttribute("data-feature");
    const axe = async selector => {
      if(engine !== "chromium" || !process.env.AXE_CORE) return;
      if(!await p.evaluate(()=>!!window.axe))
        await p.addScriptTag({content:fs.readFileSync(process.env.AXE_CORE,"utf8")});
      const issues=await p.evaluate(async selector=>(await axe.run(document.querySelector(selector),
        {runOnly:{type:"tag",values:["wcag2a","wcag2aa","wcag21a","wcag21aa"]}}))
        .violations.map(v=>[v.id,v.nodes.map(n=>n.target)]),selector);
      assert.deepEqual(issues,[]);
    };
    await p.goto(origin);
    await q("#feature-next").waitFor();
    assert.equal(await current(),"0");
    assert.equal(await q("#feature-run").getAttribute("aria-label"),"Play slideshow");
    assert(!requests.some(s=>/plates\/(cutaway|engine).webp|assembly.webp/.test(s)));
    await q("#feature-back").tap();
    await q(".feature-showroom").waitFor();
    assert.equal(await current(),"3");
    await q("#feature-back").press("ArrowRight");
    assert.equal(await current(),"0");
    for (const width of [320,390,768,900,1280,2048]) {
      await p.setViewportSize({width,height:888});
      const reel=q("#feature-reel");
      const initial=await reel.boundingBox();
      for(const index of [1,2,3,0]) {
        await q('[data-feature="'+index+'"]').click();
        await q('[data-feature="'+index+'"][aria-current=true]').waitFor();
        const area=await reel.boundingBox();
        assert(Math.abs(initial.height-area.height)<2);
        assert.equal(await q("#circuitLink").isVisible(),index===0);
        if(index>0){
          const shot=q(".feature-view:not([hidden]) img");
          assert(await shot.evaluate(i=>i.naturalWidth>0 && i.clientHeight>100));
        }
        assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
        if(width===390)await axe("#feature-reel");
      }
    }
    assert(!requests.some(u=>/three\..*js|\.glb|\/car\.js/.test(u)));
    console.log(engine,"24 views, touch, keyboard, reduced motion and deferred loading passed");
    await p.emulateMedia({reducedMotion:"no-preference"});
    await p.clock.install({time:new Date("2026-06-08T12:00:00Z")});
    await p.mouse.move(4,4);
    await p.clock.pauseAt(new Date("2026-06-08T12:00:30Z"));
    await p.goto(origin);
    await q("#feature-reel.reel-running").waitFor();
    console.log(engine,"Reel started");
    await p.clock.fastForward(8700);
    await q('[data-feature="1"][aria-current="true"]').waitFor();
    const tap = s => q(s).evaluate(el=>el.click());
    await tap("#feature-run");
    await p.clock.fastForward(20000);
    assert.equal(await current(),"1");
    console.log(engine, "Auto-advance and pause passed");
    await p.clock.resume();
    await p.goto(origin+"learn/");
    assert(await q('a[href="play/"]').isVisible());
    await p.goto(origin+"learn/play/");
    await axe(".race-games");
    await p.clock.pauseAt(new Date("2026-06-08T12:03:00Z"));
    console.log(engine,"Games loaded");
    const start="#start-game button",brake="#brake-game button";
    const state = id => q("#"+id+"-game [role=status]").textContent();
    await q(start).focus();
    await p.keyboard.press("Space");
    await p.clock.runFor(999);
    assert.equal(await q(".lit").count(),1);
    await p.clock.runFor(1);
    assert.equal(await q(".lit").count(),2);
    await p.keyboard.press("Space");
    assert.match(await state("start"),/Jump start/);
    await tap(start);
    for (let n=1;n<=5;n++) {
      assert.equal(await q(".lit").count(),n);
      await p.clock.runFor(999);
      assert.equal(await q(".lit").count(),n);
      if (n<5) await p.clock.runFor(1);
    }
    for(let n=0; n<35 && await q(".lit").count(); n++) await p.clock.runFor(100);
    await p.clock.runFor(180);
    await tap(start);
    assert.match(await state("start"),/reaction time/);
    const ms=parseInt(await q("#start-game .game-best b").textContent(),10);
    assert(ms>=180 && ms<281);
    await tap(brake);
    await p.clock.runFor(1920);
    await tap(brake);
    await p.clock.runFor(1000);
    assert.match(await state("brake"),/Perfect stop/);
    assert.equal(await q(".pit-racer").evaluate(s=>{
      const r=s.getBoundingClientRect(),line=document.querySelector(".pit-mark").getBoundingClientRect();
      return Math.abs(r.left+.75*r.width-line.x-line.width/2)<1;
    }),true);
    for (const [ms,expected] of [[1600,/short/],[2200,/past/],[2500,/missed/]]){
      await tap(brake); await p.clock.runFor(ms);
      if(ms<2400)await tap(brake);
      await p.clock.runFor(1100);
      assert.match(await state("brake"),expected);
    }
    assert.equal(await q("#brake-game .game-best b").textContent(),"0 cm");
    await tap(start);await tap(brake);
    assert.match(await state("start"),/cancelled/);
    await p.evaluate(()=>window.dispatchEvent(new Event("pagehide")));
    assert.match(await state("brake"),/cancelled/);
    assert.deepEqual(errors,[]);
    console.log(engine,"Autoplay, pause, jump start, launch, pit marks, short, long, missed, best, switch and cancel passed");
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
