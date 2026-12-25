// Run after scripts/build_site.py using Playwright. No analytics leave the browser.
const { chromium } = require("playwright");
const path = require("node:path");
const assert = require("node:assert/strict");
const base = "https://vivekp088.github.io/f1-race-intelligence/";
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.LOCAL_CHROME || undefined,
  });
  try {
    for (const width of [320, 390, 768, 1280, 1440]) {
      const p = await b.newPage({
        viewport: { width, height: 780 },
        serviceWorkers: "block",
        reducedMotion: "reduce",
      });
      p.setDefaultTimeout(6000);
      const hits = [],
        errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      await p.route("**/*", async (route) => {
        const url = route.request().url();
        if (!url.startsWith(base)) {
          if (/googletagmanager|analytics|clarity\.ms/.test(url))
            hits.push(url);
          return route.fulfill({
            body: "",
            contentType: "application/javascript",
          });
        }
        const rel = new URL(url).pathname.slice(new URL(base).pathname.length);
        const file = path.join(
          __dirname,
          "../dist/pages",
          rel.endsWith("/") || !rel ? rel + "index.html" : rel,
        );
        await route.fulfill({ path: file });
      });
      const control = (name) => p.getByRole("button", { name, exact: true });
      await p.addInitScript(() =>
        localStorage.setItem("vp-analytics-consent-portfolio-v3", "yes"),
      );
      // Delay a deferred script. The first-visit panel must precede the masthead
      // even before DOMContentLoaded, with the skip link still first.
      let release;
      const gate = new Promise((resolve) => {
        release = resolve;
      });
      await p.route("**/evolution/navigation.js*", async (route) => {
        await gate;
        await route.fallback();
      });
      await p.goto(base, { waitUntil: "commit" });
      let top;
      try {
        await p.locator("header.mast").waitFor({ state: "attached" });
        top = await p.evaluate(() => {
          const h = document.querySelector("#vp-privacy-host");
          if (
            !h ||
            !h.previousElementSibling?.matches(".jumpContent") ||
            h.getBoundingClientRect().height < 44 ||
            document.readyState === "complete"
          )
            return -1;
          return document.querySelector("header.mast").getBoundingClientRect()
            .top;
        });
      } finally {
        release();
      }
      await p.waitForLoadState("load");
      assert(top > 0, "reserve consent space before deferred scripts finish");
      assert.equal(
        await p
          .locator("header.mast")
          .evaluate((el) => el.getBoundingClientRect().top),
        top,
      );
      const host = p.locator("#vp-privacy-host");
      assert(await control("Decline").isVisible());
      assert(
        await host.evaluate(
          (h) =>
            h.getBoundingClientRect().bottom <=
            document.querySelector("main").getBoundingClientRect().top,
        ),
      );
      assert(await host.evaluate((h) => h.scrollWidth <= innerWidth));
      assert.equal(hits.length, 0);
      await control("Decline").click();
      await p.goto(base + "app/");
      assert.equal(hits.length, 0);
      assert.equal(await control("Accept").count(), 0);
      const settings = control("Privacy settings");
      assert(await settings.isVisible());
      assert(
        await settings.evaluate((button) => {
          const box = button.getBoundingClientRect();
          const range = document.createRange();
          range.selectNodeContents(button);
          const text = range.getBoundingClientRect();
          return (
            box.width >= 44 &&
            box.height >= 44 &&
            box.left >= 0 &&
            box.right <= innerWidth &&
            text.left >= box.left &&
            text.right <= box.right &&
            text.top >= box.top &&
            text.bottom <= box.bottom &&
            range.getClientRects().length === 1
          );
        }),
        "Privacy settings label must fit on one line inside the button",
      );
      await settings.click();
      await control("Accept").click();
      await p.waitForLoadState("networkidle");
      assert.equal(hits.length, 1);
      assert.match(hits[0], /googletagmanager\.com\/gtm\.js/);
      await p.goto(base + "studio.html");
      assert.equal(hits.length, 2);
      await control("Privacy settings").click();
      await Promise.all([p.waitForEvent("load"), control("Decline").click()]);
      await p.goto(base + "replay.html");
      assert.equal(hits.length, 2);
      assert.deepEqual(errors, []);
      await p.close();
      console.log(
        width,
        "layout, scope, reject, grant, reload and revoke passed",
      );
    }
  } finally {
    await b.close();
  }
})();
