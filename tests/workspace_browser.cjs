// Serve dist/pages locally on 8927. No external provider or account needed.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const origin = "http://127.0.0.1:8927/";
(async () => {
  const b = await chromium.launch({executablePath:process.env.LOCAL_CHROME || undefined});
  try {
    for (const width of [390,1280]) {
      const p = await b.newPage({viewport:{width,height:850},serviceWorkers:"block",reducedMotion:"reduce"});
      const errors = [];
      p.on("pageerror", e => { console.error(e.message); errors.push(e.message); });
      p.setDefaultTimeout(8000);
      await p.route("**/*",route => require("./staged_files.cjs")(route, origin));
      const fits = async () => assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),p.url());
      await p.goto(origin+"grid/");
      await p.waitForSelector("#passport h2");
      assert.equal(await p.inputValue("#year"), await p.locator("#year option").first().getAttribute("value"));
      // The portrait fixture belongs to the archived 2026 grid.
      await p.selectOption("#year","2026");
      await p.waitForSelector("#passport h1, #passport h2");
      await p.waitForFunction(()=>document.querySelector("#passport .portrait")?.naturalWidth>0);
      const portrait=await p.getAttribute("#passport a[href*=portraits]", "href");
      assert.match(portrait, /^portraits\//);
      if (width===390)
        assert.match(await p.getAttribute("#passport .portrait","src"),/^thumbs\//);
      assert(!await p.isVisible(".gridSwitch"));
      await p.selectOption("#year","2025");
      for (const id of ["drivers","teams"]) {
        if(width<=760) await p.click("#tool-switch");
        const link = p.locator('#season-tools [data-grid-view="'+id+'"]');
        await link.click();
        assert.equal(await link.getAttribute("aria-current"),"page");
        assert.equal(await p.inputValue("#year"),"2025");
        assert.equal(new URL(p.url()).searchParams.get("view"),id);
        assert.equal(await p.locator("#season-tools [aria-current]").count(),1);
        const before = await p.innerText("#passport h2");
        await p.fill("#filter","no-such-profile");
        assert.match(await p.innerText("#count"),/^0 /);
        assert(!await p.isVisible("#passport"));
        await p.click(".clearFilter");
        assert.equal(await p.innerText("#passport h2"), before);
        assert(await p.isVisible("#passport"));
        await fits();
      }
      await p.goBack();
      await p.waitForSelector('#season-tools [data-grid-view=drivers][aria-current=page]',{state:"attached"});
      assert.equal(await p.inputValue("#year"),"2025");
      await p.goto(origin+"car/eras/");
      await p.locator(".era-photo").last().scrollIntoViewIfNeeded();
      await p.waitForFunction(()=>[...document.querySelectorAll(".era-photo")].at(-1)?.querySelector("img")?.naturalWidth>0);
      assert.match(await p.locator(".era-photo").last().getAttribute("href"),/car-history\/\d{4}\.jpg$/);
      await p.goto(origin+"demo/");
      await p.waitForSelector("#pace-screening");
      assert.equal(await p.inputValue("#race-select"),"2025|Bahrain|1257");
      const passport = p.locator("#circuit-body > a");
      await passport.waitFor();
      assert((await passport.boundingBox()).height >= 44);
      await fits();
      await p.goto(origin+"app/");
      await p.click("#load-race");
      await p.waitForSelector("#pace-screening");
      assert.match(await p.innerText("#pace-screening"),/Provisional/);
      assert.equal(await p.innerText("#metric-events"),"Not loaded");
      await p.click("#power-report summary");
      for (const id of ["lapExport","export-download"]) {
        const [download] = await Promise.all([p.waitForEvent("download"),p.click("#"+id)]);
        const data = fs.readFileSync(await download.path(),"utf8");
        for (const re of [/Provisional/,/Saved OpenF1/,/Inferred from stint boundaries/]) assert.match(data.slice(0,1200),re);
      }
      await fits();
      let release;
      const delay = new Promise(resolve => {release = resolve;});
      let fail = true;
      await p.route("**/data/calendar_2027.json*", async route => {
        await delay;
        if (fail) return route.fulfill({status:503,body:"unavailable"});
        return route.fallback();
      });
      await p.goto(origin+"studio.html?view=map");
      await p.waitForSelector("#out[aria-busy=true]");
      assert.match(await p.innerText("#out"),/Loading Circuit 3D/);
      if (width <= 760) await p.click("#tool-switch");
      await p.click("#tab-globe");
      assert.match(await p.innerText("#out"),/Loading World tour/);
      release();
      await p.waitForSelector("#retry");
      assert.match(await p.innerText("#status"),/World tour could not load/);
      fail = false;
      await p.click("#retry");
      await p.waitForSelector("#seasonTour");
      if (width <= 760) await p.click("#tool-switch");
      await p.click("#tab-map");
      await p.waitForSelector("#venue");
      if (width <= 760) await p.click("#tool-switch");
      await p.click("#tab-globe");
      await p.waitForSelector("#out[aria-busy=false] #seasonTour");
      assert(!await p.isVisible("#venue"));
      assert.deepEqual(errors,[]);
      await fits();
      console.log(width,"grid filter, saved timing, CSV, map/globe switching and retry passed");
      await p.close();
    }
  } finally {await b.close();}
})();
