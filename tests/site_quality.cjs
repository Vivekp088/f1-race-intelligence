// Browser validation against the exact built files on a loopback-only server.
// No external network or analytics requests are made.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {spawn} = require("node:child_process");
const {once} = require("node:events");
const engine = process.env.TEST_ENGINE || "chromium";
const root = path.resolve(process.env.STAGED_FILES || "dist/pages");
const host = "http://127.0.0.1:8931/";
const major = ["", "calendar.html", "studio.html", "explore.html", "car/", "labs/",
  "learn/", "learn/glossary/", "learn/engineering/", "standings/", "resources.html", "history.html", "season/reports/",
  "replay.html", "car/history/", "learn/play/", "app/"];
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
(async () => {
  const { [engine]: driver } = require("playwright");
  const server = spawn(process.env.PYTHON || "python", ["-m", "http.server", "8931", "--bind", "127.0.0.1", "--directory", root], {stdio:"ignore"});
  let browser;
  try {
    for(let i=0;i<60;i++) {
      try { if ((await fetch(host)).ok) break; } catch {}
      if(i===59) throw Error("Private static server unavailable");
      await delay(100);
    }
    browser = await driver.launch(engine === "chromium" ? {executablePath: process.env.LOCAL_CHROME || undefined, args:["--enable-unsafe-swiftshader"]} : {});
    const ctx = await browser.newContext({viewport:{width:390,height:844},hasTouch:true,reducedMotion:"reduce",serviceWorkers:"block"});
    await ctx.route("**/*", route => new URL(route.request().url()).origin === new URL(host).origin ? route.continue() : route.abort());
    await ctx.addInitScript(() => {
      localStorage.setItem("vp-analytics-consent-f1-v3","no");
      window.__labVitals={lcp:0,cls:0};
      if (typeof PerformanceObserver === "function") {
        const supported=PerformanceObserver.supportedEntryTypes || [];
        if(supported.includes("largest-contentful-paint"))
          new PerformanceObserver(list=>{for(const e of list.getEntries()) window.__labVitals.lcp=e.startTime;}).observe({type:"largest-contentful-paint",buffered:true});
        if(supported.includes("layout-shift")) {
          let first=0,last=0,score=0;
          new PerformanceObserver(list=>{for(const e of list.getEntries()) {
            if(e.hadRecentInput)continue;
            if(e.startTime-last>1000||e.startTime-first>5000){first=e.startTime;score=0;}
            last=e.startTime;score+=e.value;window.__labVitals.cls=Math.max(window.__labVitals.cls,score);
          }}).observe({type:"layout-shift",buffered:true});
        }
      }
    });
    const p=await ctx.newPage(), failures=[], localResponses=[];
    let journey = 0;
    const requestJourney = new WeakMap();
    p.setDefaultTimeout(15000);
    p.on("request",r=>requestJourney.set(r,journey));
    p.on("pageerror",e=>failures.push(e.message));
    p.on("response",r=>{if(requestJourney.get(r.request())===journey&&r.url().startsWith(host)&&r.status()>=400) failures.push(r.status()+" "+r.url());});
    p.on("requestfailed",r=>{
      // Browsers cancel pending fetches as the test leaves a document.
      // Only a failure attributable to the currently tested document matters.
      if(requestJourney.get(r)!==journey||!r.url().startsWith(host))return;
      const reason=String(r.failure()?.errorText);
      if(!/ABORTED|NS_BINDING_ABORTED|request cancell?ed/i.test(reason)) failures.push(r.url()+": "+reason);
    });
    p.on("response",r=>{if(r.url().startsWith(host))localResponses.push(r.url());});
    let paths=major;
    if(engine==="chromium"){
      const sitemap=fs.readFileSync(path.join(root,"sitemap.xml"),"utf8");
      paths=[...new Set([...major,...[...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>new URL(m[1]).pathname.replace(/^\/f1-race-intelligence\//,""))])];
    }
    for(const width of [390,1440]){
      await p.setViewportSize({width,height:900});
      for(const route of width===390 ? paths : major){
        journey++;
        failures.length=0;
        const response=await p.goto(host+route,{waitUntil:"load"});
        assert(response?.ok(),route);
        await p.evaluate(()=>document.fonts.ready);
        // Let lazy startup requests settle before leaving the page.
        await p.waitForLoadState("networkidle",{timeout:15000});
        const result=await p.evaluate(()=>({
          title:document.title,overflow:document.documentElement.scrollWidth-innerWidth,
          broken:[...document.images].filter(i=>i.complete&&i.naturalWidth===0&&i.getClientRects().length&&i.currentSrc).map(i=>i.currentSrc)
        }));
        assert(result.title.trim(),route);
        assert(result.overflow<=2,JSON.stringify({engine,route,width,...result}));
        assert.deepEqual(result.broken,[],route);
        assert.deepEqual(failures,[],JSON.stringify({engine,route,width,failures}));
        if(route==="season/reports/"){
          await p.locator("#rr-panel").waitFor();
          const rails=await p.evaluate(()=>{
            const content=document.querySelector("#report").getBoundingClientRect();
            const nav=document.querySelector("#season-tools");
            const season=(nav.offsetWidth ? nav : document.querySelector("#tool-switch")).getBoundingClientRect();
            return {content:content.width,season:season.width};
          });
          assert(Math.abs(rails.content-rails.season)<3,JSON.stringify({engine,width,rails}));
        }
        if(route==="learn/glossary/"){
          const spacing=await p.evaluate(()=>{
            const back=document.querySelector(".glossary-back").getBoundingClientRect();
            const label=document.querySelector(".glossary-search label").getBoundingClientRect();
            const input=document.getElementById("find").getBoundingClientRect();
            return {back:back.bottom,labelTop:label.top,labelBottom:label.bottom,inputTop:input.top,overflow:document.documentElement.scrollWidth-innerWidth};
          });
          assert(spacing.labelTop-spacing.back>=12&&spacing.inputTop-spacing.labelBottom>=4&&spacing.overflow<=2,JSON.stringify({engine,width,spacing}));
        }
        if(route==="resources.html"){
          const summary=p.locator("#data-pitwall > summary");
          const details=p.locator("#data-pitwall");
          assert.equal(await details.getAttribute("open"),null,"Data panel should start collapsed");
          await summary.focus();
          const requests=localResponses.length;
          await summary.press("Enter");
          assert.equal(await details.evaluate(d=>d.open),true,"Keyboard opens data panel");
          assert.deepEqual(await details.locator(".dp-fact strong").allTextContents(),["1,172","93","23"]);
          assert.equal(await details.locator(".dp-shelves section > div a").count(),4);
          assert.equal(await details.locator(".dp-flow li").count(),4);
          await p.evaluate(()=>document.fonts.ready);
          const panel=await details.evaluate(d=>({
            overflow:document.documentElement.scrollWidth-innerWidth,
            flowOverflow:d.querySelector(".dp-flow").scrollWidth-d.querySelector(".dp-flow").clientWidth,
            motion:getComputedStyle(d.querySelector(".dp-flow li")).animationName
          }));
          assert(panel.overflow<=2&&panel.flowOverflow<=2,JSON.stringify({engine,width,panel}));
          assert.equal(panel.motion,"none","Reduced motion should disable data flow animation");
          assert.equal(localResponses.length,requests,"Opening data panel must not fetch resources");
          await summary.press("Enter");
          assert.equal(await details.evaluate(d=>d.open),false,"Keyboard closes data panel");
        }
      }
    }
    console.log(engine,paths.length,"mobile routes and",major.length,"desktop routes passed");
    if(engine==="chromium"){
      await p.setViewportSize({width:390,height:844});
      const cdp=await ctx.newCDPSession(p);
      await cdp.send("Network.enable");
      await cdp.send("Network.setCacheDisabled",{cacheDisabled:true});
      await cdp.send("Network.emulateNetworkConditions",{offline:false,latency:80,downloadThroughput:1250000,uploadThroughput:625000});
      await cdp.send("Emulation.setCPUThrottlingRate",{rate:4});
      localResponses.length=0;
      await p.goto(host,{waitUntil:"load"});
      await p.evaluate(()=>document.fonts.ready);
      await p.waitForTimeout(600);
      const metrics=await p.evaluate(()=>({
        ...window.__labVitals,
        bytes:performance.getEntriesByType("resource").filter(r=>r.name.startsWith(location.origin)).reduce((n,r)=>n+r.transferSize,0)+performance.getEntriesByType("navigation")[0].transferSize
      }));
      console.log("Mobile homepage lab profile",JSON.stringify(metrics));
      assert(metrics.bytes>0&&metrics.bytes<=1_250_000,"Homepage transfer budget");
      assert(metrics.lcp>0&&metrics.lcp<=3500,"Mobile lab LCP budget");
      assert(metrics.cls<=0.1,"Mobile lab CLS budget");
      assert(!localResponses.some(u=>/\.glb(?:\.gz)?(?:\?|$)|\/car\.js(?:\?|$)|three\.module/i.test(u)),"3D resources loaded before user request");
      const interaction=await p.evaluate(async()=>{
        const then=performance.now();document.getElementById("nav-toggle").click();
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        return performance.now()-then;
      });
      assert(interaction<=500,"Mobile menu interaction latency");
      console.log("Mobile menu interaction proxy:",Math.round(interaction),"ms");
    }
    await ctx.close();
  } finally {
    if(browser)await browser.close();
    server.kill();
    if(server.exitCode===null)await once(server,"exit");
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
