// Run after scripts/build_site.py using Playwright. No analytics leave the browser.
const {chromium} = require("playwright");
const path = require("node:path");
const assert = require("node:assert/strict");
const base = "https://vivekp088.github.io/f1-race-intelligence/";
(async () => {
  const b = await chromium.launch({executablePath:process.env.LOCAL_CHROME || undefined});
  try {
    for (const width of [320,390,768,1280,1440]) {
      const p = await b.newPage({viewport:{width,height:780},serviceWorkers:"block",reducedMotion:"reduce"});
      p.setDefaultTimeout(6000);
      const hits = [], errors = [];
      p.on("pageerror",e => errors.push(e.message));
      await p.route("**/*", async route => {
        const url = route.request().url();
        if (!url.startsWith(base)) {
          if (/googletagmanager|analytics|clarity\.ms/.test(url)) hits.push(url);
          return route.fulfill({body:"",contentType:"application/javascript"});
        }
        const rel = new URL(url).pathname.slice(new URL(base).pathname.length);
        const file = path.join(__dirname,"../dist/pages",rel.endsWith("/")||!rel?rel+"index.html":rel);
        await route.fulfill({path:file});
      });
      const control = name => p.getByRole("button",{name,exact:true});
      await p.addInitScript(() => localStorage.setItem("vp-analytics-consent-portfolio-v3","yes"));
      await p.goto(base);
      const host = p.locator("#vp-privacy-host");
      assert(await control("No thanks").isVisible());
      assert(await host.evaluate(h => h.getBoundingClientRect().bottom <= document.querySelector("main").getBoundingClientRect().top));
      assert(await host.evaluate(h => h.scrollWidth<=innerWidth));
      assert.equal(hits.length,0);
      await control("No thanks").click();
      await p.goto(base+"app/");
      assert.equal(hits.length,0);
      assert.equal(await control("Allow").count(),0);
      await control("Privacy settings").click();
      await control("Allow").click();
      await p.waitForLoadState("networkidle");
      assert.equal(hits.length,1);
      assert.match(hits[0],/googletagmanager\.com\/gtm\.js/);
      await p.goto(base+"studio.html");
      assert.equal(hits.length,2);
      await control("Privacy settings").click();
      await Promise.all([p.waitForEvent("load"),control("No thanks").click()]);
      await p.goto(base+"replay.html");
      assert.equal(hits.length,2);
      assert.deepEqual(errors,[]);
      await p.close();
      console.log(width,"layout, scope, reject, grant, reload and revoke passed");
    }
  } finally {await b.close();}
})();
